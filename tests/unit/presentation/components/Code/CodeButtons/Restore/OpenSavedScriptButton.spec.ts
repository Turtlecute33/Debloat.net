import { describe, it, expect } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { InjectionKeys } from '@/presentation/injectionSymbols';
import OpenSavedScriptButton from '@/presentation/components/Code/CodeButtons/Restore/OpenSavedScriptButton.vue';
import RestorePreviewDialog from '@/presentation/components/Code/CodeButtons/Restore/RestorePreviewDialog.vue';
import type { useSavedScriptRestore } from '@/presentation/components/Shared/Hooks/UseSavedScriptRestore';
import type { OpenSavedScriptOutcome } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import { DialogStub } from '@tests/unit/shared/Stubs/DialogStub';
import { RestorePlanStub } from '@tests/unit/shared/Stubs/RestorePlanStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';

type Restore = ReturnType<typeof useSavedScriptRestore>;

const DOM_CLASS_ICON_ONLY = 'icon-only';

describe('OpenSavedScriptButton', () => {
  it('opens the file picker', async () => {
    // arrange
    const { wrapper } = mountComponent();
    let isPickerOpen = false;
    wrapper.get<HTMLInputElement>('input[type=file]').element.addEventListener('click', () => {
      isPickerOpen = true;
    });
    // act
    await wrapper.get('button').trigger('click');
    // assert
    expect(isPickerOpen).to.equal(true);
  });
  it('marks only its own button as icon-only, not the buttons of the dialog', async () => {
    // arrange
    const { wrapper } = mountComponent({ plan: createPlan() }, { iconOnly: true });
    // act
    await chooseFile(wrapper);
    // assert
    const iconOnlyElements = wrapper.findAll(`.${DOM_CLASS_ICON_ONLY}`);
    expect(iconOnlyElements.map((element) => element.text())).to.deep.equal(['Open saved script']);
    expect(wrapper.getComponent(RestorePreviewDialog).element.closest(`.${DOM_CLASS_ICON_ONLY}`))
      .to.equal(null);
  });
  it('shows its text by default', () => {
    // act
    const { wrapper } = mountComponent();
    // assert
    expect(wrapper.find(`.${DOM_CLASS_ICON_ONLY}`).exists()).to.equal(false);
  });
  it('shows the plan and does not change the selection yet', async () => {
    // arrange
    const plan = createPlan();
    const { wrapper, restoredPlans } = mountComponent({ plan });
    // act
    await chooseFile(wrapper);
    // assert
    const preview = wrapper.getComponent(RestorePreviewDialog);
    expect(preview.props('plan')).to.equal(plan);
    expect(preview.props('modelValue')).to.equal(true);
    expect(restoredPlans).to.have.lengthOf(0);
  });
  it('restores after confirmation, closes the dialog and announces it', async () => {
    // arrange
    const plan = createPlan();
    const { wrapper, restoredPlans } = mountComponent({ plan });
    await chooseFile(wrapper);
    const preview = wrapper.getComponent(RestorePreviewDialog);
    // act
    preview.vm.$emit('confirm', ['new script']);
    await wrapper.vm.$nextTick();
    // assert
    expect(restoredPlans).to.deep.equal([[plan, ['new script']]]);
    expect(preview.props('modelValue')).to.equal(false);
    expect(wrapper.get('[role=status]').text()).to.equal('Selection restored');
  });
  it('changes nothing after cancel', async () => {
    // arrange
    const { wrapper, restoredPlans } = mountComponent({ plan: createPlan() });
    await chooseFile(wrapper);
    const preview = wrapper.getComponent(RestorePreviewDialog);
    // act
    preview.vm.$emit('update:modelValue', false);
    await wrapper.vm.$nextTick();
    // assert
    expect(preview.props('modelValue')).to.equal(false);
    expect(restoredPlans).to.have.lengthOf(0);
  });
  it('shows an error for a file that cannot be used', async () => {
    // arrange
    const { wrapper, dialog, restoredPlans } = mountComponent({ errorType: 'NoKnownScript' });
    // act
    await chooseFile(wrapper);
    // assert
    expect(dialog.callHistory.map(({ methodName }) => methodName)).to.deep.equal(['showError']);
    expect(wrapper.findComponent(RestorePreviewDialog).exists()).to.equal(false);
    expect(restoredPlans).to.have.lengthOf(0);
  });
  it('does nothing if the file picker is closed without a file', async () => {
    // arrange
    const { wrapper, openedFiles } = mountComponent({ plan: createPlan() });
    // act
    await wrapper.get('input[type=file]').trigger('change');
    // assert
    expect(openedFiles).to.have.lengthOf(0);
  });
});

function createPlan() {
  return new RestorePlanStub().with({
    restored: [{ script: new ScriptStub('a'), isReverted: false, savedNames: ['a'] }],
  });
}

async function chooseFile(wrapper: VueWrapper) {
  const input = wrapper.get<HTMLInputElement>('input[type=file]');
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [new File(['text'], 'privacy-script.bat')],
  });
  await input.trigger('change');
  await flushPromises();
}

function mountComponent(
  outcome: OpenSavedScriptOutcome = { errorType: 'NoKnownScript' },
  props: { readonly iconOnly?: boolean } = {},
) {
  const dialog = new DialogStub();
  const openedFiles = new Array<Parameters<Restore['openFile']>[0]>();
  const restoredPlans = new Array<Parameters<Restore['restoreSelection']>>();
  const restore: Restore = {
    openFile: (file) => {
      openedFiles.push(file);
      return Promise.resolve(outcome);
    },
    restoreSelection: (...args) => {
      restoredPlans.push(args);
    },
  };
  const wrapper = mount(OpenSavedScriptButton, {
    props,
    global: {
      provide: {
        [InjectionKeys.useSavedScriptRestore.key]: () => restore,
        [InjectionKeys.useDialog.key]: () => ({ dialog }),
      },
      stubs: { AppIcon: true, RestorePreviewDialog: true },
    },
  });
  return {
    wrapper, dialog, openedFiles, restoredPlans,
  };
}
