/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

'use client';

import { useRef } from 'react';

import AnimatedValue, {
  type AnimatedValueConfig
} from '../Animated/nodes/AnimatedValue';

export default function useAnimatedValue(
  initialValue: number,
  config?: AnimatedValueConfig
): AnimatedValue {
  const ref = useRef<AnimatedValue>(null);
  if (ref.current == null) {
    ref.current = new AnimatedValue(initialValue, config);
  }
  return ref.current;
}
