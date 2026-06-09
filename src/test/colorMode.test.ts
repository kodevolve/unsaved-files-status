import assert from 'node:assert/strict';
import test from 'node:test';

import {
  managedColorStates,
  usesSharedColorCustomizations
} from '../colorMode.js';

test('safe color modes never manage shared color customizations', () => {
  assert.equal(usesSharedColorCustomizations('foregroundOnly'), false);
  assert.equal(usesSharedColorCustomizations('themeBackground'), false);
  assert.deepEqual(managedColorStates('foregroundOnly', 'unsaved'), []);
  assert.deepEqual(managedColorStates('themeBackground', 'clean'), []);
});

test('custom color modes manage only their intended states', () => {
  assert.deepEqual(managedColorStates('activeCustomBackground', 'unsaved'), ['unsaved']);
  assert.deepEqual(managedColorStates('activeCustomBackground', 'clean'), ['clean']);
  assert.deepEqual(managedColorStates('customBackground', 'unsaved'), ['unsaved', 'clean']);
});
