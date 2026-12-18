/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { describe, expect, test, vi } from 'vitest';

import AppState from '..';

describe('apis/AppState', () => {
  describe('addEventListener', () => {
    test('throws if the provided "eventType" is not supported', () => {
      expect(() => AppState.addEventListener('foo', vi.fn())).toThrow();
    });

    test('reports visibility changes until the subscription is removed', () => {
      const listener = vi.fn();
      const subscription = AppState.addEventListener('change', listener);

      document.dispatchEvent(new Event('visibilitychange'));
      expect(listener).toHaveBeenCalledExactlyOnceWith(AppState.currentState);

      subscription.remove();

      document.dispatchEvent(new Event('visibilitychange'));
      expect(listener).toHaveBeenCalledOnce();
    });
  });
});
