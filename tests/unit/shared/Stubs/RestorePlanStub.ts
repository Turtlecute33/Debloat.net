import type {
  DroppedScript, RestoredScript, RestorePlan, UnavailableScript,
} from '@/application/Context/State/Selection/Restore/RestorePlanner';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';

export class RestorePlanStub implements RestorePlan {
  public os = OperatingSystem.Windows;

  public savedVersion?: string;

  public savedDate?: Date;

  public restored: readonly RestoredScript[] = [];

  public unavailable: readonly UnavailableScript[] = [];

  public revertUnavailable: readonly Script[] = [];

  public leftPresets: readonly DroppedScript[] = [];

  public movedToStrict: readonly DroppedScript[] = [];

  public addedSince: readonly Script[] = [];

  public unrecordedBefore?: Date;

  public with(values: Partial<RestorePlan>): this {
    Object.assign(this, values);
    return this;
  }
}
