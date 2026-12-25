import { describe, it, expect } from 'vitest';
import type { OpenSavedScriptErrorType } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import { createOpenScriptErrorDialog } from '@/presentation/components/Code/CodeButtons/Restore/OpenScriptErrorDialog';

describe('createOpenScriptErrorDialog', () => {
  const testScenarios: Record<OpenSavedScriptErrorType, string> = {
    FileTooLarge: 'larger than 50 MB',
    FileReadError: 'could not read the file',
    NoKnownScript: 'does not contain any tweak that this site knows',
    CatalogChangesLoadError: 'could not be loaded',
  };
  Object.entries(testScenarios).forEach(([errorType, expectedText]) => {
    it(errorType, () => {
      // act
      const [title, message] = createOpenScriptErrorDialog(errorType as OpenSavedScriptErrorType);
      // assert
      expect(title).to.equal('Error Opening Script');
      expect(message).to.include(expectedText);
      expect(message).to.include('Your selection did not change.');
      expect(message).to.include('\n- ');
    });
  });
});
