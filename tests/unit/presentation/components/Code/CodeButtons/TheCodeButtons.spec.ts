import { describe, it, expect } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { InjectionKeys } from '@/presentation/injectionSymbols';
import CodeCopyButton from '@/presentation/components/Code/CodeButtons/CodeCopyButton.vue';
import OpenSavedScriptButton from '@/presentation/components/Code/CodeButtons/Restore/OpenSavedScriptButton.vue';
import CodeSaveButton from '@/presentation/components/Code/CodeButtons/Save/CodeSaveButton.vue';
import TheCodeButtons from '@/presentation/components/Code/CodeButtons/TheCodeButtons.vue';
import { UseCurrentCodeStub } from '@tests/unit/shared/Stubs/UseCurrentCodeStub';

describe('TheCodeButtons', () => {
  const testScenarios: readonly {
    readonly description: string;
    readonly currentCode: string;
    readonly hasCodeActions: boolean;
  }[] = [
    { description: 'nothing selected', currentCode: '', hasCodeActions: false },
    { description: 'script selected', currentCode: 'code', hasCodeActions: true },
  ];
  testScenarios.forEach(({ description, currentCode, hasCodeActions }) => {
    it(description, () => {
      // act
      const wrapper = shallowMount(TheCodeButtons, {
        global: {
          provide: {
            [InjectionKeys.useCurrentCode.key]: () => new UseCurrentCodeStub()
              .withCurrentCode(currentCode)
              .get(),
          },
          renderStubDefaultSlot: true,
        },
      });
      // assert
      expect(wrapper.getComponent(OpenSavedScriptButton).props('iconOnly')).to.equal(hasCodeActions);
      expect(wrapper.findComponent(CodeCopyButton).exists()).to.equal(hasCodeActions);
      expect(wrapper.findComponent(CodeSaveButton).exists()).to.equal(hasCodeActions);
    });
  });
});
