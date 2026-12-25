import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import ScriptRow from '@/presentation/components/Scripts/View/Selection/ScriptRow.vue';
import SelectionCheckbox from '@/presentation/components/Scripts/View/Selection/SelectionCheckbox.vue';
import { InjectionKeys } from '@/presentation/injectionSymbols';

describe('ScriptRow.vue', () => {
  it('names the checkbox after the script in plain text', () => {
    // arrange
    const scriptName = 'Disable `pkgstats` **reports**';
    const expectedLabel = 'Select Disable pkgstats reports';

    // act
    const wrapper = mountComponent({ scriptName });

    // assert
    const checkbox = wrapper.findComponent(SelectionCheckbox);
    expect(checkbox.props('accessibleLabel')).to.equal(expectedLabel);
  });
});

function mountComponent(options: {
  readonly scriptName: string,
}) {
  return shallowMount(ScriptRow, {
    props: {
      script: {
        scriptId: 'script',
        name: options.scriptName,
        docs: [],
        isReversible: false,
      },
      isScriptSelected: false,
    },
    global: {
      provide: {
        [InjectionKeys.useUserSelectionState.key]: () => ({
          modifyCurrentSelection: () => {},
        }),
      },
    },
  });
}
