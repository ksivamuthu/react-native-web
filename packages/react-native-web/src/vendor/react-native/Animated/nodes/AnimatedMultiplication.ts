/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import type { InterpolationConfigType } from './AnimatedInterpolation';
import AnimatedInterpolation from './AnimatedInterpolation';
import type { AnimatedNumericNode } from './AnimatedNode';
import AnimatedValue from './AnimatedValue';
import AnimatedWithChildren from './AnimatedWithChildren';

class AnimatedMultiplication extends AnimatedWithChildren {
  _a: AnimatedNumericNode;
  _b: AnimatedNumericNode;

  constructor(
    a: AnimatedNumericNode | number,
    b: AnimatedNumericNode | number
  ) {
    super();
    this._a = typeof a === 'number' ? new AnimatedValue(a) : a;
    this._b = typeof b === 'number' ? new AnimatedValue(b) : b;
  }

  __makeNative() {
    this._a.__makeNative();
    this._b.__makeNative();
    super.__makeNative();
  }

  __getValue(): number {
    return this._a.__getValue() * this._b.__getValue();
  }

  interpolate<OutputT extends number | string>(
    config: InterpolationConfigType<OutputT>
  ): AnimatedInterpolation<OutputT> {
    return new AnimatedInterpolation(this, config);
  }
  __attach(): void {
    this._a.__addChild(this);
    this._b.__addChild(this);
  }

  __detach(): void {
    this._a.__removeChild(this);
    this._b.__removeChild(this);
  }
}

export default AnimatedMultiplication;
