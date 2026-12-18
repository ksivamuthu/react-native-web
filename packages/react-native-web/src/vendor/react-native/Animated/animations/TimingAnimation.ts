/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import Easing from '../../../../exports/Easing';
import type { Nullable } from '../../../../types';
import { warnIfUnsupportedDriver } from '../NativeAnimatedHelper';
import type { RgbaValue } from '../nodes/AnimatedColor';
import type AnimatedColor from '../nodes/AnimatedColor';
import type AnimatedInterpolation from '../nodes/AnimatedInterpolation';
import type AnimatedValue from '../nodes/AnimatedValue';
import type AnimatedValueXY from '../nodes/AnimatedValueXY';
import type { AnimationConfig, EndCallback } from './Animation';
import Animation from './Animation';

export type TimingAnimationConfig = Readonly<
  AnimationConfig & {
    toValue:
      | number
      | AnimatedValue
      | {
          x: number;
          y: number;
        }
      | AnimatedValueXY
      | RgbaValue
      | AnimatedColor
      | AnimatedInterpolation<number>;
    easing?: (value: number) => number;
    duration?: number;
    delay?: number;
  }
>;

export type TimingAnimationConfigSingle = Readonly<
  AnimationConfig & {
    toValue: number;
    easing?: (value: number) => number;
    duration?: number;
    delay?: number;
  }
>;

let _easeInOut: Nullable<(t: number) => number>;
function easeInOut() {
  if (!_easeInOut) {
    _easeInOut = Easing.inOut(Easing.ease);
  }
  return _easeInOut;
}

class TimingAnimation extends Animation {
  _startTime!: number;
  _fromValue!: number;
  _toValue: number;
  _duration: number;
  _delay: number;
  _easing: (value: number) => number;
  _onUpdate!: (value: number) => void;
  _animationFrame!: number;
  _timeout!: number;

  constructor(config: TimingAnimationConfigSingle) {
    super();
    this._toValue = config.toValue;
    this._easing = config.easing ?? easeInOut();
    this._duration = config.duration ?? 500;
    this._delay = config.delay ?? 0;
    warnIfUnsupportedDriver(config);
  }

  start(
    fromValue: number,
    onUpdate: (value: number) => void,
    onEnd: Nullable<EndCallback>
  ): void {
    this.__active = true;
    this._fromValue = fromValue;
    this._onUpdate = onUpdate;
    this.__onEnd = onEnd;

    const start = () => {
      if (this._duration === 0) {
        this._onUpdate(this._toValue);
        this.__debouncedOnEnd({ finished: true });
      } else {
        this._startTime = Date.now();
        this._animationFrame = requestAnimationFrame(this.onUpdate.bind(this));
      }
    };
    if (this._delay) {
      this._timeout = setTimeout(start, this._delay);
    } else {
      start();
    }
  }

  onUpdate(): void {
    const now = Date.now();
    if (now >= this._startTime + this._duration) {
      this._onUpdate(
        this._fromValue + this._easing(1) * (this._toValue - this._fromValue)
      );
      this.__debouncedOnEnd({ finished: true });
      return;
    }

    this._onUpdate(
      this._fromValue +
        this._easing((now - this._startTime) / this._duration) *
          (this._toValue - this._fromValue)
    );
    if (this.__active) {
      this._animationFrame = requestAnimationFrame(this.onUpdate.bind(this));
    }
  }

  stop(): void {
    this.__active = false;
    clearTimeout(this._timeout);
    global.cancelAnimationFrame(this._animationFrame);
    this.__debouncedOnEnd({ finished: false });
  }
}

export default TimingAnimation;
