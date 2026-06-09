export type CountState = 'unsaved' | 'clean';
export type SupportedBackgroundThemeColor = 'statusBarItem.errorBackground' | 'statusBarItem.warningBackground';
export type SupportedForegroundThemeColor = 'statusBarItem.errorForeground' | 'statusBarItem.warningForeground';

export interface StyleConfig {
  icon: string;
  label: string;
  tooltip: string;
  color: string;
  backgroundColor: string;
}

export function countState(count: number): CountState {
  return count > 0 ? 'unsaved' : 'clean';
}

export function formatTemplate(template: string, count: number): string {
  return template.replaceAll('{count}', count.toString());
}

export function statusText(style: Pick<StyleConfig, 'icon' | 'label'>, count: number): string {
  const label = formatTemplate(style.label, count);
  const icon = style.icon.trim();

  return icon.length > 0 ? `${icon} ${label}` : label;
}

export function isUntitledLike(document: {
  fileName: string;
  isUntitled: boolean;
  uriPath: string;
  uriScheme: string;
  uriString: string;
}): boolean {
  const candidates = [
    document.fileName,
    document.uriPath,
    document.uriString
  ].map((value) => value.replace(/\\/g, '/'));

  return (
    document.isUntitled
    || document.uriScheme === 'untitled'
    || candidates.some((value) => /(?:^|\/|:)Untitled-\d+(?:$|[?#])/.test(value))
  );
}

export function isNormalSavedFileLike(document: {
  fileName: string;
  isUntitled: boolean;
  uriPath: string;
  uriScheme: string;
  uriString: string;
}): boolean {
  const candidates = [
    document.fileName,
    document.uriPath,
    document.uriString
  ].map((value) => value.replace(/\\/g, '/').toLowerCase());

  return (
    (document.uriScheme === 'file' || document.uriScheme === 'vscode-userdata')
    && !isUntitledLike(document)
    && !candidates.some((value) => /\/(?:code|code - insiders|vscode)\/backups\//.test(value))
  );
}

export function isSupportedBackgroundThemeColor(value: string): value is SupportedBackgroundThemeColor {
  return value === 'statusBarItem.errorBackground' || value === 'statusBarItem.warningBackground';
}

export function isThemeColorReference(value: string): boolean {
  return value.includes('.') && !value.startsWith('#');
}

export function backgroundThemeColor(state: CountState): SupportedBackgroundThemeColor {
  return state === 'unsaved'
    ? 'statusBarItem.errorBackground'
    : 'statusBarItem.warningBackground';
}

export function foregroundThemeColor(backgroundColor: SupportedBackgroundThemeColor): SupportedForegroundThemeColor {
  return backgroundColor === 'statusBarItem.errorBackground'
    ? 'statusBarItem.errorForeground'
    : 'statusBarItem.warningForeground';
}
