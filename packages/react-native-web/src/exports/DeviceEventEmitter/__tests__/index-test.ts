import { afterEach, describe, expect, test, vi } from 'vitest';

import DeviceEventEmitter from '..';
import Linking from '../../Linking';
import NativeEventEmitter from '../../NativeEventEmitter';

describe('DeviceEventEmitter', () => {
  afterEach(() => DeviceEventEmitter.removeAllListeners());

  test('supports event names inherited from Object.prototype', () => {
    const listener = vi.fn();

    DeviceEventEmitter.addListener('__proto__', listener);
    DeviceEventEmitter.emit('__proto__');

    expect(listener).toHaveBeenCalledOnce();
  });

  test('keeps Linking subscriptions separate from device events', () => {
    const listener = vi.fn();
    const subscription = Linking.addListener('onOpen', listener);

    DeviceEventEmitter.emit('onOpen', 'device');
    Linking.emit('onOpen', 'link');
    subscription.remove();

    expect(listener).toHaveBeenCalledExactlyOnceWith('link');
  });

  test('shares events with native emitters without calling the native module', () => {
    const module = { addListener: vi.fn(), removeListeners: vi.fn() };
    const emitter = new NativeEventEmitter(module);
    const listener = vi.fn();
    const subscription = emitter.addListener('change', listener);

    DeviceEventEmitter.emit('change');
    expect(listener).toHaveBeenCalledOnce();

    subscription.remove();
    expect(DeviceEventEmitter.listenerCount('change')).toBe(0);

    expect(module.addListener).not.toHaveBeenCalled();
    expect(module.removeListeners).not.toHaveBeenCalled();
  });

  test('requires an event name when clearing listeners through a native emitter', () => {
    const emitter = new NativeEventEmitter(null);

    expect(() => emitter.removeAllListeners()).toThrow(
      'requires a non-null argument'
    );
  });
});
