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
import type {
  EventSubscription,
  IEventEmitter
} from '../vendor/emitter/EventEmitter';
import RCTDeviceEventEmitter from './RCTDeviceEventEmitter';

interface NativeModule {
  readonly addListener: (eventType: string) => void;
  readonly removeListeners: (count: number) => void;
}

export type { EventSubscription };

/** Web events share the global RCTDeviceEventEmitter. */
export default class NativeEventEmitter<
  TEventToArgsMap extends Readonly<Record<string, Array<unknown>>>
> implements IEventEmitter<TEventToArgsMap> {
  constructor(_nativeModule: Nullable<NativeModule>) {}

  addListener<TEvent extends keyof TEventToArgsMap & string>(
    eventType: TEvent,
    listener: (...args: TEventToArgsMap[TEvent]) => unknown,
    context?: unknown
  ): EventSubscription {
    let subscription: Nullable<EventSubscription> =
      RCTDeviceEventEmitter.addListener(
        eventType,
        listener as (...args: Array<unknown>) => unknown,
        context
      );

    return {
      remove: () => {
        const currentSubscription = subscription;
        if (currentSubscription != null) {
          currentSubscription.remove();
          subscription = null;
        }
      }
    };
  }

  emit<TEvent extends keyof TEventToArgsMap & string>(
    eventType: TEvent,
    ...args: TEventToArgsMap[TEvent]
  ): void {
    // Generally, `RCTDeviceEventEmitter` is directly invoked. But this is
    // included for completeness.
    RCTDeviceEventEmitter.emit(eventType, ...args);
  }

  removeAllListeners<TEvent extends keyof TEventToArgsMap & string>(
    eventType?: Nullable<TEvent>
  ): void {
    invariant(
      eventType != null,
      '`NativeEventEmitter.removeAllListener()` requires a non-null argument.'
    );
    RCTDeviceEventEmitter.removeAllListeners(eventType);
  }

  listenerCount<TEvent extends keyof TEventToArgsMap & string>(
    eventType: TEvent
  ): number {
    return RCTDeviceEventEmitter.listenerCount(eventType);
  }
}
