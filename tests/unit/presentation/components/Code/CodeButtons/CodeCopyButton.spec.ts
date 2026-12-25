import { describe, it, expect } from 'vitest';
import { flushPromises, shallowMount } from '@vue/test-utils';
import { InjectionKeys } from '@/presentation/injectionSymbols';
import CodeCopyButton from '@/presentation/components/Code/CodeButtons/CodeCopyButton.vue';
import { ClipboardStub } from '@tests/unit/shared/Stubs/ClipboardStub';
import type { Clipboard } from '@/presentation/components/Shared/Hooks/Clipboard/Clipboard';
import { DialogStub } from '@tests/unit/shared/Stubs/DialogStub';
import { UseClipboardStub } from '@tests/unit/shared/Stubs/UseClipboardStub';
import { UseCurrentCodeStub } from '@tests/unit/shared/Stubs/UseCurrentCodeStub';
import { expectExists } from '@tests/shared/Assertions/ExpectExists';

const COMPONENT_ICON_BUTTON_WRAPPER_NAME = 'IconButton';
const DOM_SELECTOR_STATUS = '[role="status"]';

describe('CodeCopyButton', () => {
  it('copies current code when clicked', async () => {
    // arrange
    const expectedCode = 'code to be copied';
    const clipboard = new ClipboardStub();
    const wrapper = mountComponent({
      clipboard,
      currentCode: expectedCode,
    });

    // act
    await clickCopy(wrapper);

    // assert
    const calls = clipboard.callHistory;
    expect(calls).to.have.lengthOf(1);
    const call = calls.find((c) => c.methodName === 'copyText');
    expectExists(call);
    const [copiedText] = call.args;
    expect(copiedText).to.equal(expectedCode);
  });
  it('shows and announces that the code was copied', async () => {
    // arrange
    const wrapper = mountComponent();

    // act
    await clickCopy(wrapper);

    // assert
    expect(wrapper.findComponent({ name: COMPONENT_ICON_BUTTON_WRAPPER_NAME }).attributes('text')).to.equal('Copied');
    expect(wrapper.find(DOM_SELECTOR_STATUS).text()).to.equal('Copied');
  });
  it('shows an error when copying fails', async () => {
    // arrange
    const dialog = new DialogStub();
    const wrapper = mountComponent({
      clipboard: { copyText: () => Promise.reject(new Error('injected refusal')) },
      dialog,
    });

    // act
    await clickCopy(wrapper);

    // assert
    expect(dialog.callHistory.map((call) => call.methodName)).to.deep.equal(['showError']);
    expect(wrapper.find(DOM_SELECTOR_STATUS).text()).to.equal('');
  });
});

async function clickCopy(wrapper: ReturnType<typeof mountComponent>) {
  await wrapper.findComponent({ name: COMPONENT_ICON_BUTTON_WRAPPER_NAME }).trigger('click');
  await flushPromises();
}

function mountComponent(options?: {
  clipboard?: Clipboard,
  currentCode?: string,
  dialog?: DialogStub,
}) {
  return shallowMount(CodeCopyButton, {
    global: {
      provide: {
        [InjectionKeys.useClipboard.key]: () => (
          options?.clipboard
            ? new UseClipboardStub(options.clipboard)
            : new UseClipboardStub()
        ).get(),
        [InjectionKeys.useDialog.key]: () => ({ dialog: options?.dialog ?? new DialogStub() }),
        [InjectionKeys.useCurrentCode.key]: () => (
          options?.currentCode === undefined
            ? new UseCurrentCodeStub()
            : new UseCurrentCodeStub().withCurrentCode(options.currentCode)
        ).get(),
      },
      stubs: {
        CopyStatus: false,
        [COMPONENT_ICON_BUTTON_WRAPPER_NAME]: {
          name: COMPONENT_ICON_BUTTON_WRAPPER_NAME,
          template: '<div @click="handleClick()" />',
          emits: ['click'],
          setup: (_, { emit }) => ({
            handleClick: () => emit('click'),
          }),
        },
      },
    },
  });
}
