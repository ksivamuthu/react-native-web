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

import type { AnimatedValueConfig } from '../Animated/nodes/AnimatedValue';
import AnimatedValueXY from '../Animated/nodes/AnimatedValueXY';

export default function useAnimatedValueXY(
  initialValue: {
    x: number;
    y: number;
  },
  // `useNativeDriver` is not supported on web, so the config is not used.
  config?: AnimatedValueConfig
): AnimatedValueXY {
  const ref = useRef<AnimatedValueXY>(null);
  if (ref.current == null) {
    ref.current = new AnimatedValueXY(initialValue);
  }
  return ref.current;
}
