import { describe, it, expect } from 'vitest';
import { FileSaverDialog, type SaveAsFunction } from '@/infrastructure/Dialog/Browser/FileSaverDialog';
import { FileType, type SaveFileOutcome } from '@/presentation/common/Dialog';
import { expectExists } from '@tests/shared/Assertions/ExpectExists';

describe('FileSaverDialog', () => {
  describe('saveFile', () => {
    describe('saving file with correct mime type', () => {
      const testCases: ReadonlyArray<{
        readonly fileType: FileType;
        readonly expectedMimeType: string;
      }> = [
        { fileType: FileType.BatchFile, expectedMimeType: 'application/bat' },
        { fileType: FileType.ShellScript, expectedMimeType: 'text/x-shellscript' },
      ];
      testCases.forEach(({ fileType, expectedMimeType }) => {
        it(`correct mimeType for ${FileType[fileType]}`, () => {
          // arrange
          let actualMimeType: string | undefined;
          const saveAsSpy: SaveAsFunction = (blob) => {
            actualMimeType = blob.type;
          };

          // act
          new SaveFileTestSetup()
            .withFileType(fileType)
            .withSaveAs(saveAsSpy)
            .saveFile();

          // assert
          expect(actualMimeType).to.equal(expectedMimeType);
        });
      });
    });
    it('blob contains correct file contents', async () => {
      // arrange
      const expectedFileContents = 'expected file contents';
      let actualBlob: Blob | undefined;
      const saveAsSpy: SaveAsFunction = (blob) => {
        actualBlob = blob;
      };

      // act
      new SaveFileTestSetup()
        .withSaveAs(saveAsSpy)
        .withFileContents(expectedFileContents)
        .saveFile();

      // assert
      expectExists(actualBlob);
      const actualFileContents = await actualBlob.text();
      expect(actualFileContents).to.equal(expectedFileContents);
    });
    it('reports success when the download starts', () => {
      // arrange
      const expectedOutcome: SaveFileOutcome = { success: true };

      // act
      const actualOutcome = new SaveFileTestSetup()
        .saveFile();

      // assert
      expect(actualOutcome).to.deep.equal(expectedOutcome);
    });
    it('reports the error when the download cannot start', () => {
      // arrange
      const errorMessage = 'injected fail';
      const expectedOutcome: SaveFileOutcome = {
        success: false,
        error: { type: 'FileCreationError', message: errorMessage },
      };
      const failingSaveAs: SaveAsFunction = () => {
        throw new Error(errorMessage);
      };

      // act
      const actualOutcome = new SaveFileTestSetup()
        .withSaveAs(failingSaveAs)
        .saveFile();

      // assert
      expect(actualOutcome).to.deep.equal(expectedOutcome);
    });
  });
});

class SaveFileTestSetup {
  private saveAs: SaveAsFunction = () => {};

  private fileContents: string = `${SaveFileTestSetup.name} file contents`;

  private filename: string = `${SaveFileTestSetup.name} filename`;

  private fileType: FileType = FileType.BatchFile;

  public withSaveAs(saveAs: SaveAsFunction): this {
    this.saveAs = saveAs;
    return this;
  }

  public withFileContents(fileContents: string): this {
    this.fileContents = fileContents;
    return this;
  }

  public withFileType(fileType: FileType): this {
    this.fileType = fileType;
    return this;
  }

  public saveFile() {
    const dialog = new FileSaverDialog(
      this.saveAs,
    );
    return dialog.saveFile(
      this.fileContents,
      this.filename,
      this.fileType,
    );
  }
}
