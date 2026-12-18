/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Nullable } from '../../../types';
import type AnimatedValue from '../nodes/AnimatedValue';

export type EndResult = { finished: boolean };
export type EndCallback = (result: EndResult) => void;

export type AnimationConfig = {
  isInteraction?: boolean;
  useNativeDriver: boolean;
  // oxlint-disable-next-line typescript/no-empty-object-type
  platformConfig?: {};
  onComplete?: EndCallback;
  iterations?: number;
};

// Important note: start() and stop() will only be called at most once.
// Once an animation has been stopped or finished its course, it will
// not be reused.
abstract class Animation {
  __active!: boolean;
  __onEnd: Nullable<EndCallback>;
  abstract start(
    fromValue: number,
    onUpdate: (value: number) => void,
    onEnd: Nullable<EndCallback>,
    previousAnimation: Nullable<Animation>,
    animatedValue: AnimatedValue
  ): void;
  abstract stop(): void;

  // Helper function for subclasses to make sure onEnd is only called once.
  __debouncedOnEnd(result: EndResult): void {
    const onEnd = this.__onEnd;
    this.__onEnd = null;
    if (onEnd) {
      onEnd(result);
    }
  }
}

export default Animation;
