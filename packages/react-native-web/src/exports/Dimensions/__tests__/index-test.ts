/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { beforeEach, describe, expect, test, vi } from 'vitest';

import Dimensions from '..';

describe('apis/Dimensions', () => {
  test('get', () => {
    const handler = vi.fn();
    Dimensions.addEventListener('change', handler);
    expect(Dimensions.get('screen')).toMatchInlineSnapshot(`
     {
       "fontScale": 1,
       "height": 0,
       "scale": 1,
       "width": 0,
     }
    `);
    expect(Dimensions.get('window')).toMatchInlineSnapshot(`
     {
       "fontScale": 1,
       "height": 768,
       "scale": 1,
       "width": 1024,
     }
    `);
    expect(handler).not.toHaveBeenCalled();
  });

  test('set', () => {
    // @ts-expect-error
    expect(() => Dimensions.set({})).toThrow();
  });

  test('addEventListener', () => {
    const handler = vi.fn();
    const subscription = Dimensions.addEventListener('change', handler);
    vi.stubGlobal('innerWidth', 800);
    window.dispatchEvent(new Event('resize'));
    expect(handler).toHaveBeenCalledOnce();
    expect(handler).toHaveBeenLastCalledWith({
      window: Dimensions.get('window'),
      screen: Dimensions.get('screen')
    });
    subscription.remove();
    vi.stubGlobal('innerWidth', 900);
    window.dispatchEvent(new Event('resize'));
    expect(handler).toHaveBeenCalledOnce();
  });

  test('addEventListener ignores a resize without a change', () => {
    window.dispatchEvent(new Event('resize'));
    const handler = vi.fn();
    const subscription = Dimensions.addEventListener('change', handler);
    const window1 = Dimensions.get('window');
    window.dispatchEvent(new Event('resize'));
    expect(handler).not.toHaveBeenCalled();
    expect(Dimensions.get('window')).toBe(window1);
    subscription.remove();
  });

  test('removeEventListener', () => {
    const handler = vi.fn();
    Dimensions.addEventListener('change', handler);
    Dimensions.removeEventListener('change', handler);
    vi.stubGlobal('innerWidth', 700);
    window.dispatchEvent(new Event('resize'));
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('apis/Dimensions with visualViewport', () => {
  let Dims: typeof Dimensions;
  let visualViewport: EventTarget & { height: number; width: number };

  function resize(height: number, width: number) {
    Object.assign(visualViewport, { height, width });
    visualViewport.dispatchEvent(new Event('resize'));
  }

  beforeEach(async () => {
    visualViewport = Object.assign(new EventTarget(), {
      height: 768,
      width: 1024
    });
    vi.stubGlobal('visualViewport', visualViewport);
    vi.resetModules();
    Dims = (await import('..')).default;
  });

  test('uses the visual viewport height when the keyboard opens', () => {
    Dims.get('window');
    const handler = vi.fn();
    Dims.addEventListener('change', handler);
    resize(400, 1024);
    expect(handler).toHaveBeenCalledOnce();
    expect(Dims.get('window').height).toBe(400);
  });

  test('uses the visual viewport height when the keyboard opens while pinch-zoomed', () => {
    resize(200, 512);
    expect(Dims.get('window').height).toBe(400);
  });

  test('uses the visual viewport height when the keyboard opens with a fractional width', () => {
    resize(400.6, 1024.4);
    expect(Dims.get('window').height).toBe(401);
  });

  test('ignores pinch zoom with a visual viewport rounded to integers', () => {
    resize(260, 347);
    expect(Dims.get('window').height).toBe(768);
  });

  test('ignores a visual viewport taller than the layout', () => {
    resize(900, 1100);
    expect(Dims.get('window').height).toBe(768);
  });

  test('ignores a visual viewport narrower than 1px', () => {
    resize(500, 0.3);
    expect(Dims.get('window').height).toBe(768);
  });

  test('does not call listeners during a pinch zoom', () => {
    Dims.get('window');
    const handler = vi.fn();
    Dims.addEventListener('change', handler);
    resize(256, 341);
    expect(handler).not.toHaveBeenCalled();
  });

  test('keeps the window object when only the screen changes', () => {
    const window1 = Dims.get('window');
    vi.stubGlobal('screen', { height: 812, width: 375 });
    resize(768, 1024);
    expect(Dims.get('screen').width).toBe(375);
    expect(Dims.get('window')).toBe(window1);
  });
});
