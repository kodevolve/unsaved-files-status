import assert from 'node:assert/strict';
import test from 'node:test';

import {
  navigationTargetIndex,
  orderNavigationItems,
  type NavigationItem,
  type NavigationOrder
} from '../navigation.js';

function item(
  name: string,
  options: Partial<NavigationItem<string>> = {}
): NavigationItem<string> {
  return {
    value: name,
    key: options.key ?? name,
    name,
    path: options.path ?? name,
    fileType: options.fileType ?? '',
    untitled: options.untitled ?? false,
    editorIndex: options.editorIndex ?? 0,
    recentIndex: options.recentIndex ?? 0
  };
}

test('navigation ordering is deterministic for every supported order', () => {
  const items = [
    item('zeta.ts', { path: 'b/zeta.ts', fileType: 'ts', editorIndex: 0, recentIndex: 2 }),
    item('alpha.json', { path: 'c/alpha.json', fileType: 'json', editorIndex: 2, recentIndex: 3 }),
    item('Untitled-1', { path: 'Untitled-1', untitled: true, editorIndex: 1, recentIndex: 1 })
  ];
  const expected: Record<NavigationOrder, string[]> = {
    editorOrder: ['zeta.ts', 'Untitled-1', 'alpha.json'],
    alphabetical: ['alpha.json', 'Untitled-1', 'zeta.ts'],
    workspacePath: ['zeta.ts', 'alpha.json', 'Untitled-1'],
    fileType: ['Untitled-1', 'alpha.json', 'zeta.ts'],
    recentlyUsed: ['alpha.json', 'zeta.ts', 'Untitled-1'],
    namedFirst: ['alpha.json', 'zeta.ts', 'Untitled-1']
  };

  for (const [order, names] of Object.entries(expected) as Array<[NavigationOrder, string[]]>) {
    assert.deepEqual(orderNavigationItems(items, order).map((entry) => entry.name), names);
  }
});

test('navigation starts at the appropriate edge without an active dirty file', () => {
  assert.equal(navigationTargetIndex(3, -1, 1, true), 0);
  assert.equal(navigationTargetIndex(3, -1, -1, true), 2);
});

test('navigation wraps only when enabled', () => {
  assert.equal(navigationTargetIndex(3, 2, 1, true), 0);
  assert.equal(navigationTargetIndex(3, 0, -1, true), 2);
  assert.equal(navigationTargetIndex(3, 2, 1, false), undefined);
  assert.equal(navigationTargetIndex(3, 0, -1, false), undefined);
  assert.equal(navigationTargetIndex(0, -1, 1, true), undefined);
});
