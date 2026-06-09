export type NavigationOrder =
  | 'editorOrder'
  | 'alphabetical'
  | 'workspacePath'
  | 'fileType'
  | 'recentlyUsed'
  | 'namedFirst';

export interface NavigationItem<T> {
  value: T;
  key: string;
  name: string;
  path: string;
  fileType: string;
  untitled: boolean;
  editorIndex: number;
  recentIndex: number;
}

export function orderNavigationItems<T>(
  items: NavigationItem<T>[],
  order: NavigationOrder
): NavigationItem<T>[] {
  const compareText = (left: string, right: string): number => (
    left.localeCompare(right, undefined, { sensitivity: 'base', numeric: true })
  );
  const byName = (left: NavigationItem<T>, right: NavigationItem<T>): number => (
    compareText(left.name, right.name) || compareText(left.path, right.path)
  );

  return [...items].sort((left, right) => {
    switch (order) {
      case 'editorOrder':
        return left.editorIndex - right.editorIndex || byName(left, right);
      case 'workspacePath':
        return compareText(left.path, right.path) || byName(left, right);
      case 'fileType':
        return compareText(left.fileType, right.fileType) || byName(left, right);
      case 'recentlyUsed':
        return right.recentIndex - left.recentIndex || byName(left, right);
      case 'namedFirst':
        return Number(left.untitled) - Number(right.untitled) || byName(left, right);
      case 'alphabetical':
      default:
        return byName(left, right);
    }
  });
}

export function navigationTargetIndex(
  length: number,
  currentIndex: number,
  direction: 1 | -1,
  wrap: boolean
): number | undefined {
  if (length === 0) {
    return undefined;
  }

  if (currentIndex < 0 || currentIndex >= length) {
    return direction === 1 ? 0 : length - 1;
  }

  const next = currentIndex + direction;

  if (next >= 0 && next < length) {
    return next;
  }

  if (!wrap) {
    return undefined;
  }

  return direction === 1 ? 0 : length - 1;
}
