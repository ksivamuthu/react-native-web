/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import invariant from 'invariant';
import type * as RN from 'react-native';

import type { EventMap } from '../../modules/EventEmitter';
import type { Nullable } from '../../types';
import DeviceEventEmitter from '../DeviceEventEmitter';

interface NativeModule {
  readonly addListener: (eventType: string) => void;
  readonly removeListeners: (count: number) => void;
}

export default class NativeEventEmitter<Events extends EventMap> {
  // oxlint-disable-next-line no-useless-constructor
  constructor(_nativeModule: Nullable<NativeModule>) {}

  addListener<K extends keyof Events & string>(
    eventType: K,
    listener: (...args: Events[K]) => unknown,
    context?: unknown
  ): RN.EventSubscription {
    let subscription: RN.EventSubscription | null =
      DeviceEventEmitter.addListener(eventType, listener, context);

    return {
      remove: () => {
        subscription?.remove();
        subscription = null;
      }
    };
  }

  emit<K extends keyof Events & string>(
    eventType: K,
    ...args: Events[K]
  ): void {
    DeviceEventEmitter.emit(eventType, ...args);
  }

  removeAllListeners(eventType?: Nullable<keyof Events & string>): void {
    invariant(
      eventType != null,
      '`NativeEventEmitter.removeAllListener()` requires a non-null argument.'
    );
    DeviceEventEmitter.removeAllListeners(eventType);
  }

  listenerCount(eventType: keyof Events & string): number {
    return DeviceEventEmitter.listenerCount(eventType);
  }
}
