import {
  describe, it, expect, beforeEach, afterEach, vi, type MockInstance,
} from 'vitest';
import { flushPromises, shallowMount } from '@vue/test-utils';
import HorizontalResizeSlider from '@/presentation/components/Scripts/Slider/HorizontalResizeSlider.vue';
import SliderHandle from '@/presentation/components/Scripts/Slider/SliderHandle.vue';

const HANDLE_WIDTH = 10;

describe('HorizontalResizeSlider.vue', () => {
  let layout: LayoutFake;
  beforeEach(() => {
    layout = new LayoutFake();
    layout.install();
  });
  afterEach(() => {
    layout.uninstall();
  });
  it('names the handle after the first pane', () => {
    // arrange
    const expectedName = 'Scripts';
    // act
    const wrapper = mountComponent({ firstName: expectedName });
    // assert
    expect(wrapper.findComponent(SliderHandle).props('paneName')).to.equal(expectedName);
  });
  it('gives the handle the width of the first pane and its limits', async () => {
    // arrange
    layout.sliderWidth = 1000;
    layout.firstWidth = 660;
    // act
    const wrapper = mountComponent({ firstMinWidth: '48%', secondMinWidth: '24%' });
    await layout.notifyResize();
    // assert
    expect(wrapper.findComponent(SliderHandle).props()).to.include({
      paneWidth: 660,
      minPaneWidth: 480,
      maxPaneWidth: 1000 - 240 - HANDLE_WIDTH,
    });
  });
  it('updates the limits when the slider is resized', async () => {
    // arrange
    layout.sliderWidth = 1000;
    const wrapper = mountComponent({ firstMinWidth: '48%', secondMinWidth: '24%' });
    await layout.notifyResize();
    // act
    layout.sliderWidth = 2000;
    await layout.notifyResize();
    // assert
    expect(wrapper.findComponent(SliderHandle).props()).to.include({
      minPaneWidth: 960,
      maxPaneWidth: 2000 - 480 - HANDLE_WIDTH,
    });
  });
  it('resizes the first pane by the sum of all moves', async () => {
    // arrange
    layout.sliderWidth = 1000;
    layout.firstWidth = 600;
    const wrapper = mountComponent();
    const handle = wrapper.findComponent(SliderHandle);
    // act
    for (let move = 0; move < 10; move++) {
      handle.vm.$emit('resized', 1);
    }
    await layout.runNextFrame();
    // assert
    expect(wrapper.find<HTMLElement>('.first').element.style.width).to.equal('610px');
  });
  it('updates the width of the first pane after a move', async () => {
    // arrange
    const expectedWidth = 632;
    layout.firstWidth = 600;
    const wrapper = mountComponent();
    await layout.notifyResize();
    // act
    wrapper.findComponent(SliderHandle).vm.$emit('resized', 32);
    layout.firstWidth = expectedWidth;
    await layout.runNextFrame();
    // assert
    expect(wrapper.findComponent(SliderHandle).props('paneWidth')).to.equal(expectedWidth);
  });
});

function mountComponent(props?: {
  readonly firstName?: string,
  readonly firstMinWidth?: string,
  readonly secondMinWidth?: string,
}) {
  return shallowMount(HorizontalResizeSlider, {
    props: {
      firstName: props?.firstName ?? 'First',
      firstInitialWidth: '66%',
      firstMinWidth: props?.firstMinWidth ?? '10%',
      secondMinWidth: props?.secondMinWidth ?? '10%',
    },
  });
}

/* jsdom has no layout, so this provides the widths, the frames and the resize notifications. */
class LayoutFake {
  public sliderWidth = 1000;

  public firstWidth = 600;

  private readonly observerCallbacks = new Array<() => void>();

  private readonly frameCallbacks = new Map<number, () => void>();

  private nextFrameId = 1;

  private offsetWidthSpy: MockInstance | undefined;

  public install(): void {
    const { observerCallbacks } = this;
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    function ResizeObserverFake(callback: () => void) {
      observerCallbacks.push(callback);
      return { observe: () => {}, disconnect: () => {} };
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverFake);
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
      const id = this.nextFrameId++;
      this.frameCallbacks.set(id, callback);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      this.frameCallbacks.delete(id);
    });
    this.offsetWidthSpy = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(this.getOffsetWidth());
  }

  public uninstall(): void {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    this.offsetWidthSpy?.mockRestore();
  }

  public async notifyResize(): Promise<void> {
    await flushPromises();
    vi.advanceTimersByTime(1000); // Leaves the throttling period
    this.observerCallbacks.forEach((callback) => callback());
    await this.runNextFrame();
  }

  public async runNextFrame(): Promise<void> {
    const callbacks = [...this.frameCallbacks.values()];
    this.frameCallbacks.clear();
    callbacks.forEach((callback) => callback());
    await flushPromises();
  }

  private getOffsetWidth(): () => number {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const layout = this;
    return function getOffsetWidth(this: HTMLElement): number {
      if (this.classList.contains('slider')) {
        return layout.sliderWidth;
      }
      return this.classList.contains('first')
        ? layout.firstWidth
        : layout.sliderWidth - layout.firstWidth - HANDLE_WIDTH;
    };
  }
}
