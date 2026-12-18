import type * as RN from 'react-native';
import { describe, expect, test, vi } from 'vitest';

import EventEmitter from '..';

describe('EventEmitter', () => {
  test('rejects invalid listeners at registration', () => {
    const emitter = new EventEmitter();

    expect(() => {
      // @ts-expect-error Exercise invalid calls from JavaScript.
      emitter.addListener('change', null, undefined);
    }).toThrow(TypeError);

    expect(emitter.listenerCount('change')).toBe(0);
  });

  test('forwards the listener context and arguments', () => {
    const emitter = new EventEmitter<{ change: readonly [number, string] }>();
    const listener = vi.fn();
    const context = {};

    emitter.addListener('change', listener, context);
    emitter.emit('change', 1, 'two');

    expect(listener).toHaveBeenCalledExactlyOnceWith(1, 'two');
    expect(listener.mock.contexts[0]).toBe(context);
  });

  test('takes a fresh snapshot for nested emissions', () => {
    type Events = { change: [] };

    const emitter: RN.IEventEmitter<Events> = new EventEmitter<Events>();
    const calls: string[] = [];

    emitter.addListener('change', () => {
      calls.push('first');

      emitter.removeAllListeners();
      emitter.addListener('change', () => calls.push('nested'));
      emitter.emit('change');
    });

    emitter.addListener('change', () => calls.push('second'));
    emitter.emit('change');

    expect(calls).toEqual(['first', 'nested', 'second']);
  });
});
