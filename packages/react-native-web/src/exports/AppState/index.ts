/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import invariant from 'invariant';
import type * as RN from 'react-native';

import canUseDOM from '../../modules/canUseDom';
import EventEmitter, { type IEventEmitter } from '../../modules/EventEmitter';
import type { Nullable } from '../../types';

const EVENT_TYPES = ['change', 'memoryWarning'];

type AppStateEvents = {
  change: [RN.AppStateStatus];
  memoryWarning: [];
};

const isAvailable: boolean = canUseDOM && !!document.visibilityState;
let changeEmitter: Nullable<IEventEmitter<AppStateEvents>> = null;

const getCurrentState = (): RN.AppStateStatus =>
  !isAvailable || document.visibilityState === 'visible'
    ? 'active'
    : 'background';

export default class AppState {
  static isAvailable: boolean = isAvailable;

  static get currentState(): RN.AppStateStatus {
    return getCurrentState();
  }

  static addEventListener(
    type: string,
    handler: (state: RN.AppStateStatus) => unknown
  ): RN.EventSubscription {
    if (isAvailable) {
      invariant(
        EVENT_TYPES.indexOf(type) !== -1,
        'Trying to subscribe to unknown event: "%s"',
        type
      );

      if (type === 'change') {
        if (!changeEmitter) {
          changeEmitter = new EventEmitter<AppStateEvents>();

          document.addEventListener(
            'visibilitychange',
            () => {
              changeEmitter?.emit('change', AppState.currentState);
            },
            false
          );
        }

        return changeEmitter.addListener('change', handler);
      }
    }

    return { remove() {} };
  }
}
