import { describe, it, expect } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import RestorePreviewDialog from '@/presentation/components/Code/CodeButtons/Restore/RestorePreviewDialog.vue';
import RestorePreviewGroup from '@/presentation/components/Code/CodeButtons/Restore/RestorePreviewGroup.vue';
import type { RestoredScript, RestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanner';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import { RestorePlanStub } from '@tests/unit/shared/Stubs/RestorePlanStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';

describe('RestorePreviewDialog', () => {
  describe('summary', () => {
    const script = new ScriptStub('a');
    const testScenarios: Record<string, {
      readonly plan: Partial<RestorePlan>;
      readonly expected: string;
    }> = {
      'date, version and lost tweaks': {
        plan: {
          savedDate: new Date('2026-11-10T23:30:00Z'),
          savedVersion: '0.18.0',
          restored: [createRestoredScript(script)],
          unavailable: [{ name: 'gone' }],
          revertUnavailable: [new ScriptStub('b')],
        },
        expected: 'Windows script from 10 Nov 2026 (v0.18.0). 1 of 3 tweaks can be restored.',
      },
      'no date and version': {
        plan: { os: OperatingSystem.macOS, restored: [createRestoredScript(script)] },
        expected: 'macOS script. 1 of 1 tweak can be restored.',
      },
      'two tweaks that are one now': {
        plan: {
          restored: [createRestoredScript(script, [script.name, 'merged'])],
          unavailable: [{ name: 'gone' }],
        },
        expected: 'Windows script. 2 of 3 tweaks can be restored.',
      },
    };
    Object.entries(testScenarios).forEach(([description, { plan, expected }]) => {
      it(description, () => {
        // act
        const wrapper = mountComponent(plan);
        // assert
        expect(wrapper.text()).to.include(expected);
      });
    });
  });
  it('hides empty groups', () => {
    // act
    const wrapper = mountComponent({ restored: [createRestoredScript(new ScriptStub('a'))] });
    // assert
    expect(wrapper.findAllComponents(RestorePreviewGroup)).to.have.lengthOf(0);
  });
  it('shows a group for every kind of change', () => {
    // arrange
    const script = new ScriptStub('a').withName('Disable `a.exe`');
    // act
    const wrapper = mountComponent({
      restored: [createRestoredScript(script, ['Old name'])],
      leftPresets: [{ script, reason: 'Left reason.' }],
      movedToStrict: [{ script, reason: 'Strict reason.' }],
      unavailable: [{ name: 'Gone', reason: 'Gone reason.' }],
      revertUnavailable: [script],
      addedSince: [script],
    });
    // assert
    const groups = wrapper.findAllComponents(RestorePreviewGroup).map((group) => ({
      title: group.props('title'),
      items: group.findAll('li').map((item) => item.text()),
    }));
    expect(groups).to.deep.equal([
      { title: 'No longer in a preset', items: ['Disable a.exeLeft reason.'] },
      { title: 'Moved from Standard to Strict', items: ['Disable a.exeStrict reason.'] },
      { title: 'No longer available', items: ['GoneGone reason.'] },
      { title: 'Cannot be reverted anymore', items: ['Disable a.exe'] },
      { title: 'Renamed', items: ['Disable a.exeBefore: Old name'] },
      { title: 'New since then', items: ['Disable a.exeStandard'] },
    ]);
  });
  it('lists every old name of a script that others were merged into', () => {
    // arrange
    const script = new ScriptStub('a').withName('Kept');
    // act
    const wrapper = mountComponent({
      restored: [createRestoredScript(script, ['Merged 1', 'Kept', 'Merged 2'])],
    });
    // assert
    const group = wrapper.getComponent(RestorePreviewGroup);
    expect(group.props('title')).to.equal('Renamed');
    expect(group.props('count')).to.equal(2);
    expect(group.findAll('li').map((item) => item.text()))
      .to.deep.equal(['KeptBefore: Merged 1', 'KeptBefore: Merged 2']);
  });
  describe('names from the file', () => {
    it('are shown as text, not as HTML or markdown', () => {
      // arrange
      const name = '<img src=x onerror=alert(1)> **bold** [link](javascript:alert(1))';
      // act
      const wrapper = mountComponent({ unavailable: [{ name }] });
      // assert
      expect(wrapper.text()).to.include(name);
      expect(wrapper.find('img, strong, a').exists()).to.equal(false);
    });
    it('are limited in length and number', () => {
      // arrange
      const unavailable = Array.from({ length: 103 }, (_, i) => ({ name: `${i}-${'x'.repeat(500)}` }));
      // act
      const wrapper = mountComponent({ unavailable });
      // assert
      const items = wrapper.findAll('li').map((item) => item.text());
      expect(items).to.have.lengthOf(101);
      expect(items[0]).to.equal(`0-${'x'.repeat(198)}...`);
      expect(items[100]).to.equal('and 3 more');
    });
  });
  it('says since when changes are recorded if the file is older', () => {
    // act
    const wrapper = mountComponent({
      addedSince: [new ScriptStub('a')],
      unrecordedBefore: new Date('2026-11-09'),
    });
    // assert
    expect(wrapper.text()).to.include('Tweaks added before 9 Nov 2026 are not listed.');
  });
  describe('long lists that need no decision start closed', () => {
    const addedSince = Array.from({ length: 6 }, (_, i) => new ScriptStub(`${i}`));
    it('hides the items until the group is opened', async () => {
      // arrange
      const wrapper = mountComponent({ addedSince });
      const toggle = wrapper.get('h3 button');
      expect(toggle.attributes('aria-expanded')).to.equal('false');
      expect(wrapper.findAll('li')).to.have.lengthOf(0);
      // act
      await toggle.trigger('click');
      // assert
      expect(toggle.attributes('aria-expanded')).to.equal('true');
      expect(wrapper.findAll('li')).to.have.lengthOf(6);
    });
  });
  describe('actions', () => {
    const plan: Partial<RestorePlan> = {
      restored: [createRestoredScript(new ScriptStub('saved'))],
      addedSince: [
        new ScriptStub('new 1').withLevel(RecommendationLevel.Strict),
        new ScriptStub('new 2').withLevel(undefined),
      ],
    };
    it('selects no new tweak on its own', async () => {
      // arrange
      const wrapper = mountComponent(plan);
      // act
      await getButton(wrapper, 'Restore selection').trigger('click');
      // assert
      expect(wrapper.emitted('confirm')).to.deep.equal([[[]]]);
    });
    it('confirms with the new tweaks that are ticked', async () => {
      // arrange
      const wrapper = mountComponent(plan);
      const [first, second] = wrapper.findAll<HTMLInputElement>('input[type=checkbox]');
      // act
      await first.setValue(true);
      await second.setValue(true);
      await first.setValue(false);
      await getButton(wrapper, 'Restore selection').trigger('click');
      // assert
      expect(wrapper.emitted('confirm')).to.deep.equal([[['new 2']]]);
    });
    it('forgets the ticked tweaks when another file is opened', async () => {
      // arrange
      const wrapper = mountComponent(plan);
      await wrapper.get<HTMLInputElement>('input[type=checkbox]').setValue(true);
      // act
      await wrapper.setProps({ plan: new RestorePlanStub().with(plan) });
      await getButton(wrapper, 'Restore selection').trigger('click');
      // assert
      expect(wrapper.emitted('confirm')).to.deep.equal([[[]]]);
    });
    it('describes the checkbox to screen readers', () => {
      // act
      const wrapper = mountComponent(plan);
      // assert
      expect(wrapper.get('input[type=checkbox]').attributes('aria-label'))
        .to.equal('Also select namenew 1 (Strict)');
    });
    it('cancel closes the dialog', async () => {
      // arrange
      const wrapper = mountComponent(plan);
      // act
      await getButton(wrapper, 'Cancel').trigger('click');
      // assert
      expect(wrapper.emitted('update:modelValue')).to.deep.equal([[false]]);
      expect(wrapper.emitted('confirm')).to.equal(undefined);
    });
    it('cannot replace the selection with nothing', () => {
      // act
      const wrapper = mountComponent({ unavailable: [{ name: 'gone' }] });
      // assert
      expect(wrapper.text()).to.not.include('Restore selection');
      expect(wrapper.text()).to.not.include('This replaces');
    });
  });
});

function createRestoredScript(
  script: ScriptStub,
  savedNames: readonly string[] = [script.name],
): RestoredScript {
  return { script, isReverted: false, savedNames };
}

function getButton(wrapper: VueWrapper, text: string) {
  const button = wrapper.findAll('button').find((candidate) => candidate.text() === text);
  if (!button) {
    throw new Error(`Missing button: ${text}`);
  }
  return button;
}

function mountComponent(plan: Partial<RestorePlan>) {
  return mount(RestorePreviewDialog, {
    props: {
      modelValue: true,
      plan: new RestorePlanStub().with(plan),
    },
    global: {
      stubs: {
        AppIcon: true,
        ModalDialog: { template: '<div><slot /></div>' },
      },
    },
  });
}
