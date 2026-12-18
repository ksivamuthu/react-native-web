/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import normalizeColor from '@react-native/normalize-colors';

import type { Nullable } from '../../../types';
import AnimatedValue from './AnimatedValue';
import AnimatedWithChildren from './AnimatedWithChildren';

type ColorValue = string | number;
export type AnimatedColorConfig = Readonly<{
  useNativeDriver: boolean;
}>;

export type ColorListenerCallback = (value: ColorValue) => unknown;

export type RgbaValue = {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
};

type RgbaAnimatedValue = {
  readonly r: AnimatedValue;
  readonly g: AnimatedValue;
  readonly b: AnimatedValue;
  readonly a: AnimatedValue;
};

export type InputValue = Nullable<RgbaValue | RgbaAnimatedValue | ColorValue>;

const defaultColor: RgbaValue = { r: 0, g: 0, b: 0, a: 1.0 };
let _uniqueId = 1;

function processColor(
  color?: Nullable<ColorValue | RgbaValue>
): Nullable<RgbaValue> {
  if (color === undefined || color === null) {
    return null;
  }

  if (isRgbaValue(color)) {
    return color;
  }

  const normalizedColor = normalizeColor(color);
  if (normalizedColor == null) {
    return null;
  }

  const r = (normalizedColor & 0xff000000) >>> 24;
  const g = (normalizedColor & 0x00ff0000) >>> 16;
  const b = (normalizedColor & 0x0000ff00) >>> 8;
  const a = (normalizedColor & 0x000000ff) / 255;

  return { r, g, b, a };
}

type RgbaLike = {
  r: unknown;
  g: unknown;
  b: unknown;
  a: unknown;
};

function isRgbaLike(value: unknown): value is RgbaLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'r' in value &&
    'g' in value &&
    'b' in value &&
    'a' in value
  );
}

function isRgbaValue(value: unknown): value is RgbaValue {
  return (
    isRgbaLike(value) &&
    typeof value.r === 'number' &&
    typeof value.g === 'number' &&
    typeof value.b === 'number' &&
    typeof value.a === 'number'
  );
}

function isRgbaAnimatedValue(value: unknown): value is RgbaAnimatedValue {
  return (
    isRgbaLike(value) &&
    value.r instanceof AnimatedValue &&
    value.g instanceof AnimatedValue &&
    value.b instanceof AnimatedValue &&
    value.a instanceof AnimatedValue
  );
}

export default class AnimatedColor extends AnimatedWithChildren {
  r: AnimatedValue;
  g: AnimatedValue;
  b: AnimatedValue;
  a: AnimatedValue;
  nativeColor: Nullable<ColorValue>;
  _listeners: Record<string, { r: string; g: string; b: string; a: string }> =
    {};

  constructor(valueIn?: InputValue, config?: AnimatedColorConfig) {
    super();
    const value: RgbaValue | RgbaAnimatedValue | ColorValue =
      valueIn ?? defaultColor;
    if (isRgbaAnimatedValue(value)) {
      const rgbaAnimatedValue: RgbaAnimatedValue = value;
      this.r = rgbaAnimatedValue.r;
      this.g = rgbaAnimatedValue.g;
      this.b = rgbaAnimatedValue.b;
      this.a = rgbaAnimatedValue.a;
    } else {
      const initColor = processColor(value) ?? defaultColor;
      this.r = new AnimatedValue(initColor.r);
      this.g = new AnimatedValue(initColor.g);
      this.b = new AnimatedValue(initColor.b);
      this.a = new AnimatedValue(initColor.a);
    }
    if (this.nativeColor || (config && config.useNativeDriver)) {
      this.__makeNative();
    }
  }

  /**
   * Directly set the value. This will stop any animations running on the value
   * and update all the bound properties.
   */
  setValue(value: RgbaValue | ColorValue): void {
    if (this.__isNative) {
      this.__getNativeTag();
    }

    const rgbaValue = processColor(value) ?? defaultColor;
    this.r.setValue(rgbaValue.r);
    this.g.setValue(rgbaValue.g);
    this.b.setValue(rgbaValue.b);
    this.a.setValue(rgbaValue.a);
    if (this.nativeColor != null) {
      this.nativeColor = null;
    }
  }

  /**
   * Sets an offset that is applied on top of whatever value is set, whether
   * via `setValue`, an animation, or `Animated.event`. Useful for compensating
   * things like the start of a pan gesture.
   */
  setOffset(offset: RgbaValue): void {
    this.r.setOffset(offset.r);
    this.g.setOffset(offset.g);
    this.b.setOffset(offset.b);
    this.a.setOffset(offset.a);
  }

  /**
   * Merges the offset value into the base value and resets the offset to zero.
   * The final output of the value is unchanged.
   */
  flattenOffset(): void {
    this.r.flattenOffset();
    this.g.flattenOffset();
    this.b.flattenOffset();
    this.a.flattenOffset();
  }

  /**
   * Sets the offset value to the base value, and resets the base value to
   * zero. The final output of the value is unchanged.
   */
  extractOffset(): void {
    this.r.extractOffset();
    this.g.extractOffset();
    this.b.extractOffset();
    this.a.extractOffset();
  }

  /**
   * Adds an asynchronous listener to the value so you can observe updates from
   * animations.  This is useful because there is no way to synchronously read
   * the value because it might be driven natively.
   *
   * Returns a string that serves as an identifier for the listener.
   */
  addListener(callback: ColorListenerCallback): string {
    const id = String(_uniqueId++);
    const jointCallback = () => {
      callback(this.__getValue());
    };
    this._listeners[id] = {
      r: this.r.addListener(jointCallback),
      g: this.g.addListener(jointCallback),
      b: this.b.addListener(jointCallback),
      a: this.a.addListener(jointCallback)
    };
    return id;
  }

  /**
   * Unregister a listener. The `id` param shall match the identifier
   * previously returned by `addListener()`.
   */
  removeListener(id: string): void {
    /* oxlint-disable typescript/no-non-null-assertion */
    this.r.removeListener(this._listeners[id]!.r);
    this.g.removeListener(this._listeners[id]!.g);
    this.b.removeListener(this._listeners[id]!.b);
    this.a.removeListener(this._listeners[id]!.a);
    /* oxlint-enable typescript/no-non-null-assertion */
    // oxlint-disable-next-line typescript/no-dynamic-delete
    delete this._listeners[id];
  }

  /**
   * Remove all registered listeners.
   */
  removeAllListeners(): void {
    this.r.removeAllListeners();
    this.g.removeAllListeners();
    this.b.removeAllListeners();
    this.a.removeAllListeners();
    this._listeners = {};
  }

  /**
   * Stops any running animation or tracking. `callback` is invoked with the
   * final value after stopping the animation, which is useful for updating
   * state to match the animation position with layout.
   */
  stopAnimation(callback?: ColorListenerCallback): void {
    this.r.stopAnimation();
    this.g.stopAnimation();
    this.b.stopAnimation();
    this.a.stopAnimation();
    if (callback) {
      callback(this.__getValue());
    }
  }

  /**
   * Stops any animation and resets the value to its original.
   */
  resetAnimation(callback?: ColorListenerCallback): void {
    this.r.resetAnimation();
    this.g.resetAnimation();
    this.b.resetAnimation();
    this.a.resetAnimation();
    if (callback) {
      callback(this.__getValue());
    }
  }

  __getValue(): ColorValue {
    if (this.nativeColor != null) {
      return this.nativeColor;
    }
    return `rgba(${this.r.__getValue()}, ${this.g.__getValue()}, ${this.b.__getValue()}, ${this.a.__getValue()})`;
  }

  __attach(): void {
    this.r.__addChild(this);
    this.g.__addChild(this);
    this.b.__addChild(this);
    this.a.__addChild(this);
  }

  __detach(): void {
    this.r.__removeChild(this);
    this.g.__removeChild(this);
    this.b.__removeChild(this);
    this.a.__removeChild(this);
  }

  __makeNative() {
    this.r.__makeNative();
    this.g.__makeNative();
    this.b.__makeNative();
    this.a.__makeNative();
    super.__makeNative();
  }
}
