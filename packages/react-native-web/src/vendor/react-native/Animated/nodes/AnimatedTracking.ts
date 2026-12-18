/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import type { Nullable } from '../../../../types';
import type {
  default as Animation,
  AnimationConfig,
  EndCallback
} from '../animations/Animation';
import type SpringAnimation from '../animations/SpringAnimation';
import type TimingAnimation from '../animations/TimingAnimation';
import { warnIfUnsupportedDriver } from '../NativeAnimatedHelper';
import AnimatedNode from './AnimatedNode';
import type AnimatedValue from './AnimatedValue';

type TrackingAnimationConfig = Readonly<
  AnimationConfig & { toValue: AnimatedNode }
>;

type TrackingAnimationClass = new (
  config: AnimationConfig & { toValue: unknown }
) => Animation;

class AnimatedTracking extends AnimatedNode {
  _value: AnimatedValue;
  _parent: AnimatedNode;
  _callback: Nullable<EndCallback>;
  _animationConfig: TrackingAnimationConfig;
  _animationClass: TrackingAnimationClass;

  constructor(
    value: AnimatedValue,
    parent: AnimatedNode,
    animationClass: typeof SpringAnimation | typeof TimingAnimation,
    animationConfig: TrackingAnimationConfig,
    callback?: Nullable<EndCallback>
  ) {
    super();
    this._value = value;
    this._parent = parent;
    this._animationClass = animationClass as TrackingAnimationClass;
    this._animationConfig = animationConfig;
    warnIfUnsupportedDriver(animationConfig);
    this._callback = callback;
    this.__attach();
  }

  __makeNative() {
    this.__isNative = true;
    this._parent.__makeNative();
    super.__makeNative();
    this._value.__makeNative();
  }

  __getValue(): unknown {
    return this._parent.__getValue();
  }

  __attach(): void {
    this._parent.__addChild(this);
  }

  __detach(): void {
    this._parent.__removeChild(this);
  }

  update(): void {
    this._value.animate(
      new this._animationClass({
        ...this._animationConfig,
        toValue: this._animationConfig.toValue.__getValue()
      }),
      this._callback
    );
  }
}

export default AnimatedTracking;
