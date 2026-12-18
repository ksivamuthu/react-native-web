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
  type WheelEvent,
  Children,
  Component
} from 'react';
import type * as RN from 'react-native';

import type { ScrollEvent as NativeScrollEvent } from '../../modules/CoreEventTypes';
import dismissKeyboard from '../../modules/dismissKeyboard';
import mergeRefs from '../../modules/mergeRefs';
import TextInputState from '../../modules/TextInputState';
import type { ResponderEvent } from '../../modules/useResponderEvents/createResponderEvent';
import type { HostNode, LayoutEvent, Nullable } from '../../types';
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
  // TODO: remove boolean values in 0.23
  keyboardShouldPersistTaps?: 'never' | 'always' | 'handled' | boolean;
  onMomentumScrollBegin?: (e: NativeScrollEvent) => void;
  onMomentumScrollEnd?: (e: NativeScrollEvent) => void;
  onScrollBeginDrag?: (e: NativeScrollEvent) => void;
  onScrollEndDrag?: (e: NativeScrollEvent) => void;
  onScrollResponderKeyboardDismissed?: (e: ResponderEvent) => void;
};

type ScrollViewProps = Props & {
  forwardedRef?: Ref<ScrollViewNode>;
};

export type ScrollViewNode = HostNode & {
  getScrollResponder?: () => ScrollView;
  getScrollableNode?: () => Nullable<ScrollViewNode>;
  getInnerViewNode?: () => Nullable<HostNode>;
  getInnerViewRef?: () => Nullable<HostNode>;
  getNativeScrollRef?: () => Nullable<ScrollViewNode>;
  scrollTo: (
    options?: RN.ScrollViewScrollToOptions | number,
    deprecatedX?: number,
    deprecatedAnimated?: boolean
  ) => void;
  scrollToEnd?: (options?: { animated?: boolean }) => void;
  flashScrollIndicators?: () => void;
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

class ScrollView extends Component<ScrollViewProps> {
  private innerViewRef: Nullable<HostNode> = null;
  private isTouching: boolean = false;
  private scrollNodeRef: Nullable<ScrollViewNode> = null;
  private scrollState = { isScrolling: false, scrollLastTick: 0 };
  private scrollTimeout: Nullable<number> = null;

  // Reset to false every time becomes responder. This is used to:
  // - Determine if the scroll view has been scrolled and therefore should
  // refuse to give up its responder lock.
  // - Determine if releasing should dismiss the keyboard when we are in
  // tap-to-dismiss mode (keyboardShouldPersistTaps is unset, false or 'never').
  private observedScrollSinceBecomingResponder: boolean = false;
  private additionalScrollOffset!: number;
  private preventNegativeScrollOffset!: boolean;

  /**
   * Returns a reference to the underlying scroll responder, which supports
   * operations like `scrollTo`. All ScrollView-like components should
   * implement this method so that they can be composed while providing access
   * to the underlying scroll responder's methods.
   */
  getScrollResponder = (): ScrollView => {
    return this;
  };

  getScrollableNode = (): Nullable<ScrollViewNode> => {
    return this.scrollNodeRef;
  };

  getInnerViewNode = (): Nullable<HostNode> => {
    return this.innerViewRef;
  };

  getInnerViewRef = (): Nullable<HostNode> => {
    return this.innerViewRef;
  };

  getNativeScrollRef = (): Nullable<ScrollViewNode> => {
    return this.scrollNodeRef;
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
  scrollTo = (
    options?: RN.ScrollViewScrollToOptions | number,
    deprecatedX?: number,
    deprecatedAnimated?: boolean
  ) => {
    let x: number | undefined;
    let y: number | undefined;
    let animated: boolean | undefined;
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
    this.scrollResponderScrollTo({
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
  scrollToEnd = (options?: { animated?: boolean }) => {
    // Default to true
    const animated = options?.animated !== false;
    const { horizontal } = this.props;
    const scrollResponderNode = this.getScrollableNode();
    if (scrollResponderNode == null) {
      return;
    }
    const x = horizontal ? scrollResponderNode.scrollWidth : 0;
    const y = horizontal ? 0 : scrollResponderNode.scrollHeight;
    this.scrollResponderScrollTo({ x, y, animated });
  };

  flashScrollIndicators = () => {};

  scrollResponderZoomTo = (): void => {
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
  scrollResponderScrollNativeHandleToKeyboard = (
    nodeHandle: HTMLElement,
    additionalOffset?: number,
    preventNegativeScrollOffset?: boolean
  ) => {
    this.additionalScrollOffset = additionalOffset || 0;
    this.preventNegativeScrollOffset = !!preventNegativeScrollOffset;

    if (this.innerViewRef == null) {
      return;
    }

    UIManager.measureLayout(
      nodeHandle,
      this.getInnerViewNode(),
      handleMeasureError,
      this.handleInputMeasure
    );
  };

  private handleInputMeasure = (
    left: number,
    top: number,
    width: number,
    height: number
  ) => {
    const keyboardScreenY = Dimensions.get('window').height;

    let scrollOffsetY =
      top - keyboardScreenY + height + this.additionalScrollOffset;

    // By default, this can scroll with negative offset, pulling the content
    // down so that the target component's bottom meets the keyboard's top.
    // If requested otherwise, cap the offset at 0 minimum to avoid content
    // shifting down.
    if (this.preventNegativeScrollOffset === true) {
      scrollOffsetY = Math.max(0, scrollOffsetY);
    }

    this.scrollTo({ x: 0, y: scrollOffsetY, animated: true });
    this.additionalScrollOffset = 0;
    this.preventNegativeScrollOffset = false;
  };

  /**
   * A helper function to scroll to a specific point in the scrollview.
   *
   * scrollResponderScrollTo(options: {x: number = 0; y: number = 0; animated: boolean = true})
   */
  private scrollResponderScrollTo = (
    options?: RN.ScrollViewScrollToOptions
  ) => {
    const { x, y, animated } = options || emptyObject;
    const node = this.getScrollableNode();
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

  private setInnerViewRef = (node: HostNode | null) => {
    this.innerViewRef = node;
  };

  private setScrollNodeRef = (node: ScrollViewNode | null) => {
    this.scrollNodeRef = node;
    // ScrollView needs to add more methods to the hostNode in addition to those
    // added by `setPlatformMethods`. This is temporarily until an API like
    // `ScrollView.scrollTo(hostNode, { x, y })` is added to React Native.
    if (node != null) {
      node.getScrollResponder = this.getScrollResponder;
      node.getScrollableNode = this.getScrollableNode;
      node.getInnerViewNode = this.getInnerViewNode;
      node.getInnerViewRef = this.getInnerViewRef;
      node.getNativeScrollRef = this.getNativeScrollRef;
      node.scrollTo = this.scrollTo;
      node.scrollToEnd = this.scrollToEnd;
      node.flashScrollIndicators = this.flashScrollIndicators;
      node.scrollResponderZoomTo = this.scrollResponderZoomTo;
      node.scrollResponderScrollNativeHandleToKeyboard =
        this.scrollResponderScrollNativeHandleToKeyboard;
    }
    const cleanup = mergeRefs(this.props.forwardedRef)(node);
    return () => {
      this.scrollNodeRef = null;
      cleanup();
    };
  };

  private handleTouchCancel = (e: TouchEvent<HTMLElement>) => {
    this.isTouching = false;
    this.props.onTouchCancel?.(e);
  };

  private handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    this.isTouching = e.nativeEvent.touches.length !== 0;
    this.props.onTouchEnd?.(e);
  };

  private handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    const { onTouchMove, scrollEnabled = true } = this.props;
    if (scrollEnabled) {
      onTouchMove?.(e);
    }
  };

  private handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    this.isTouching = true;
    this.props.onTouchStart?.(e);
  };

  private handleWheel = (e: WheelEvent<HTMLElement>) => {
    const { onWheel, scrollEnabled = true } = this.props;
    if (scrollEnabled) {
      onWheel?.(e);
    }
  };

  private handleResponderGrant = (e: ResponderEvent) => {
    this.observedScrollSinceBecomingResponder = false;
    this.props.onResponderGrant?.(e);
  };

  private handleResponderRelease = (e: ResponderEvent) => {
    this.isTouching = e.nativeEvent.touches.length !== 0;
    this.props.onResponderRelease?.(e);

    // By default scroll views will unfocus a textField
    // if another touch occurs outside of it
    const { keyboardShouldPersistTaps } = this.props;
    const keyboardNeverPersistTaps =
      keyboardShouldPersistTaps == null ||
      keyboardShouldPersistTaps === 'never';
    const currentlyFocusedTextInput = TextInputState.currentlyFocusedField();
    if (
      keyboardNeverPersistTaps &&
      currentlyFocusedTextInput != null &&
      e.target !== currentlyFocusedTextInput &&
      !this.observedScrollSinceBecomingResponder
    ) {
      this.props.onScrollResponderKeyboardDismissed?.(e);
      TextInputState.blurTextInput(currentlyFocusedTextInput);
    }
  };

  private handleResponderTerminationRequest = (): boolean => {
    return !this.observedScrollSinceBecomingResponder;
  };

  private handleScrollShouldSetResponder = (): boolean => {
    // Allow any event touch pass through if the default pan responder is disabled
    if (this.props.disableScrollViewPanResponder === true) {
      return false;
    }
    return this.isTouching;
  };

  private handleNativeScroll = (e: UIEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.target === this.scrollNodeRef) {
      // A scroll happened, so the scroll resets the scrollend timeout.
      if (this.scrollTimeout != null) {
        clearTimeout(this.scrollTimeout);
      }
      this.scrollTimeout = setTimeout(() => {
        this.handleScrollEnd(e);
      }, 100);
      if (this.scrollState.isScrolling) {
        // Scroll last tick may have changed, check if we need to notify
        if (
          shouldEmitScrollEvent(
            this.scrollState.scrollLastTick,
            this.props.scrollEventThrottle ?? 0
          )
        ) {
          this.handleScrollTick(e);
        }
      } else {
        // Weren't scrolling, so we must have just started
        this.handleScrollStart(e);
      }
    }
  };

  private handleScroll = (e: ScrollEvent) => {
    if (process.env.NODE_ENV !== 'production') {
      if (this.props.onScroll && this.props.scrollEventThrottle == null) {
        console.log(
          'You specified `onScroll` on a <ScrollView> but not ' +
            '`scrollEventThrottle`. You will only receive one event. ' +
            'Using `16` you get all the events but be aware that it may ' +
            "cause frame drops, use a bigger number if you don't need as " +
            'much precision.'
        );
      }
    }

    if (this.props.keyboardDismissMode === 'on-drag') {
      dismissKeyboard();
    }

    this.observedScrollSinceBecomingResponder = true;
    this.props.onScroll?.(e);
  };

  private handleScrollEnd = (e: UIEvent<HTMLElement>) => {
    this.scrollState.isScrolling = false;
    if (this.scrollNodeRef != null) {
      this.handleScroll(
        normalizeScrollEvent(e as typeof e & { target: HTMLElement })
      );
    }
  };

  private handleScrollStart = (e: UIEvent<HTMLElement>) => {
    this.scrollState.isScrolling = true;
    this.handleScrollTick(e);
  };

  private handleScrollTick = (e: UIEvent<HTMLElement>) => {
    this.scrollState.scrollLastTick = Date.now();
    this.handleScroll(
      normalizeScrollEvent(e as typeof e & { target: HTMLElement })
    );
  };

  private handleContentOnLayout = (e: LayoutEvent) => {
    const { width, height } = e.nativeEvent.layout;
    this.props.onContentSizeChange?.(width, height);
  };

  render(): ReactNode {
    const {
      centerContent,
      contentContainerStyle,
      horizontal,
      onContentSizeChange,
      pagingEnabled,
      refreshControl,
      scrollEnabled = true,
      showsHorizontalScrollIndicator,
      showsVerticalScrollIndicator,
      stickyHeaderIndices,
      /* oxlint-disable no-unused-vars */
      forwardedRef,
      keyboardDismissMode,
      onScroll,
      onTouchMove,
      onWheel,
      scrollEventThrottle,
      /* oxlint-enable no-unused-vars */
      ...rest
    } = this.props;

    if (process.env.NODE_ENV !== 'production' && this.props.style) {
      const flatStyle = StyleSheet.flatten(this.props.style);

      const childLayoutProps = ['alignItems', 'justifyContent'].filter(
        (prop) => flatStyle[prop] !== undefined
      );

      invariant(
        childLayoutProps.length === 0,
        `ScrollView child layout (${JSON.stringify(childLayoutProps)}) ` +
          'must be applied through the contentContainerStyle prop.'
      );
    }

    const hasStickyHeaderIndices =
      !horizontal && Array.isArray(stickyHeaderIndices);

    const hideScrollbar =
      showsHorizontalScrollIndicator === false ||
      showsVerticalScrollIndicator === false;

    const wrappedChildren =
      hasStickyHeaderIndices || pagingEnabled
        ? Children.map(this.props.children, (child, i) => {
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
        : this.props.children;

    const contentContainer = (
      <View
        collapsable={false}
        onLayout={onContentSizeChange ? this.handleContentOnLayout : undefined}
        ref={this.setInnerViewRef}
        style={[
          horizontal && styles.contentContainerHorizontal,
          centerContent && styles.contentContainerCenterContent,
          contentContainerStyle
        ]}
      >
        <ScrollViewContext.Provider value={horizontal ? HORIZONTAL : VERTICAL}>
          {wrappedChildren}
        </ScrollViewContext.Provider>
      </View>
    );

    return (
      <View
        {...rest}
        ref={this.setScrollNodeRef}
        onResponderGrant={this.handleResponderGrant}
        onResponderReject={noop}
        onResponderRelease={this.handleResponderRelease}
        onResponderTerminationRequest={this.handleResponderTerminationRequest}
        onScroll={this.handleNativeScroll}
        onScrollShouldSetResponder={this.handleScrollShouldSetResponder}
        onStartShouldSetResponder={stubFalse}
        onStartShouldSetResponderCapture={stubFalse}
        onTouchCancel={this.handleTouchCancel}
        onTouchEnd={this.handleTouchEnd}
        onTouchMove={this.handleTouchMove}
        onTouchStart={this.handleTouchStart}
        onWheel={this.handleWheel}
        style={[
          horizontal ? styles.baseHorizontal : styles.baseVertical,
          pagingEnabled &&
            (horizontal
              ? styles.pagingEnabledHorizontal
              : styles.pagingEnabledVertical),
          this.props.style,
          !scrollEnabled && styles.scrollDisabled,
          hideScrollbar && styles.hideScrollbar
        ]}
      >
        {refreshControl}
        {contentContainer}
      </View>
    );
  }
}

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

const ForwardedScrollView = (
  props: Props & {
    ref?: Ref<ScrollViewNode>;
  }
): ReactNode => {
  const { ref, ...rest } = props;
  return <ScrollView {...rest} forwardedRef={ref} />;
};

ForwardedScrollView.displayName = 'ScrollView';
ForwardedScrollView.Context = ScrollViewContext;

export default ForwardedScrollView;
