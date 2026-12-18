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

import AnimatedColor, {
  type AnimatedColorConfig,
  type InputValue
} from '../Animated/nodes/AnimatedColor';

export default function useAnimatedColor(
  inputValue?: InputValue,
  config?: AnimatedColorConfig
): AnimatedColor {
  const ref = useRef<AnimatedColor>(null);
  if (ref.current == null) {
    ref.current = new AnimatedColor(inputValue, config);
  }
  return ref.current;
}
