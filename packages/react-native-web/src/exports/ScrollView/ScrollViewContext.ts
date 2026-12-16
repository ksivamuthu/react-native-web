/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import { createContext } from 'react';

type Value = Readonly<{ horizontal: boolean }> | null;

const ScrollViewContext = createContext<Value>(null);

if (process.env.NODE_ENV !== 'production') {
  ScrollViewContext.displayName = 'ScrollViewContext';
}

export default ScrollViewContext;

export const HORIZONTAL: Value = Object.freeze({ horizontal: true });
export const VERTICAL: Value = Object.freeze({ horizontal: false });
