import type { SavedScript, SavedScriptHeading } from '@/application/Context/State/Selection/Restore/SavedScriptParser';
import { ScriptLanguage } from '@/domain/ScriptMetadata/ScriptLanguage';

export class SavedScriptStub implements SavedScript {
  public language = ScriptLanguage.batchfile;

  public version?: string;

  public date?: Date = new Date('2026-11-10T12:00:00Z');

  public headings: readonly SavedScriptHeading[] = [];

  public withLanguage(language: ScriptLanguage): this {
    this.language = language;
    return this;
  }

  public withDate(date: Date | undefined): this {
    this.date = date;
    return this;
  }

  public withVersion(version: string | undefined): this {
    this.version = version;
    return this;
  }

  public withHeadings(...headings: readonly (SavedScriptHeading | string)[]): this {
    this.headings = headings.map((heading) => (
      typeof heading === 'string' ? { name: heading, isReverted: false } : heading
    ));
    return this;
  }
}
