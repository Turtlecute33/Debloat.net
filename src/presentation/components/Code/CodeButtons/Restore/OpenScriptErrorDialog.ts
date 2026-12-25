import type { Dialog } from '@/presentation/common/Dialog';
import type { OpenSavedScriptErrorType } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import { MaxSavedScriptMegabytes } from '@/presentation/components/Shared/Hooks/UseSavedScriptRestore';

export function createOpenScriptErrorDialog(
  errorType: OpenSavedScriptErrorType,
): Parameters<Dialog['showError']> {
  const { cause, solutions } = ErrorTexts[errorType];
  return [
    'Error Opening Script',
    [
      `${cause} Your selection did not change.`,
      '\n',
      [
        'To address this, you can:',
        ...solutions.map((solution) => `- ${solution}`),
      ].join('\n'),
    ].join('\n'),
  ];
}

interface ErrorText {
  readonly cause: string;
  readonly solutions: readonly string[];
}

const ChooseDownloadedFile = 'Choose the .bat or .sh file that you downloaded from this site.';

const ErrorTexts: Record<OpenSavedScriptErrorType, ErrorText> = {
  FileTooLarge: {
    cause: `The file is larger than ${MaxSavedScriptMegabytes} MB, so it is not a script from this site.`,
    solutions: [ChooseDownloadedFile],
  },
  FileReadError: {
    cause: 'The browser could not read the file.',
    solutions: [
      'Check that the file still exists and that you can open it.',
      'Copy the file to another folder and try again.',
    ],
  },
  NoKnownScript: {
    cause: 'The file does not contain any tweak that this site knows.',
    solutions: [
      ChooseDownloadedFile,
      'If you edited the file, keep the comment with the name and the "echo" line below it for each tweak.',
    ],
  },
  CatalogChangesLoadError: {
    cause: 'The list of changed tweaks could not be loaded.',
    solutions: [
      'Check your internet connection and try again.',
      'Reload the page and try again.',
    ],
  },
};
