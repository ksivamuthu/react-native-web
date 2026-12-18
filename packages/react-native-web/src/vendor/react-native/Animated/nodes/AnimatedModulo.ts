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
import AnimatedWithChildren from './AnimatedWithChildren';

class AnimatedModulo extends AnimatedWithChildren {
  _a: AnimatedNumericNode;
  _modulus: number;

  constructor(a: AnimatedNumericNode, modulus: number) {
    super();
    this._a = a;
    this._modulus = modulus;
  }

  __makeNative() {
    this._a.__makeNative();
    super.__makeNative();
  }

  __getValue(): number {
    return (
      ((this._a.__getValue() % this._modulus) + this._modulus) % this._modulus
    );
  }

  interpolate<OutputT extends number | string>(
    config: InterpolationConfigType<OutputT>
  ): AnimatedInterpolation<OutputT> {
    return new AnimatedInterpolation(this, config);
  }

  __attach(): void {
    this._a.__addChild(this);
  }

  __detach(): void {
    this._a.__removeChild(this);
  }
}

export default AnimatedModulo;
