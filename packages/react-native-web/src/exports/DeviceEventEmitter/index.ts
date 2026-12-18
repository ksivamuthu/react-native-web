/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type * as RN from 'react-native';

import EventEmitter, { type UntypedEvents } from '../../modules/EventEmitter';

const DeviceEventEmitter: RN.IEventEmitter<UntypedEvents> =
  new EventEmitter<UntypedEvents>();

export default DeviceEventEmitter;
