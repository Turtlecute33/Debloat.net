import type { Application } from '@/domain/Application/Application';
import type { ExecutableId } from '@/domain/Executables/Identifiable';
import { openSavedScript, type OpenSavedScriptOutcome, type SavedScriptOpener } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import { applyRestorePlan, type RestorePlanApplier } from '@/application/Context/State/Selection/Restore/RestorePlanApplier';
import type { RestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanner';
import type { useCollectionState } from './UseCollectionState';

/** A script with every Windows tweak has about 7 MB. */
export const MaxSavedScriptMegabytes = 50;

export type SavedScriptFile = Pick<File, 'size' | 'text'>;

export function useSavedScriptRestore(
  collectionState: ReturnType<typeof useCollectionState>,
  application: Application,
  openText: SavedScriptOpener = openSavedScript,
  applyPlan: RestorePlanApplier = applyRestorePlan,
) {
  const { currentState, modifyCurrentContext } = collectionState;

  /** Reads the file in memory and changes nothing. */
  async function openFile(file: SavedScriptFile): Promise<OpenSavedScriptOutcome> {
    if (file.size > MaxSavedScriptMegabytes * 1024 * 1024) {
      return { errorType: 'FileTooLarge' };
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      return { errorType: 'FileReadError' };
    }
    return openText(text, application, currentState.value.os);
  }

  function restoreSelection(plan: RestorePlan, addedScriptIds: readonly ExecutableId[]): void {
    modifyCurrentContext((context) => {
      context.changeContext(plan.os);
      applyPlan(plan, addedScriptIds, context.state.selection.scripts);
    });
  }

  return {
    openFile,
    restoreSelection,
  };
}
