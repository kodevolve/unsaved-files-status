import assert from 'node:assert/strict';
import test from 'node:test';

import {
  backgroundThemeColor,
  countState,
  foregroundThemeColor,
  formatTemplate,
  isSupportedBackgroundThemeColor,
  isThemeColorReference,
  statusText
} from '../config.js';

test('countState maps zero to clean and positive counts to unsaved', () => {
  assert.equal(countState(0), 'clean');
  assert.equal(countState(1), 'unsaved');
  assert.equal(countState(9), 'unsaved');
});

test('formatTemplate replaces every count placeholder', () => {
  assert.equal(formatTemplate('{count} of {count}', 3), '3 of 3');
});

test('statusText includes an icon only when configured', () => {
  assert.equal(statusText({ icon: '$(warning)', label: 'UNSAVED: {count}' }, 2), '$(warning) UNSAVED: 2');
  assert.equal(statusText({ icon: '  ', label: 'UNSAVED: {count}' }, 2), 'UNSAVED: 2');
});

test('theme channels stay fixed so user colors cannot fight over one token', () => {
  assert.equal(backgroundThemeColor('unsaved'), 'statusBarItem.warningBackground');
  assert.equal(backgroundThemeColor('clean'), 'statusBarItem.errorBackground');
  assert.equal(foregroundThemeColor('statusBarItem.warningBackground'), 'statusBarItem.warningForeground');
  assert.equal(foregroundThemeColor('statusBarItem.errorBackground'), 'statusBarItem.errorForeground');
});

test('background theme color validation accepts only VS Code supported status item backgrounds', () => {
  assert.equal(isSupportedBackgroundThemeColor('statusBarItem.warningBackground'), true);
  assert.equal(isSupportedBackgroundThemeColor('statusBarItem.errorBackground'), true);
  assert.equal(isSupportedBackgroundThemeColor('statusBar.background'), false);
  assert.equal(isSupportedBackgroundThemeColor('#7a1f1f'), false);
});

test('theme color reference detection distinguishes VS Code tokens from CSS hex colors', () => {
  assert.equal(isThemeColorReference('statusBarItem.warningForeground'), true);
  assert.equal(isThemeColorReference('#ffffff'), false);
});
