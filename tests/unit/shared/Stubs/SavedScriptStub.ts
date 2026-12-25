import type { SavedScript, SavedScriptHeading } from '@/application/Context/State/Selection/Restore/SavedScriptParser';
import { ScriptLanguage } from '@/domain/ScriptMetadata/ScriptLanguage';
import { OperatingSystem } from '@/domain/OperatingSystem';

export class SavedScriptStub implements SavedScript {
  public language = ScriptLanguage.batchfile;

  public version?: string;

  public date?: Date = new Date('2026-11-10T12:00:00Z');

  public startCodeOs?: OperatingSystem;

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

  public withStartCodeOs(os: OperatingSystem | undefined): this {
    this.startCodeOs = os;
    return this;
  }

  public withHeadings(...headings: readonly (SavedScriptHeading | string)[]): this {
    this.headings = headings.map((heading) => (
      typeof heading === 'string' ? { name: heading, isReverted: false } : heading
    ));
    return this;
  }
}
