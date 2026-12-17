/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { render } from '@testing-library/react';
import { type RefObject, createRef, useRef } from 'react';
import { describe, expect, test, vi } from 'vitest';

import mergeRefs from '..';

describe('modules/mergeRefs', () => {
  test('merges refs of different types', () => {
    const ref = createRef<HTMLDivElement>();
    let functionRefValue: HTMLDivElement | null = null;
    let hookRef!: RefObject<HTMLDivElement | null>;
    function Component() {
      const functionRef = (x: HTMLDivElement | null) => {
        functionRefValue = x;
      };
      hookRef = useRef<HTMLDivElement>(null);
      return <div ref={mergeRefs(ref, hookRef, functionRef)} />;
    }

    render(<Component />);

    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(hookRef.current).toBeInstanceOf(HTMLDivElement);
    expect(functionRefValue).toBeInstanceOf(HTMLDivElement);
  });

  test('calls the cleanup returned by a callback ref on unmount', () => {
    const cleanup = vi.fn();
    const callbackRef = vi.fn(() => cleanup);

    const { unmount } = render(<div ref={mergeRefs(callbackRef)} />);
    expect(callbackRef).toHaveBeenCalledOnce();
    expect(callbackRef).toHaveBeenLastCalledWith(expect.any(HTMLDivElement));

    unmount();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(callbackRef).toHaveBeenCalledOnce();
  });

  test('resets refs without cleanup on unmount', () => {
    const objectRef = createRef<HTMLDivElement>();
    const callbackRef = vi.fn();

    const { unmount } = render(<div ref={mergeRefs(objectRef, callbackRef)} />);
    expect(objectRef.current).toBeInstanceOf(HTMLDivElement);

    unmount();
    expect(objectRef.current).toBeNull();
    expect(callbackRef).toHaveBeenLastCalledWith(null);
  });
});
