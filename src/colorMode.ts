import type { CountState } from './config.js';

export type StatusBarColorMode =
  | 'foregroundOnly'
  | 'themeBackground'
  | 'customBackground'
  | 'activeCustomBackground';

export function usesSharedColorCustomizations(mode: StatusBarColorMode): boolean {
  return mode === 'customBackground' || mode === 'activeCustomBackground';
}

export function managedColorStates(
  mode: StatusBarColorMode,
  activeState: CountState
): CountState[] {
  if (!usesSharedColorCustomizations(mode)) {
    return [];
  }

  return mode === 'activeCustomBackground'
    ? [activeState]
    : ['unsaved', 'clean'];
}
