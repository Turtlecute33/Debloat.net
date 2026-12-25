import { describe, it, expect } from 'vitest';
import { VueWrapper, shallowMount } from '@vue/test-utils';
import { nextTick } from 'vue';
import CopyableCommand from '@/presentation/components/Code/CodeButtons/Save/BrowserRunInstructions/Steps/CopyableCommand.vue';
import { expectThrowsAsync } from '@tests/shared/Assertions/ExpectThrowsAsync';
import { InjectionKeys } from '@/presentation/injectionSymbols';
import type { Clipboard } from '@/presentation/components/Shared/Hooks/Clipboard/Clipboard';
import { UseClipboardStub } from '@tests/unit/shared/Stubs/UseClipboardStub';
import { DialogStub } from '@tests/unit/shared/Stubs/DialogStub';
import { ClipboardStub } from '@tests/unit/shared/Stubs/ClipboardStub';
import { expectExists } from '@tests/shared/Assertions/ExpectExists';
import FlatButton from '@/presentation/components/Shared/FlatButton.vue';
import type { ComponentPublicInstance } from 'vue';

const DOM_SELECTOR_CODE_SLOT = 'code > span:nth-of-type(2)';
const DOM_SELECTOR_TOOLTIP = '.tooltip';
const DOM_SELECTOR_STATUS = '[role="status"]';
const COMPONENT_TOOLTIP_WRAPPER_NAME = 'TooltipWrapper';

describe('CopyableCommand.vue', () => {
  it('renders a slot content inside a <code> element', () => {
    // arrange
    const expectedSlotContent = 'Example Code';
    const wrapper = mountComponent({
      slotContent: expectedSlotContent,
    });
    // act
    const codeSlot = wrapper.find(DOM_SELECTOR_CODE_SLOT);
    const actualContent = codeSlot.text();
    // assert
    expect(actualContent).to.equal(expectedSlotContent);
  });
  it('gives the copy button an accessible name', () => {
    // arrange
    const expectedName = 'Copy';

    // act
    const wrapper = mountComponent();

    // assert
    const copyButton = wrapper.findComponent(FlatButton);
    expect(copyButton.attributes('aria-label')).to.equal(expectedName);
  });
  describe('copy', () => {
    it('calls copyText when the copy button is clicked', async () => {
      // arrange
      const expectedCode = 'Code to be copied';
      const clipboardStub = new ClipboardStub();
      const wrapper = mountComponent({
        clipboard: clipboardStub,
      });
      const referencedElement = createElementWithTextContent(expectedCode);
      setSlotContainerElement(wrapper, referencedElement);
      // act
      const copyButton = wrapper.findComponent(FlatButton);
      await copyButton.trigger('click');
      // assert
      const calls = clipboardStub.callHistory;
      expect(calls).to.have.lengthOf(1);
      const call = calls.find((c) => c.methodName === 'copyText');
      expectExists(call);
      const [actualCode] = call.args;
      expect(actualCode).to.equal(expectedCode);
    });
    it('shows and announces that the command was copied', async () => {
      // arrange
      const wrapper = mountComponent();
      setSlotContainerElement(wrapper, createElementWithTextContent('code'));
      // act
      await wrapper.vm.copyCode();
      await nextTick();
      // assert
      expect(wrapper.find(DOM_SELECTOR_TOOLTIP).text()).to.equal('Copied');
      expect(wrapper.find(DOM_SELECTOR_STATUS).text()).to.equal('Copied');
    });
    it('shows an error when copying fails', async () => {
      // arrange
      const dialog = new DialogStub();
      const wrapper = mountComponent({
        clipboard: { copyText: () => Promise.reject(new Error('injected refusal')) },
        dialog,
      });
      setSlotContainerElement(wrapper, createElementWithTextContent('code'));
      // act
      await wrapper.vm.copyCode();
      await nextTick();
      // assert
      expect(dialog.callHistory.map((call) => call.methodName)).to.deep.equal(['showError']);
      expect(wrapper.find(DOM_SELECTOR_TOOLTIP).text()).to.equal('Copy');
      expect(wrapper.find(DOM_SELECTOR_STATUS).text()).to.equal('');
    });
    it('throws an error when referenced element is undefined during copy', async () => {
      // arrange
      const expectedError = 'Code element could not be found.';
      const wrapper = mountComponent();
      const referencedElement = undefined;
      setSlotContainerElement(wrapper, referencedElement);
      // act
      const act = () => wrapper.vm.copyCode();
      // assert
      await expectThrowsAsync(act, expectedError);
    });
    it('throws an error when reference element has no textContent during copy', async () => {
      // arrange
      const expectedError = 'Code element does not contain any text.';
      const wrapper = mountComponent();
      const referencedElement = createElementWithTextContent('');
      setSlotContainerElement(wrapper, referencedElement);
      // act
      const act = () => wrapper.vm.copyCode();
      // assert
      await expectThrowsAsync(act, expectedError);
    });
  });
});

function mountComponent(options?: {
  readonly clipboard?: Clipboard,
  readonly slotContent?: string,
  readonly dialog?: DialogStub,
}) {
  return shallowMount(CopyableCommand, {
    global: {
      provide: {
        [InjectionKeys.useClipboard.key]:
          () => {
            if (options?.clipboard) {
              return new UseClipboardStub(options.clipboard).get();
            }
            return new UseClipboardStub().get();
          },
        [InjectionKeys.useDialog.key]: () => ({ dialog: options?.dialog ?? new DialogStub() }),
      },
      stubs: {
        [COMPONENT_TOOLTIP_WRAPPER_NAME]: {
          name: COMPONENT_TOOLTIP_WRAPPER_NAME,
          template: '<slot /><span class="tooltip"><slot name="tooltip" /></span>',
        },
        CopyStatus: false,
      },
    },
    slots: {
      default: options?.slotContent ?? 'Stubbed slot content',
    },
  });
}

function setSlotContainerElement(
  wrapper: VueWrapper<unknown>,
  element?: HTMLElement,
) {
  (wrapper.vm as ComponentPublicInstance<typeof CopyableCommand>).copyableTextHolder = element;
}

function createElementWithTextContent(textContent: string): HTMLElement {
  const element = document.createElement('span');
  element.textContent = textContent;
  return element;
}
