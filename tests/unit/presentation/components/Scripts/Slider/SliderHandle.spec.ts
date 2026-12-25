import { describe, it, expect } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import SliderHandle from '@/presentation/components/Scripts/Slider/SliderHandle.vue';

const DOM_SELECTOR_HANDLE = '[role="separator"]';

describe('SliderHandle.vue', () => {
  it('describes itself as a window splitter', () => {
    // arrange
    const expectedAttributes = {
      tabindex: '0',
      'aria-orientation': 'vertical',
      'aria-label': 'First pane',
      'aria-valuenow': '700',
      'aria-valuemin': '480',
      'aria-valuemax': '750',
    };
    // act
    const wrapper = mountComponent({
      paneName: 'First pane',
      paneWidth: 700,
      minPaneWidth: 480,
      maxPaneWidth: 750,
    });
    // assert
    expect(wrapper.find(DOM_SELECTOR_HANDLE).attributes()).to.include(expectedAttributes);
  });
  describe('keyboard', () => {
    const testScenarios: ReadonlyArray<{
      readonly key: string;
      readonly expectedDisplacementX: number;
    }> = [
      { key: 'ArrowLeft', expectedDisplacementX: -32 },
      { key: 'ArrowRight', expectedDisplacementX: 32 },
      { key: 'Home', expectedDisplacementX: -220 },
      { key: 'End', expectedDisplacementX: 50 },
    ];
    testScenarios.forEach(({ key, expectedDisplacementX }) => {
      it(`resizes on ${key}`, async () => {
        // arrange
        const wrapper = mountComponent({ paneWidth: 700, minPaneWidth: 480, maxPaneWidth: 750 });
        // act
        await wrapper.find(DOM_SELECTOR_HANDLE).trigger('keydown', { key });
        // assert
        expect(wrapper.emitted('resized')).to.deep.equal([[expectedDisplacementX]]);
      });
    });
    it('ignores other keys', async () => {
      // arrange
      const wrapper = mountComponent();
      // act
      await wrapper.find(DOM_SELECTOR_HANDLE).trigger('keydown', { key: 'Enter' });
      // assert
      expect(wrapper.emitted('resized')).to.equal(undefined);
    });
  });
});

function mountComponent(props?: {
  readonly paneName?: string,
  readonly paneWidth?: number,
  readonly minPaneWidth?: number,
  readonly maxPaneWidth?: number,
}) {
  return shallowMount(SliderHandle, {
    props: {
      paneName: props?.paneName ?? 'Pane',
      paneWidth: props?.paneWidth ?? 0,
      minPaneWidth: props?.minPaneWidth ?? 0,
      maxPaneWidth: props?.maxPaneWidth ?? 0,
    },
  });
}
