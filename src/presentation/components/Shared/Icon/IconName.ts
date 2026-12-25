export const IconNames = [
  'magnifying-glass',
  'copy',
  'circle-info',
  'xmark',
  'left-right',
  'file-arrow-down',
  'folder-open',
  'square-check',
  'logo',
] as const;

export type IconName = typeof IconNames[number];
