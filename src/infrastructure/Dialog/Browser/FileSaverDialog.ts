import fileSaver from 'file-saver';
import { FileType, type SaveFileOutcome } from '@/presentation/common/Dialog';
import type { BrowserSaveFileDialog } from './BrowserSaveFileDialog';

export type SaveAsFunction = (data: Blob, filename?: string) => void;

export class FileSaverDialog implements BrowserSaveFileDialog {
  constructor(
    private readonly fileSaverSaveAs: SaveAsFunction = fileSaver.saveAs,
  ) { }

  public saveFile(
    fileContents: string,
    defaultFilename: string,
    fileType: FileType,
  ): SaveFileOutcome {
    try {
      const blob = new Blob([fileContents], { type: MimeTypes[fileType] });
      this.fileSaverSaveAs(blob, defaultFilename);
    } catch (error) {
      return {
        success: false,
        error: {
          type: 'FileCreationError',
          message: error.message,
        },
      };
    }
    /*
      Means only that the download was started. The browser finishes it later and reports nothing
      back, so a download that it blocks or a full disk cannot be detected here.
    */
    return {
      success: true,
    };
  }
}

const MimeTypes: Record<FileType, string> = {
  // Some browsers (including firefox + IE) require right mime type
  // otherwise they ignore extension and save the file as text.
  [FileType.BatchFile]: 'application/bat', // https://en.wikipedia.org/wiki/Batch_file
  [FileType.ShellScript]: 'text/x-shellscript', // https://de.wikipedia.org/wiki/Shellskript#MIME-Typ
} as const;
