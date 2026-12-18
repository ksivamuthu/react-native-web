/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import { useSyncExternalStore } from 'react';
import type * as RN from 'react-native';

import canUseDOM from '../../modules/canUseDom';
import Dimensions from '../Dimensions';

// Matches the server render when `Dimensions.set` is not called
const hydrationWindow: RN.DisplayMetrics = {
  fontScale: 1,
  height: 0,
  scale: 1,
  width: 0
};

function subscribe(callback: () => void): () => void {
  const subscription = Dimensions.addEventListener('change', callback);
  return () => subscription.remove();
}

function getSnapshot(): RN.DisplayMetrics {
  return Dimensions.get('window');
}

function getServerSnapshot(): RN.DisplayMetrics {
  return canUseDOM ? hydrationWindow : Dimensions.get('window');
}

function useWindowDimensions(): RN.DisplayMetrics {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export default useWindowDimensions satisfies typeof RN.useWindowDimensions;
