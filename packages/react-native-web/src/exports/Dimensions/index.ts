/**
 * Copyright (c) Nicolas Gallagher.
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import invariant from 'invariant';
import type * as RN from 'react-native';

import canUseDOM from '../../modules/canUseDom';
import type { Nullable } from '../../types';

type DimensionsValue = {
  window: RN.DisplayMetrics;
  screen: RN.DisplayMetrics;
};

type DimensionKey = 'window' | 'screen';

type DimensionEventListenerType = 'change';

let dimensions: DimensionsValue = {
  window: {
    fontScale: 1,
    height: 0,
    scale: 1,
    width: 0
  },
  screen: {
    fontScale: 1,
    height: 0,
    scale: 1,
    width: 0
  }
};

const listeners = new Set<(dimensions: DimensionsValue) => void>();

let shouldInit = canUseDOM;

function isEqual(a: RN.DisplayMetrics, b: RN.DisplayMetrics) {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.scale === b.scale &&
    a.fontScale === b.fontScale
  );
}

function update(): boolean {
  if (!canUseDOM) {
    return false;
  }

  const documentElement = window.document.documentElement;
  const visualViewport = window.visualViewport;

  let height = documentElement.clientHeight;
  const width = documentElement.clientWidth;

  // The keyboard only shrinks the visual viewport height, while pinch zoom
  // shrinks both sides by the same factor
  if (visualViewport != null && visualViewport.width >= 1) {
    const { height: viewportHeight, width: viewportWidth } = visualViewport;

    // iOS rounds the visual viewport to integers. Only shrink past that error,
    // as zooming out below the page grows the height more than the width
    const max = ((viewportHeight + 0.5) * width) / (viewportWidth - 0.5);

    if (height > max) {
      // clientWidth is rounded, so a fractional width alone is not a zoom
      const zoom =
        Math.round(viewportWidth) === width ? 1 : width / viewportWidth;

      height = Math.round(viewportHeight * zoom);
    }
  }

  const nextWindow: RN.DisplayMetrics = {
    fontScale: 1,
    height,
    scale: window.devicePixelRatio || 1,
    width
  };
  const nextScreen: RN.DisplayMetrics = {
    fontScale: 1,
    height: window.screen.height,
    scale: window.devicePixelRatio || 1,
    width: window.screen.width
  };

  const windowChanged = !isEqual(dimensions.window, nextWindow);
  const screenChanged = !isEqual(dimensions.screen, nextScreen);

  if (windowChanged || screenChanged) {
    // Keep unchanged objects, so useWindowDimensions does not re-render
    dimensions = {
      window: windowChanged ? nextWindow : dimensions.window,
      screen: screenChanged ? nextScreen : dimensions.screen
    };

    return true;
  } else {
    return false;
  }
}

function handleResize() {
  if (update()) {
    for (const handler of Array.from(listeners)) {
      handler(dimensions);
    }
  }
}

export default class Dimensions {
  static get(dimension: DimensionKey): RN.DisplayMetrics {
    if (shouldInit) {
      shouldInit = false;
      update();
    }
    invariant(dimensions[dimension], `No dimension set for key ${dimension}`);
    return dimensions[dimension];
  }

  static set(initialDimensions: Nullable<DimensionsValue>): void {
    if (initialDimensions) {
      if (canUseDOM) {
        invariant(false, 'Dimensions cannot be set in the browser');
      } else {
        dimensions = {
          window: initialDimensions.window ?? dimensions.window,
          screen: initialDimensions.screen ?? dimensions.screen
        };
      }
    }
  }

  static addEventListener(
    type: DimensionEventListenerType,
    handler: (dimensions: DimensionsValue) => void
  ): RN.EventSubscription {
    if (type !== 'change') {
      return { remove() {} };
    }

    listeners.add(handler);

    return {
      remove: () => {
        listeners.delete(handler);
      }
    };
  }

  // TODO: remove `removeEventListener` in 0.23
  static removeEventListener(
    type: DimensionEventListenerType,
    handler: (dimensions: DimensionsValue) => void
  ): void {
    if (type === 'change') {
      listeners.delete(handler);
    }
  }
}

if (canUseDOM) {
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleResize, false);
  } else {
    window.addEventListener('resize', handleResize, false);
  }
}
