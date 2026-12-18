/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as RN from 'react-native';

import type { Nullable } from '../../types';

// oxlint-disable-next-line typescript/no-wrapper-object-types
type UnsafeEventObject = Object;

export type EventMap = Readonly<
  Record<string, ReadonlyArray<UnsafeEventObject>>
>;

// oxlint-disable-next-line typescript/no-explicit-any
export type UntypedEvents = { [name: string]: Array<any> };

type Registration = RN.EventSubscription & {
  context: unknown;
  listener(...args: ReadonlyArray<UnsafeEventObject>): unknown;
};

export default class EventEmitter<
  Events extends EventMap = EventMap
> implements RN.IEventEmitter<Events> {
  private readonly registry = new Map<keyof Events, Set<Registration>>();

  addListener<K extends keyof Events>(
    eventType: K,
    listener: (...args: Events[K]) => unknown,
    context: unknown
  ): RN.EventSubscription {
    if (typeof listener !== 'function') {
      throw new TypeError(
        'EventEmitter.addListener(...): 2nd argument must be a function.'
      );
    }

    let listeners = this.registry.get(eventType);

    if (listeners == null) {
      listeners = new Set();
      this.registry.set(eventType, listeners);
    }

    const entry = {
      context,
      listener,
      remove() {
        listeners.delete(entry);
      }
    };

    listeners.add(entry);
    return entry;
  }

  emit<K extends keyof Events>(eventType: K, ...args: Events[K]): void {
    const listeners = this.registry.get(eventType);

    if (listeners != null) {
      for (const { listener, context } of [...listeners]) {
        listener.apply(context, args as [...Events[K]]);
      }
    }
  }

  removeAllListeners(eventType?: Nullable<keyof Events>) {
    // A subscription's remove callback can keep its set alive after deletion.
    if (eventType == null) {
      for (const listeners of this.registry.values()) {
        listeners.clear();
      }
      this.registry.clear();
    } else {
      this.registry.get(eventType)?.clear();
      this.registry.delete(eventType);
    }
  }

  listenerCount(eventType: keyof Events) {
    return this.registry.get(eventType)?.size ?? 0;
  }
}
