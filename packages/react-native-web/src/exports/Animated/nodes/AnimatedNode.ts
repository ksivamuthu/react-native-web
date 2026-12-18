/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import invariant from 'invariant';

import type AnimatedColor from './AnimatedColor';
import type { ColorListenerCallback } from './AnimatedColor';
import type AnimatedValueXY from './AnimatedValueXY';
import type { ValueXYListenerCallback } from './AnimatedValueXY';

type ValueListenerCallback = (state: { value: number }) => unknown;

type ListenerCallback<T> = T extends AnimatedColor
  ? ColorListenerCallback
  : T extends AnimatedValueXY
    ? ValueXYListenerCallback
    : AnimatedNode extends T
      ? (value: never) => unknown
      : ValueListenerCallback;

let _uniqueId = 1;

class AnimatedNode {
  _listeners: Record<string, unknown>;
  __attach(): void {}
  __detach(): void {}
  __getValue(): unknown {
    return undefined;
  }
  __addChild(child: AnimatedNode) {}
  __removeChild(child: AnimatedNode) {}
  __getChildren(): Array<AnimatedNode> {
    return [];
  }

  // Values created with useNativeDriver and attachNativeEvent can still
  // mark a node as native, even though web has no native module.
  __isNative!: boolean;

  constructor() {
    this._listeners = {};
  }

  __makeNative(): void {
    if (!this.__isNative) {
      throw new Error('This node cannot be made a "native" animated node');
    }

    if (this.hasListeners()) {
      this.__getNativeTag();
    }
  }

  /**
   * Adds an asynchronous listener to the value so you can observe updates from
   * animations.  This is useful because there is no way to
   * synchronously read the value because it might be driven natively.
   *
   * See https://reactnative.dev/docs/animatedvalue#addlistener
   */
  addListener(callback: ListenerCallback<this>): string {
    const id = String(_uniqueId++);
    this._listeners[id] = callback;
    if (this.__isNative) {
      this.__getNativeTag();
    }
    return id;
  }

  /**
   * Unregister a listener. The `id` param shall match the identifier
   * previously returned by `addListener()`.
   *
   * See https://reactnative.dev/docs/animatedvalue#removelistener
   */
  removeListener(id: string): void {
    // oxlint-disable-next-line typescript/no-dynamic-delete
    delete this._listeners[id];
  }

  /**
   * Remove all registered listeners.
   *
   * See https://reactnative.dev/docs/animatedvalue#removealllisteners
   */
  removeAllListeners(): void {
    this._listeners = {};
  }

  hasListeners(): boolean {
    return !!Object.keys(this._listeners).length;
  }

  __callListeners(value: unknown): void {
    for (const key in this._listeners) {
      (this._listeners[key] as (state: { value: unknown }) => unknown)({
        value
      });
    }
  }

  __getNativeTag(): never {
    invariant(false, 'Native animated module is not available');
  }

  toJSON(): unknown {
    return this.__getValue();
  }
}

export interface AnimatedNumericNode extends AnimatedNode {
  __getValue(): number;
}

export default AnimatedNode;
