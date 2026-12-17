/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Ref } from 'react';

import type { Nullable } from '../../types';

function setRef<T>(
  ref: Nullable<Ref<T>>,
  node: T | null
): Nullable<() => void> {
  if (ref == null) {
    return null;
  }
  if (typeof ref === 'function') {
    const cleanup = ref(node);

    if (typeof cleanup === 'function') {
      return cleanup;
    }

    return () => {
      ref(null);
    };
  }
  if (typeof ref === 'object') {
    ref.current = node;
    return () => {
      ref.current = null;
    };
  }
  console.error(
    `mergeRefs cannot handle Refs of type boolean, number or string, received ref ${String(
      ref
    )}`
  );
  return null;
}

export default function mergeRefs<T = HTMLElement>(
  ...args: ReadonlyArray<Nullable<Ref<T>>>
): (node: T | null) => () => void {
  return (node: T | null) => {
    const cleanups = args.map((ref) => setRef(ref, node));
    return () => {
      cleanups.forEach((cleanup) => cleanup?.());
    };
  };
}
