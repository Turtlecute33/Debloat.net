import { describe, it, expect } from 'vitest';
import { applyRestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanApplier';
import { InMemoryScriptSelection } from '@/application/Context/State/Selection/Script/InMemoryScriptSelection';
import type { SelectedScript } from '@/application/Context/State/Selection/Script/SelectedScript';
import { UserSelectedScript } from '@/application/Context/State/Selection/Script/UserSelectedScript';
import { CategoryCollectionStub } from '@tests/unit/shared/Stubs/CategoryCollectionStub';
import { CategoryStub } from '@tests/unit/shared/Stubs/CategoryStub';
import { RestorePlanStub } from '@tests/unit/shared/Stubs/RestorePlanStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';

describe('applyRestorePlan', () => {
  it('replaces the selection with one change, in file order', () => {
    // arrange
    const [a, b, c, d, e] = ['a', 'b', 'c', 'd', 'e'].map((id) => new ScriptStub(id));
    const collection = new CategoryCollectionStub()
      .withAction(new CategoryStub('parent').withScripts(a, b, c, d, e));
    const selection = new InMemoryScriptSelection(collection, [
      new UserSelectedScript(a, false),
      new UserSelectedScript(b, false),
    ]);
    const notifications = new Array<readonly SelectedScript[]>();
    selection.changed.on((scripts) => notifications.push([...scripts]));
    const plan = new RestorePlanStub().with({
      restored: [{ script: c, isReverted: true }, { script: a, isReverted: false }],
      addedSince: [d, e],
    });
    // act
    applyRestorePlan(plan, ['e'], selection);
    // assert
    expect(notifications).to.have.lengthOf(1);
    expect(notifications[0].map(({ id, revert }) => [id, revert]))
      .to.deep.equal([['c', true], ['a', false], ['e', false]]);
    expect(selection.selectedScripts).to.deep.equal(notifications[0]);
  });
  it('ignores a chosen script that the plan does not offer', () => {
    // arrange
    const [a, b] = ['a', 'b'].map((id) => new ScriptStub(id));
    const collection = new CategoryCollectionStub()
      .withAction(new CategoryStub('parent').withScripts(a, b));
    const selection = new InMemoryScriptSelection(collection, []);
    const plan = new RestorePlanStub().with({ restored: [{ script: a, isReverted: false }] });
    // act
    applyRestorePlan(plan, ['b'], selection);
    // assert
    expect(selection.selectedScripts.map(({ id }) => id)).to.deep.equal(['a']);
  });
});
