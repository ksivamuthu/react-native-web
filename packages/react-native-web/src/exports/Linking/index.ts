/**
 * Copyright (c) Nicolas Gallagher.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import invariant from 'invariant';
import type * as RN from 'react-native';

import canUseDOM from '../../modules/canUseDom';
import EventEmitter, {
  type IEventEmitter,
  type UntypedEvents
} from '../../modules/EventEmitter';

const initialURL = canUseDOM ? window.location.href : '';

type Listener = (...args: ReadonlyArray<unknown>) => unknown;
type LinkingTarget = '_blank' | '_self' | '_parent' | '_top';

class Linking {
  private listeners: IEventEmitter<UntypedEvents> =
    new EventEmitter<UntypedEvents>();

  addListener(type: string, listener: Listener): RN.EventSubscription {
    const { remove } = this.listeners.addListener(type, listener);
    return { remove };
  }

  addEventListener(type: string, listener: Listener): RN.EventSubscription {
    return this.addListener(type, listener);
  }

  emit(type: string, ...args: ReadonlyArray<unknown>): void {
    this.listeners.emit(type, ...args);
  }

  listenerCount(type: string): number {
    return this.listeners.listenerCount(type) ?? 0;
  }

  removeAllListeners(type?: string) {
    invariant(
      type != null,
      '`NativeEventEmitter.removeAllListener()` requires a non-null argument.'
    );

    this.listeners.removeAllListeners(type);
  }

  canOpenURL(): Promise<boolean> {
    return Promise.resolve(true);
  }

  getInitialURL(): Promise<string> {
    return Promise.resolve(initialURL);
  }

  sendIntent(
    action: string,
    extras?: Array<{
      key: string;
      value: string | number | boolean;
    }>
  ): Promise<void> {
    return Promise.reject(new Error('Unsupported'));
  }

  openSettings(): Promise<void> {
    return Promise.resolve();
  }

  /**
   * Try to open the given url in a secure fashion. The method returns a Promise object.
   * If a target is passed (including undefined) that target will be used, otherwise '_blank'.
   * If the url opens, the promise is resolved. If not, the promise is rejected.
   * Emits the `onOpen` event if `url` is opened successfully.
   */
  openURL(url: string, target?: LinkingTarget): Promise<void> {
    if (arguments.length === 1) {
      target = '_blank';
    }
    try {
      open(url, target);
      this.emit('onOpen', url);
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }
}

const open = (url: string, target?: LinkingTarget) => {
  if (canUseDOM) {
    const urlToOpen = new URL(url, window.location.href).toString();
    if (urlToOpen.indexOf('tel:') === 0) {
      window.location.href = urlToOpen;
    } else {
      window.open(urlToOpen, target, 'noopener');
    }
  }
};

export default new Linking();
