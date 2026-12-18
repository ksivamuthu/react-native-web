/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef
} from 'react';

import useRefEffect from '../../modules/useRefEffect';
import AnimatedProps from './nodes/AnimatedProps';

type ReducedProps = Readonly<Record<string, unknown>>;
type CallbackRef<T> = (instance: T) => unknown;

export default function useAnimatedProps<TInstance>(
  props: Readonly<Record<string, unknown>>
): [ReducedProps, CallbackRef<TInstance | null>] {
  const [, scheduleUpdate] = useReducer<number, []>(
    (count: number) => count + 1,
    0
  );
  const onUpdateRef = useRef<() => void>(null);

  // TODO: Only invalidate `node` if animated props or `style` change. In the
  // previous implementation, we permitted `style` to override props with the
  // same name property name as styles, so we can probably continue doing that.
  // The ordering of other props *should* not matter.
  const node = useMemo(
    () => new AnimatedProps(props, () => onUpdateRef.current?.()),
    [props, onUpdateRef]
  );
  useAnimatedPropsLifecycle(node);

  const refEffect = useCallback(
    (instance: TInstance) => {
      node.setNativeView(instance);

      onUpdateRef.current = () => {
        // Schedule an update for this component to update `reducedProps`,
        // but do not compute it immediately. If a parent also updated, we
        // need to merge those new props in before updating.
        scheduleUpdate();
      };

      // Custom components can observe this call when the ref is attached.
      if (
        typeof instance === 'object' &&
        instance !== null &&
        'getScrollableNode' in instance &&
        typeof instance.getScrollableNode === 'function'
      ) {
        instance.getScrollableNode();
      }

      return () => {
        onUpdateRef.current = null;
      };
    },
    [node, onUpdateRef]
  );
  const callbackRef = useRefEffect<TInstance>(refEffect);

  return [reduceAnimatedProps(node), callbackRef];
}

function reduceAnimatedProps(node: AnimatedProps): ReducedProps {
  return {
    ...node.__getValue(),
    collapsable: false
  };
}

/**
 * Manages the lifecycle of the supplied `AnimatedProps` by invoking `__attach`
 * and `__detach`. However, this is more complicated because `AnimatedProps`
 * uses reference counting to determine when to recursively detach its children
 * nodes. So in order to optimize this, we avoid detaching until the next attach
 * unless we are unmounting.
 */
function useAnimatedPropsLifecycle(node: AnimatedProps): void {
  const prevNodeRef = useRef<AnimatedProps>(null);
  const isUnmountingRef = useRef<boolean>(false);

  useLayoutEffect(() => {
    isUnmountingRef.current = false;
    return () => {
      isUnmountingRef.current = true;
    };
  }, []);

  useLayoutEffect(() => {
    node.__attach();
    if (prevNodeRef.current != null) {
      const prevNode = prevNodeRef.current;
      if (prevNode.__isNative) {
        prevNode.__getNativeTag();
      }
      prevNode.__detach();
      prevNodeRef.current = null;
    }
    return () => {
      if (isUnmountingRef.current) {
        node.__detach();
      } else {
        prevNodeRef.current = node;
      }
    };
  }, [node]);
}
