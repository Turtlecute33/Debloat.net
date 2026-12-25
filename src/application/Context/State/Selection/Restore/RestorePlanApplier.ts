import type { ExecutableId } from '@/domain/Executables/Identifiable';
import type { ScriptSelection } from '@/application/Context/State/Selection/Script/ScriptSelection';
import type { ScriptSelectionChange } from '@/application/Context/State/Selection/Script/ScriptSelectionChange';
import type { RestorePlan } from './RestorePlanner';

export interface RestorePlanApplier {
  (
    plan: RestorePlan,
    addedScriptIds: readonly ExecutableId[],
    selection: ScriptSelection,
  ): void;
}

/**
 * Replaces the selection with the scripts of the plan and the chosen new scripts.
 *
 * It sends a single change, so the script is generated once. Everything is deselected first,
 * because the generated script follows the order of selection and has to match the saved file.
 */
export const applyRestorePlan: RestorePlanApplier = (plan, addedScriptIds, selection) => {
  const chosenIds = new Set(addedScriptIds);
  selection.processChanges({
    changes: [
      ...selection.selectedScripts.map(({ id }): ScriptSelectionChange => ({
        scriptId: id,
        newStatus: { isSelected: false },
      })),
      ...plan.restored.map(({ script, isReverted }): ScriptSelectionChange => ({
        scriptId: script.executableId,
        newStatus: { isSelected: true, isReverted },
      })),
      ...plan.addedSince
        .filter((script) => chosenIds.has(script.executableId))
        .map((script): ScriptSelectionChange => ({
          scriptId: script.executableId,
          newStatus: { isSelected: true, isReverted: false },
        })),
    ],
  });
};
