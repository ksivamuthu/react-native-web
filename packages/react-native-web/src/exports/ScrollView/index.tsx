/**
 * Copyright (c) Nicolas Gallagher.
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use client';

import invariant from 'invariant';
import {
  type ReactNode,
  type Ref,
  type TouchEvent,
  type UIEvent,
  Children,
  useInsertionEffect,
  useRef
} from 'react';
import type * as RN from 'react-native';

import dismissKeyboard from '../../modules/dismissKeyboard';
import mergeRefs from '../../modules/mergeRefs';
import TextInputState from '../../modules/TextInputState';
import type { ResponderEvent } from '../../modules/useResponderEvents/createResponderEvent';
import useStable from '../../modules/useStable';
import type { HostNode, LayoutEvent, Nullable } from '../../types';
import type { ScrollEvent as NativeScrollEvent } from '../../vendor/react-native/Types/CoreEventTypes';
import Dimensions from '../Dimensions';
import StyleSheet from '../StyleSheet';
import UIManager from '../UIManager';
import View from '../View';
import type { ViewProps, ViewStyle } from '../View/types';
import ScrollViewContext, { HORIZONTAL, VERTICAL } from './ScrollViewContext';

export type ScrollEvent = {
  readonly nativeEvent: {
    readonly contentOffset: { readonly x: number; readonly y: number };
    readonly contentSize: {
      readonly height: number;
      readonly width: number;
    };
    readonly layoutMeasurement: {
      readonly height: number;
      readonly width: number;
    };
  };
  readonly timeStamp: number;
};

export type Props = Omit<ViewProps, 'onScroll'> & {
  centerContent?: boolean;
  contentContainerStyle?: ViewStyle;
  disableScrollViewPanResponder?: boolean;
  horizontal?: boolean | null;
  keyboardDismissMode?: RN.ScrollViewProps['keyboardDismissMode'];
  onContentSizeChange?: (width: number, height: number) => void;
  onScroll?: (e: ScrollEvent) => void;
  pagingEnabled?: boolean;
  refreshControl?: ReactNode;
  scrollEnabled?: boolean;
  scrollEventThrottle?: number;
  showsHorizontalScrollIndicator?: boolean;
  showsVerticalScrollIndicator?: boolean;
  stickyHeaderIndices?: Array<number>;
  keyboardShouldPersistTaps?: 'always' | 'handled' | 'never' | boolean;
  onMomentumScrollBegin?: (e: NativeScrollEvent) => void;
  onMomentumScrollEnd?: (e: NativeScrollEvent) => void;
  onScrollBeginDrag?: (e: NativeScrollEvent) => void;
  onScrollEndDrag?: (e: NativeScrollEvent) => void;
  onScrollResponderKeyboardDismissed?: (e: ResponderEvent) => void;
};

export type ScrollViewNode = HostNode & {
  getScrollResponder?: () => Nullable<ScrollViewNode>;
  getInnerViewNode?: () => Nullable<HostNode>;
  getInnerViewRef?: () => Nullable<HostNode>;
  getNativeScrollRef?: () => Nullable<ScrollViewNode>;
  getScrollableNode?: () => Nullable<ScrollViewNode>;
  scrollToEnd?: (options?: { animated?: boolean }) => void;
  flashScrollIndicators?: () => void;
  scrollResponderScrollTo?: (options?: RN.ScrollViewScrollToOptions) => void;
  scrollResponderZoomTo?: () => void;
  scrollResponderScrollNativeHandleToKeyboard?: (
    nodeHandle: HTMLElement,
    additionalOffset?: number,
    preventNegativeScrollOffset?: boolean
  ) => void;
};

const emptyObject: RN.ScrollViewScrollToOptions = {};

function stubFalse(): boolean {
  return false;
}

function noop() {}

function handleMeasureError(e: unknown) {
  console.warn('Error measuring text field: ', e);
}

function normalizeScrollEvent(e: {
  readonly target: HTMLElement;
}): ScrollEvent {
  return {
    nativeEvent: {
      contentOffset: {
        get x() {
          return e.target.scrollLeft;
        },
        get y() {
          return e.target.scrollTop;
        }
      },
      contentSize: {
        get height() {
          return e.target.scrollHeight;
        },
        get width() {
          return e.target.scrollWidth;
        }
      },
      layoutMeasurement: {
        get height() {
          return e.target.offsetHeight;
        },
        get width() {
          return e.target.offsetWidth;
        }
      }
    },
    timeStamp: Date.now()
  };
}

function shouldEmitScrollEvent(lastTick: number, eventThrottle: number) {
  const timeSinceLastTick = Date.now() - lastTick;
  return eventThrottle > 0 && timeSinceLastTick >= eventThrottle;
}

const ScrollView = (
  props: Props & {
    ref?: Ref<ScrollViewNode>;
  }
): ReactNode => {
  const scrollNodeRef = useRef<ScrollViewNode>(null);
  const innerViewRef = useRef<HostNode>(null);
  const propsRef = useRef(props);
  const isTouching = useRef(false);

  // Reset to false every time becomes responder. This is used to:
  // - Determine if the scroll view has been scrolled and therefore should
  // refuse to give up its responder lock.
  // - Determine if releasing should dismiss the keyboard when we are in
  // tap-to-dismiss mode (keyboardShouldPersistTaps is unset, false or 'never').
  const observedScrollSinceBecomingResponder = useRef(false);
  const additionalScrollOffset = useRef(0);
  const preventNegativeScrollOffset = useRef(false);
  const scrollState = useRef({ isScrolling: false, scrollLastTick: 0 });
  const scrollTimeout = useRef<number>(null);

  useInsertionEffect(() => {
    propsRef.current = props;
  });

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    isTouching.current = true;
    props.onTouchStart?.(e);
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    isTouching.current = e.nativeEvent.touches.length !== 0;
    props.onTouchEnd?.(e);
  };

  const handleTouchCancel = (e: TouchEvent<HTMLElement>) => {
    isTouching.current = false;
    props.onTouchCancel?.(e);
  };

  const handleScrollShouldSetResponder = (): boolean => {
    // Allow any event touch pass through if the default pan responder is disabled
    if (props.disableScrollViewPanResponder === true) {
      return false;
    }
    return isTouching.current;
  };

  const handleResponderGrant = (e: ResponderEvent) => {
    observedScrollSinceBecomingResponder.current = false;
    props.onResponderGrant?.(e);
  };

  const handleResponderTerminationRequest = (): boolean => {
    return !observedScrollSinceBecomingResponder.current;
  };

  const handleResponderRelease = (e: ResponderEvent) => {
    isTouching.current = e.nativeEvent.touches.length !== 0;
    props.onResponderRelease?.(e);

    // By default scroll views will unfocus a textField
    // if another touch occurs outside of it
    const { keyboardShouldPersistTaps } = props;
    const keyboardNeverPersistTaps =
      keyboardShouldPersistTaps == null ||
      keyboardShouldPersistTaps === 'never';
    const currentlyFocusedTextInput = TextInputState.currentlyFocusedField();
    if (
      keyboardNeverPersistTaps &&
      currentlyFocusedTextInput != null &&
      e.target !== currentlyFocusedTextInput &&
      !observedScrollSinceBecomingResponder.current
    ) {
      props.onScrollResponderKeyboardDismissed?.(e);
      TextInputState.blurTextInput(currentlyFocusedTextInput);
    }
  };

  /**
   * A helper function to scroll to a specific point in the scrollview.
   *
   * scrollResponderScrollTo(options: {x: number = 0; y: number = 0; animated: boolean = true})
   */
  const scrollResponderScrollTo = (options?: RN.ScrollViewScrollToOptions) => {
    const { x, y, animated } = options || emptyObject;
    const node = getScrollableNode();
    const left = x || 0;
    const top = y || 0;
    if (node != null) {
      if (typeof node.scroll === 'function') {
        node.scroll({ top, left, behavior: !animated ? 'auto' : 'smooth' });
      } else {
        node.scrollLeft = left;
        node.scrollTop = top;
      }
    }
  };

  const scrollResponderZoomTo = (): void => {
    invariant(false, 'zoomToRect is not implemented');
  };

  /**
   * This method should be used as the callback to onFocus in a TextInputs'
   * parent view. Note that any module using this mixin needs to return
   * the parent view's ref in getScrollViewRef() in order to use this method.
   * @param {any} nodeHandle The TextInput node handle
   * @param {number} additionalOffset The scroll view's top "contentInset".
   *        Default is 0.
   * @param {bool} preventNegativeScrolling Whether to allow pulling the content
   *        down to make it meet the keyboard's top. Default is false.
   */
  const scrollResponderScrollNativeHandleToKeyboard = (
    nodeHandle: HTMLElement,
    additionalOffset?: number,
    preventNegativeScrollOffsetParam?: boolean
  ) => {
    additionalScrollOffset.current = additionalOffset || 0;
    preventNegativeScrollOffset.current = !!preventNegativeScrollOffsetParam;

    if (innerViewRef.current == null) {
      return;
    }

    UIManager.measureLayout(
      nodeHandle,
      getInnerViewNode(),
      handleMeasureError,
      handleInputMeasure
    );
  };

  const handleInputMeasure = (
    left: number,
    top: number,
    width: number,
    height: number
  ) => {
    const keyboardScreenY = Dimensions.get('window').height;

    let scrollOffsetY =
      top - keyboardScreenY + height + additionalScrollOffset.current;

    // By default, this can scroll with negative offset, pulling the content
    // down so that the target component's bottom meets the keyboard's top.
    // If requested otherwise, cap the offset at 0 minimum to avoid content
    // shifting down.
    if (preventNegativeScrollOffset.current === true) {
      scrollOffsetY = Math.max(0, scrollOffsetY);
    }

    scrollTo({ x: 0, y: scrollOffsetY, animated: true });
    additionalScrollOffset.current = 0;
    preventNegativeScrollOffset.current = false;
  };

  const flashScrollIndicators = () => {};

  /**
   * Returns a reference to the underlying scroll responder, which supports
   * operations like `scrollTo`. All ScrollView-like components should
   * implement this method so that they can be composed while providing access
   * to the underlying scroll responder's methods.
   */
  const getScrollResponder = (): Nullable<ScrollViewNode> => {
    return scrollNodeRef.current;
  };

  const getScrollableNode = (): Nullable<ScrollViewNode> => {
    return scrollNodeRef.current;
  };

  const getInnerViewRef = (): Nullable<HostNode> => {
    return innerViewRef.current;
  };

  const getInnerViewNode = (): Nullable<HostNode> => {
    return innerViewRef.current;
  };

  const getNativeScrollRef = (): Nullable<ScrollViewNode> => {
    return scrollNodeRef.current;
  };

  /**
   * Scrolls to a given x, y offset, either immediately or with a smooth animation.
   * Syntax:
   *
   * scrollTo(options: {x: number = 0; y: number = 0; animated: boolean = true})
   *
   * Note: The weird function signature is due to the fact that, for historical reasons,
   * the function also accepts separate arguments as an alternative to the options object.
   * This is deprecated due to ambiguity (y before x), and SHOULD NOT BE USED.
   */
  const scrollTo = (
    options?: RN.ScrollViewScrollToOptions | number,
    deprecatedX?: number,
    deprecatedAnimated?: boolean
  ) => {
    let x, y, animated;
    if (typeof options === 'number') {
      console.warn(
        '`scrollTo(y, x, animated)` is deprecated. Use `scrollTo({x: 5, y: 5, ' +
          'animated: true})` instead.'
      );
      y = options;
      x = deprecatedX;
      animated = deprecatedAnimated;
    } else if (options) {
      y = options.y;
      x = options.x;
      animated = options.animated;
    }
    scrollResponderScrollTo({
      x: x || 0,
      y: y || 0,
      animated: animated !== false
    });
  };

  /**
   * If this is a vertical ScrollView scrolls to the bottom.
   * If this is a horizontal ScrollView scrolls to the right.
   *
   * Use `scrollToEnd({ animated: true })` for smooth animated scrolling,
   * `scrollToEnd({ animated: false })` for immediate scrolling.
   * If no options are passed, `animated` defaults to true.
   */
  const scrollToEnd = (options?: { animated?: boolean }) => {
    // Default to true
    const animated = options?.animated !== false;
    const { horizontal } = propsRef.current;
    const scrollResponderNode = getScrollableNode();
    if (scrollResponderNode == null) {
      return;
    }
    const x = horizontal ? scrollResponderNode.scrollWidth : 0;
    const y = horizontal ? 0 : scrollResponderNode.scrollHeight;
    scrollResponderScrollTo({ x, y, animated });
  };

  const handleContentOnLayout = (e: LayoutEvent) => {
    const { width, height } = e.nativeEvent.layout;
    props.onContentSizeChange?.(width, height);
  };

  const handleScroll = (e: ScrollEvent) => {
    if (process.env.NODE_ENV !== 'production') {
      if (
        propsRef.current.onScroll &&
        propsRef.current.scrollEventThrottle == null
      ) {
        console.log(
          'You specified `onScroll` on a <ScrollView> but not ' +
            '`scrollEventThrottle`. You will only receive one event. ' +
            'Using `16` you get all the events but be aware that it may ' +
            "cause frame drops, use a bigger number if you don't need as " +
            'much precision.'
        );
      }
    }

    if (propsRef.current.keyboardDismissMode === 'on-drag') {
      dismissKeyboard();
    }

    observedScrollSinceBecomingResponder.current = true;
    propsRef.current.onScroll?.(e);
  };

  const setInnerViewRef = (node: HostNode | null) => {
    innerViewRef.current = node;
  };

  const setScrollNodeRef = useStable(() => (node: ScrollViewNode | null) => {
    scrollNodeRef.current = node;
    // ScrollView needs to add more methods to the hostNode in addition to those
    // added by `setPlatformMethods`. This is temporarily until an API like
    // `ScrollView.scrollTo(hostNode, { x, y })` is added to React Native.
    if (node != null) {
      node.getScrollResponder = getScrollResponder;
      node.getInnerViewNode = getInnerViewNode;
      node.getInnerViewRef = getInnerViewRef;
      node.getNativeScrollRef = getNativeScrollRef;
      node.getScrollableNode = getScrollableNode;
      (node as { scrollTo: typeof scrollTo }).scrollTo = scrollTo;
      node.scrollToEnd = scrollToEnd;
      node.flashScrollIndicators = flashScrollIndicators;
      node.scrollResponderScrollTo = scrollResponderScrollTo;
      node.scrollResponderZoomTo = scrollResponderZoomTo;
      node.scrollResponderScrollNativeHandleToKeyboard =
        scrollResponderScrollNativeHandleToKeyboard;
    }
    const ref = mergeRefs(propsRef.current.ref);
    ref(node);
  });

  const {
    contentContainerStyle,
    horizontal,
    onContentSizeChange,
    refreshControl,
    stickyHeaderIndices,
    pagingEnabled,
    onTouchMove,
    onWheel,
    scrollEnabled = true,
    scrollEventThrottle = 0,
    showsHorizontalScrollIndicator,
    showsVerticalScrollIndicator,
    /* oxlint-disable no-unused-vars */
    ref,
    keyboardDismissMode,
    onScroll,
    centerContent,
    /* oxlint-enable no-unused-vars */
    ...rest
  } = props;

  const createPreventableScrollHandler =
    <T,>(handler: Nullable<(e: T) => void>) =>
    (e: T) => {
      if (scrollEnabled) {
        if (handler) {
          handler(e);
        }
      }
    };

  const handleDOMScroll = (e: UIEvent<HTMLElement>) => {
    e.stopPropagation();

    if (e.target === scrollNodeRef.current) {
      // A scroll happened, so the scroll resets the scrollend timeout.
      if (scrollTimeout.current != null) {
        clearTimeout(scrollTimeout.current);
      }

      scrollTimeout.current = setTimeout(() => {
        handleScrollEnd(e);
      }, 100);

      if (scrollState.current.isScrolling) {
        // Scroll last tick may have changed, check if we need to notify
        if (
          shouldEmitScrollEvent(
            scrollState.current.scrollLastTick,
            scrollEventThrottle
          )
        ) {
          handleScrollTick(e);
        }
      } else {
        // Weren't scrolling, so we must have just started
        handleScrollStart(e);
      }
    }
  };

  const handleScrollStart = (e: UIEvent<HTMLElement>) => {
    scrollState.current.isScrolling = true;
    handleScrollTick(e);
  };

  const handleScrollTick = (e: UIEvent<HTMLElement>) => {
    scrollState.current.scrollLastTick = Date.now();
    handleScroll(normalizeScrollEvent(e as typeof e & { target: HTMLElement }));
  };

  const handleScrollEnd = (e: UIEvent<HTMLElement>) => {
    scrollState.current.isScrolling = false;
    if (scrollNodeRef.current != null) {
      handleScroll(
        normalizeScrollEvent(e as typeof e & { target: HTMLElement })
      );
    }
  };

  const hideScrollbar =
    showsHorizontalScrollIndicator === false ||
    showsVerticalScrollIndicator === false;

  if (process.env.NODE_ENV !== 'production' && props.style) {
    const style = StyleSheet.flatten(props.style);
    const childLayoutProps = ['alignItems', 'justifyContent'].filter(
      (prop) => style?.[prop] !== undefined
    );
    invariant(
      childLayoutProps.length === 0,
      `ScrollView child layout (${JSON.stringify(childLayoutProps)}) ` +
        'must be applied through the contentContainerStyle prop.'
    );
  }

  let contentSizeChangeProps: { onLayout?: (e: LayoutEvent) => void } = {};
  if (onContentSizeChange) {
    contentSizeChangeProps = {
      onLayout: handleContentOnLayout
    };
  }

  const hasStickyHeaderIndices =
    !horizontal && Array.isArray(stickyHeaderIndices);
  const children =
    hasStickyHeaderIndices || pagingEnabled
      ? Children.map(props.children, (child, i) => {
          const isSticky =
            hasStickyHeaderIndices &&
            stickyHeaderIndices != null &&
            stickyHeaderIndices.indexOf(i) > -1;
          if (child != null && (isSticky || pagingEnabled)) {
            return (
              <View
                style={[
                  horizontal && styles.childWrapperHorizontal,
                  isSticky && styles.stickyHeader,
                  pagingEnabled && styles.pagingEnabledChild
                ]}
              >
                {child}
              </View>
            );
          } else {
            return child;
          }
        })
      : props.children;

  const contentContainer = (
    <View
      {...contentSizeChangeProps}
      collapsable={false}
      ref={setInnerViewRef}
      style={[
        horizontal && styles.contentContainerHorizontal,
        centerContent && styles.contentContainerCenterContent,
        contentContainerStyle
      ]}
    >
      <ScrollViewContext.Provider value={horizontal ? HORIZONTAL : VERTICAL}>
        {children}
      </ScrollViewContext.Provider>
    </View>
  );

  const baseStyle = horizontal ? styles.baseHorizontal : styles.baseVertical;
  const pagingEnabledStyle = horizontal
    ? styles.pagingEnabledHorizontal
    : styles.pagingEnabledVertical;

  const scrollViewProps = {
    ...rest,
    style: [
      baseStyle,
      pagingEnabled && pagingEnabledStyle,
      props.style,
      !scrollEnabled && styles.scrollDisabled,
      hideScrollbar && styles.hideScrollbar
    ],
    onTouchStart: handleTouchStart,
    onTouchMove: createPreventableScrollHandler(onTouchMove),
    onTouchEnd: handleTouchEnd,
    onTouchCancel: handleTouchCancel,
    onStartShouldSetResponder: stubFalse,
    onStartShouldSetResponderCapture: stubFalse,
    onScrollShouldSetResponder: handleScrollShouldSetResponder,
    onScroll: handleDOMScroll,
    onWheel: createPreventableScrollHandler(onWheel),
    onResponderGrant: handleResponderGrant,
    onResponderTerminationRequest: handleResponderTerminationRequest,
    onResponderRelease: handleResponderRelease,
    onResponderReject: noop
  };

  return (
    <View {...scrollViewProps} ref={setScrollNodeRef}>
      {refreshControl}
      {contentContainer}
    </View>
  );
};

ScrollView.displayName = 'ScrollView';
ScrollView.Context = ScrollViewContext;

const commonStyle = {
  flexGrow: 1,
  flexShrink: 1,
  // Enable hardware compositing in modern browsers.
  // Creates a new layer with its own backing surface that can significantly
  // improve scroll performance.
  transform: 'translateZ(0)'
};

const styles = StyleSheet.create({
  baseVertical: {
    ...commonStyle,
    flexDirection: 'column',
    overflowX: 'hidden',
    overflowY: 'auto'
  },
  baseHorizontal: {
    ...commonStyle,
    flexDirection: 'row',
    overflowX: 'auto',
    overflowY: 'hidden'
  },
  contentContainerHorizontal: {
    flexDirection: 'row'
  },
  contentContainerCenterContent: {
    justifyContent: 'center',
    flexGrow: 1
  },
  stickyHeader: {
    position: 'sticky',
    top: 0,
    zIndex: 10
  },
  pagingEnabledHorizontal: {
    scrollSnapType: 'x mandatory'
  },
  pagingEnabledVertical: {
    scrollSnapType: 'y mandatory'
  },
  pagingEnabledChild: {
    scrollSnapAlign: 'start'
  },
  childWrapperHorizontal: {
    flexDirection: 'row'
  },
  scrollDisabled: {
    overflowX: 'hidden',
    overflowY: 'hidden'
  },
  hideScrollbar: {
    scrollbarWidth: 'none'
  }
});

export default ScrollView;
