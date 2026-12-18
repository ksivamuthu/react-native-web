/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import invariant from 'invariant';

import type { Nullable } from '../../../types';
import { warnIfUnsupportedDriver } from './NativeAnimatedHelper';
import AnimatedValue from './nodes/AnimatedValue';

export type Mapping = { [key: string]: Mapping } | AnimatedValue;
export type AnimatedEventListener = {
  bivarianceHack(...args: ReadonlyArray<unknown>): unknown;
}['bivarianceHack'];
export type AnimatedEventHandler = (...args: ReadonlyArray<unknown>) => void;
export type EventConfig = {
  listener?: AnimatedEventListener;
  useNativeDriver: boolean;
};

export function attachNativeEvent(
  _viewRef: Nullable<number>,
  _eventName: string,
  argMapping: ReadonlyArray<Nullable<Mapping>>
): { detach: () => void } {
  const traverse = (value: Nullable<Mapping>) => {
    if (value instanceof AnimatedValue) {
      value.__makeNative();
      value.__getNativeTag();
    } else if (typeof value === 'object') {
      for (const key in value) {
        traverse(value[key]);
      }
    }
  };

  invariant(
    argMapping[0] && (argMapping[0] as { [key: string]: Mapping }).nativeEvent,
    'Native driven events only support animated values contained inside `nativeEvent`.'
  );

  traverse((argMapping[0] as { [key: string]: Mapping }).nativeEvent);
  return { detach() {} };
}

function validateMapping(
  argMapping: ReadonlyArray<Nullable<Mapping>>,
  args: ReadonlyArray<unknown>
) {
  const validate = (
    recMapping: Nullable<Mapping>,
    recEvt: unknown,
    key: string
  ) => {
    if (recMapping instanceof AnimatedValue) {
      invariant(
        typeof recEvt === 'number',
        'Bad mapping of event key ' +
          key +
          ', should be number but got ' +
          typeof recEvt
      );
      return;
    }
    if (typeof recEvt === 'number') {
      invariant(
        recMapping instanceof AnimatedValue,
        'Bad mapping of type ' +
          typeof recMapping +
          ' for key ' +
          key +
          ', event value must map to AnimatedValue'
      );
      return;
    }
    invariant(
      typeof recMapping === 'object',
      'Bad mapping of type ' + typeof recMapping + ' for key ' + key
    );
    invariant(
      typeof recEvt === 'object',
      'Bad event of type ' + typeof recEvt + ' for key ' + key
    );
    for (const mappingKey in recMapping) {
      invariant(recEvt != null, 'Bad event of type null for key ' + key);
      validate(
        recMapping[mappingKey],
        (recEvt as { [key: string]: unknown })[mappingKey],
        mappingKey
      );
    }
  };

  invariant(
    args.length >= argMapping.length,
    'Event has less arguments than mapping'
  );
  argMapping.forEach((mapping, idx) => {
    validate(mapping, args[idx], 'arg' + idx);
  });
}

export class AnimatedEvent {
  _argMapping: ReadonlyArray<Nullable<Mapping>>;
  _listeners: Array<AnimatedEventListener> = [];
  readonly __isNative = false;

  constructor(
    argMapping: ReadonlyArray<Nullable<Mapping>>,
    config: EventConfig
  ) {
    this._argMapping = argMapping;

    if (config == null) {
      console.warn('Animated.event now requires a second argument for options');
      config = { useNativeDriver: false };
    }

    if (config.listener) {
      this.__addListener(config.listener);
    }
    warnIfUnsupportedDriver(config);
  }

  __addListener(callback: AnimatedEventListener): void {
    this._listeners.push(callback);
  }

  __removeListener(callback: AnimatedEventListener): void {
    this._listeners = this._listeners.filter(
      (listener) => listener !== callback
    );
  }

  __getHandler(): AnimatedEventHandler {
    let validatedMapping = false;
    return (...args) => {
      if (process.env.NODE_ENV !== 'production' && !validatedMapping) {
        validateMapping(this._argMapping, args);
        validatedMapping = true;
      }

      const traverse = (recMapping: Nullable<Mapping>, recEvt: unknown) => {
        if (recMapping instanceof AnimatedValue) {
          if (typeof recEvt === 'number') {
            recMapping.setValue(recEvt);
          }
        } else if (typeof recMapping === 'object') {
          for (const mappingKey in recMapping) {
            traverse(
              recMapping[mappingKey],
              (recEvt as { readonly [key: string]: unknown })[mappingKey]
            );
          }
        }
      };
      this._argMapping.forEach((mapping, idx) => {
        traverse(mapping, args[idx]);
      });

      this._callListeners(...args);
    };
  }

  _callListeners = (...args: ReadonlyArray<unknown>) => {
    this._listeners.forEach((listener) => listener(...args));
  };
}
