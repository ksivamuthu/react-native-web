import { act, render } from '@testing-library/react';
import { domEvent } from 'dom-event-testing-library';
import { Activity, type ComponentRef, createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';

import ScrollView, { type ScrollViewNode } from '../';
import TextInput from '../../TextInput';
import View from '../../View';

describe('components/ScrollView', () => {
  describe('prop "centerContent"', () => {
    test('without', () => {
      const { container } = render(
        <ScrollView style={{ backgroundColor: 'blue' }} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });

    test('with', () => {
      const { container } = render(
        <ScrollView centerContent style={{ backgroundColor: 'blue' }} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });

  describe('prop "keyboardShouldPersistTaps"', () => {
    // Touch and release while a scroll is in progress
    function releaseTouchDuringScroll(
      keyboardShouldPersistTaps?: 'always' | 'handled' | 'never' | boolean
    ) {
      const inputRef = createRef<ComponentRef<typeof TextInput>>();
      const contentRef = createRef<ComponentRef<typeof View>>();
      const scrollRef = createRef<ScrollViewNode>();

      render(
        <ScrollView
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          ref={scrollRef}
        >
          <TextInput ref={inputRef} />
          <View ref={contentRef} />
        </ScrollView>
      );

      act(() => {
        inputRef.current?.focus();
      });

      domEvent.scroll(scrollRef.current);
      domEvent.pointerdown(contentRef.current, { pointerType: 'touch' });
      domEvent.scroll(scrollRef.current);
      domEvent.pointerup(contentRef.current, { pointerType: 'touch' });

      return document.activeElement === inputRef.current;
    }

    test('blurs the focused input by default', () => {
      expect(releaseTouchDuringScroll()).toBe(false);
    });

    test('blurs the focused input with "never"', () => {
      expect(releaseTouchDuringScroll('never')).toBe(false);
    });

    test('keeps the focused input with "always"', () => {
      expect(releaseTouchDuringScroll('always')).toBe(true);
    });
  });

  describe('prop "onScroll"', () => {
    test('is called when element scrolls', () => {
      const onScroll = vi.fn();
      const ref = createRef<ScrollViewNode>();
      render(
        <ScrollView onScroll={onScroll} ref={ref} scrollEventThrottle={16} />
      );
      domEvent.scroll(ref.current);
      domEvent.scroll(ref.current);
      expect(onScroll).toHaveBeenCalled();
    });

    test('is called when scrolling ends', () => {
      const onScroll = vi.fn();
      const ref = createRef<ScrollViewNode>();
      render(
        <ScrollView onScroll={onScroll} ref={ref} scrollEventThrottle={16} />
      );
      domEvent.scroll(ref.current);
      expect(onScroll).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onScroll).toHaveBeenCalledTimes(2);
    });

    test('latest value is called when scrolling ends', () => {
      const onScroll = vi.fn();
      const nextOnScroll = vi.fn();
      const ref = createRef<ScrollViewNode>();
      const { rerender } = render(
        <ScrollView onScroll={onScroll} ref={ref} scrollEventThrottle={16} />
      );
      domEvent.scroll(ref.current);
      expect(onScroll).toHaveBeenCalledTimes(1);
      rerender(
        <ScrollView
          onScroll={nextOnScroll}
          ref={ref}
          scrollEventThrottle={16}
        />
      );
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onScroll).toHaveBeenCalledTimes(1);
      expect(nextOnScroll).toHaveBeenCalledTimes(1);
    });

    test('is called when scrolling starts after being hidden', () => {
      const onScroll = vi.fn();
      const ref = createRef<ScrollViewNode>();
      const renderInActivity = (mode: 'visible' | 'hidden') => (
        <Activity mode={mode}>
          <ScrollView onScroll={onScroll} ref={ref} scrollEventThrottle={16} />
        </Activity>
      );
      const { rerender } = render(renderInActivity('visible'));
      const node = ref.current;
      domEvent.scroll(node);
      expect(onScroll).toHaveBeenCalledTimes(1);
      rerender(renderInActivity('hidden'));
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onScroll).toHaveBeenCalledTimes(1);
      rerender(renderInActivity('visible'));
      domEvent.scroll(node);
      expect(onScroll).toHaveBeenCalledTimes(2);
    });

    test('is not called after unmount', () => {
      const onScroll = vi.fn();
      const ref = createRef<ScrollViewNode>();
      const { unmount } = render(
        <ScrollView onScroll={onScroll} ref={ref} scrollEventThrottle={16} />
      );
      domEvent.scroll(ref.current);
      expect(onScroll).toHaveBeenCalledTimes(1);
      unmount();
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onScroll).toHaveBeenCalledTimes(1);
    });

    test('is not called when descendant scrolls', () => {
      const onScroll = vi.fn();
      const ref = createRef<HTMLDivElement>();
      render(
        <ScrollView onScroll={onScroll} scrollEventThrottle={16}>
          <div ref={ref} />
        </ScrollView>
      );
      domEvent.scroll(ref.current);
      expect(onScroll).not.toHaveBeenCalled();
    });
  });

  describe('prop "ref"', () => {
    test('value is set', () => {
      const ref = vi.fn();
      render(<ScrollView ref={ref} />);
      expect(ref).toHaveBeenCalled();
    });

    test('is not called for prop changes', () => {
      const ref = vi.fn();
      const { rerender } = render(
        <ScrollView id="123" ref={ref} style={{ borderWidth: 5 }} />
      );
      expect(ref).toHaveBeenCalledOnce();
      rerender(<ScrollView id="1234" ref={ref} style={{ borderWidth: 6 }} />);
      expect(ref).toHaveBeenCalledOnce();
    });

    test('node has imperative methods', () => {
      const ref = createRef<ScrollViewNode>();
      render(<ScrollView ref={ref} />);
      const node = ref.current;

      // Did we get an HTMLElement?
      expect(node?.tagName === 'DIV').toBe(true);
      // Does it have the "platform" methods?
      expect(node?.measure).toBeTypeOf('function');
      expect(node?.measureLayout).toBeTypeOf('function');
      expect(node?.measureInWindow).toBeTypeOf('function');
      expect(node?.setNativeProps).toBeTypeOf('function');
      // Does it have the scrollview methods?
      expect(node?.getScrollResponder).toBeTypeOf('function');
      expect(node?.getScrollableNode).toBeTypeOf('function');
      expect(node?.getInnerViewNode).toBeTypeOf('function');
      expect(node?.getInnerViewRef).toBeTypeOf('function');
      expect(node?.getNativeScrollRef).toBeTypeOf('function');
      expect(node?.scrollTo).toBeTypeOf('function');
      expect(node?.scrollToEnd).toBeTypeOf('function');
      expect(node?.flashScrollIndicators).toBeTypeOf('function');
      expect(node?.scrollResponderZoomTo).toBeTypeOf('function');
      expect(node?.scrollResponderScrollNativeHandleToKeyboard).toBeTypeOf(
        'function'
      );
    });

    test('node has imperative methods without a ref', () => {
      const { container } = render(<ScrollView />);
      const node = container.firstChild as ScrollViewNode;

      expect(node.getScrollResponder).toBeTypeOf('function');
      expect(node.scrollToEnd).toBeTypeOf('function');
      expect(node.scrollTo).not.toBe(HTMLElement.prototype.scrollTo);
    });

    test('node methods are not set again when the ref changes', () => {
      const ref = vi.fn();
      const nextRef = vi.fn();
      const { container, rerender } = render(<ScrollView ref={ref} />);
      const node = container.firstChild as ScrollViewNode;
      const { scrollTo } = node;

      rerender(<ScrollView ref={nextRef} />);
      expect(ref).toHaveBeenLastCalledWith(null);
      expect(nextRef).toHaveBeenLastCalledWith(node);
      expect(node.scrollTo).toBe(scrollTo);
    });

    test('scrollToEnd uses the latest "horizontal" value', () => {
      const ref = createRef<ScrollViewNode>();
      const { rerender } = render(<ScrollView ref={ref} />);
      const node = ref.current as ScrollViewNode;
      const scroll = vi.fn();
      node.scroll = scroll;
      Object.defineProperty(node, 'scrollHeight', { value: 200 });
      Object.defineProperty(node, 'scrollWidth', { value: 300 });

      node.scrollToEnd?.({ animated: false });
      expect(scroll).toHaveBeenLastCalledWith({
        top: 200,
        left: 0,
        behavior: 'auto'
      });

      rerender(<ScrollView horizontal ref={ref} />);
      node.scrollToEnd?.({ animated: false });
      expect(scroll).toHaveBeenLastCalledWith({
        top: 0,
        left: 300,
        behavior: 'auto'
      });
    });
  });

  describe('prop "refreshControl"', () => {
    test('without', () => {
      const { container } = render(
        <ScrollView style={{ backgroundColor: 'red' }} />
      );
      expect(container.firstChild).toMatchSnapshot();
    });

    test('with', () => {
      const { container } = render(
        <ScrollView
          refreshControl={<div id="refresh-control" />}
          style={{ backgroundColor: 'red' }}
        />
      );
      expect(container.firstChild).toMatchSnapshot();
    });
  });
});
