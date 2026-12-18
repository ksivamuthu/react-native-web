/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import type { Nullable } from '../../../types';

export type SyntheticEvent<T> = Readonly<{
  bubbles: Nullable<boolean>;
  cancelable: Nullable<boolean>;
  currentTarget: HTMLElement;
  defaultPrevented: Nullable<boolean>;
  dispatchConfig: Readonly<{
    registrationName: string;
  }>;
  eventPhase: Nullable<number>;
  preventDefault: () => void;
  isDefaultPrevented: () => boolean;
  stopPropagation: () => void;
  isPropagationStopped: () => boolean;
  isTrusted: Nullable<boolean>;
  nativeEvent: T;
  persist: () => void;
  target: Nullable<HTMLElement>;
  timeStamp: number;
  type: Nullable<string>;
}>;

export type ResponderSyntheticEvent<T> = Readonly<
  SyntheticEvent<T> & {
    touchHistory: Readonly<{
      indexOfSingleActiveTouch: number;
      mostRecentTimeStamp: number;
      numberActiveTouches: number;
      touchBank: ReadonlyArray<
        Readonly<{
          touchActive: boolean;
          startPageX: number;
          startPageY: number;
          startTimeStamp: number;
          currentPageX: number;
          currentPageY: number;
          currentTimeStamp: number;
          previousPageX: number;
          previousPageY: number;
          previousTimeStamp: number;
        }>
      >;
    }>;
  }
>;

export type PressEvent = ResponderSyntheticEvent<
  Readonly<{
    changedTouches: ReadonlyArray<PressEvent['nativeEvent']>;
    force: number;
    identifier: number;
    locationX: number;
    locationY: number;
    pageX: number;
    pageY: number;
    target: Nullable<HTMLElement>;
    timestamp: number;
    touches: ReadonlyArray<PressEvent['nativeEvent']>;
  }>
>;

export type ScrollEvent = SyntheticEvent<
  Readonly<{
    contentInset: Readonly<{
      bottom: number;
      left: number;
      right: number;
      top: number;
    }>;
    contentOffset: Readonly<{
      y: number;
      x: number;
    }>;
    contentSize: Readonly<{
      height: number;
      width: number;
    }>;
    layoutMeasurement: Readonly<{
      height: number;
      width: number;
    }>;
    targetContentOffset?: Readonly<{
      y: number;
      x: number;
    }>;
    velocity?: Readonly<{
      y: number;
      x: number;
    }>;
    zoomScale?: number;
    responderIgnoreScroll?: boolean;
  }>
>;

export type FocusEvent = SyntheticEvent<
  Readonly<{
    target: number;
  }>
>;
