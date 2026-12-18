/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import EventEmitter, {
  type IEventEmitter,
  type UntypedEvents
} from '../../modules/EventEmitter';

const DeviceEventEmitter: IEventEmitter<UntypedEvents> =
  new EventEmitter<UntypedEvents>();

export default DeviceEventEmitter;
