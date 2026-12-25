import {
  beforeEach, afterEach, vi, expect,
} from 'vitest';
import type { FunctionKeys } from '@/TypeHelpers';

export function failTestOnConsoleError() {
  const consoleMethodsToCheck: readonly FunctionKeys<Console>[] = [
    'warn',
    'error',
  ];

  beforeEach(() => {
    consoleMethodsToCheck.forEach((methodName) => {
      // `spyOn` returns the old spy with its calls if a failed test skipped the cleanup below
      vi.spyOn(console, methodName).mockClear();
    });
  });

  afterEach(() => {
    consoleMethodsToCheck.forEach((methodName) => {
      expect(console[methodName]).not.toHaveBeenCalled();
    });
    // Cleanup
    consoleMethodsToCheck.forEach((methodName) => {
      vi.spyOn(console, methodName).mockReset();
    });
  });
}
