/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import AnimatedNode from './AnimatedNode';
import AnimatedWithChildren from './AnimatedWithChildren';

type Transform = Readonly<Record<string, AnimatedNode | number | string>>;

class AnimatedTransform extends AnimatedWithChildren {
  _transforms: ReadonlyArray<Transform>;

  constructor(transforms: ReadonlyArray<Transform>) {
    super();
    this._transforms = transforms;
  }

  __makeNative() {
    this._transforms.forEach((transform) => {
      for (const key in transform) {
        const value = transform[key];
        if (value instanceof AnimatedNode) {
          value.__makeNative();
        }
      }
    });
    super.__makeNative();
  }

  __getValue(): ReadonlyArray<Record<string, unknown>> {
    return this._transforms.map((transform) => {
      const result: Record<string, unknown> = {};
      for (const key in transform) {
        const value = transform[key];
        if (value instanceof AnimatedNode) {
          result[key] = value.__getValue();
        } else {
          result[key] = value;
        }
      }
      return result;
    });
  }

  __attach(): void {
    this._transforms.forEach((transform) => {
      for (const key in transform) {
        const value = transform[key];
        if (value instanceof AnimatedNode) {
          value.__addChild(this);
        }
      }
    });
  }

  __detach(): void {
    this._transforms.forEach((transform) => {
      for (const key in transform) {
        const value = transform[key];
        if (value instanceof AnimatedNode) {
          value.__removeChild(this);
        }
      }
    });
  }
}

export default AnimatedTransform;
