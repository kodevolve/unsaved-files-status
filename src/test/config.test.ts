import assert from 'node:assert/strict';
import test from 'node:test';

import {
  backgroundThemeColor,
  countState,
  foregroundThemeColor,
  formatTemplate,
  isNormalSavedFileLike,
  isSupportedBackgroundThemeColor,
  isThemeColorReference,
  isUntitledLike,
  statusText
} from '../config.js';

test('countState maps zero to clean and positive counts to unsaved', () => {
  assert.equal(countState(0), 'clean');
  assert.equal(countState(1), 'unsaved');
  assert.equal(countState(9), 'unsaved');
});

test('isNormalSavedFileLike rejects untitled and backup-backed documents', () => {
  assert.equal(isNormalSavedFileLike({
    fileName: 'E:\\code\\project\\settings.json',
    isUntitled: false,
    uriPath: '/E:/code/project/settings.json',
    uriScheme: 'file',
    uriString: 'file:///E%3A/code/project/settings.json'
  }), true);
  assert.equal(isNormalSavedFileLike({
    fileName: 'Untitled-1',
    isUntitled: false,
    uriPath: '/Untitled-1',
    uriScheme: 'file',
    uriString: 'file:///Untitled-1'
  }), false);
  assert.equal(isNormalSavedFileLike({
    fileName: 'C:\\Users\\davis\\AppData\\Roaming\\Code\\Backups\\abc\\file',
    isUntitled: false,
    uriPath: '/C:/Users/davis/AppData/Roaming/Code/Backups/abc/file',
    uriScheme: 'file',
    uriString: 'file:///C%3A/Users/davis/AppData/Roaming/Code/Backups/abc/file'
  }), false);
  assert.equal(isNormalSavedFileLike({
    fileName: 'Untitled-1',
    isUntitled: false,
    uriPath: 'Untitled-1',
    uriScheme: 'untitled',
    uriString: 'untitled:Untitled-1'
  }), false);
  assert.equal(isNormalSavedFileLike({
    fileName: 'C:\\Users\\davis\\AppData\\Roaming\\Code - Insiders\\User\\settings.json',
    isUntitled: false,
    uriPath: '/C:/Users/davis/AppData/Roaming/Code - Insiders/User/settings.json',
    uriScheme: 'vscode-userdata',
    uriString: 'vscode-userdata:/C%3A/Users/davis/AppData/Roaming/Code%20-%20Insiders/User/settings.json'
  }), true);
});

test('formatTemplate replaces every count placeholder', () => {
  assert.equal(formatTemplate('{count} of {count}', 3), '3 of 3');
});

test('statusText includes an icon only when configured', () => {
  assert.equal(statusText({ icon: '$(warning)', label: 'UNSAVED: {count}' }, 2), '$(warning) UNSAVED: 2');
  assert.equal(statusText({ icon: '  ', label: 'UNSAVED: {count}' }, 2), 'UNSAVED: 2');
});

test('theme channels stay fixed so user colors cannot fight over one token', () => {
  assert.equal(backgroundThemeColor('unsaved'), 'statusBarItem.errorBackground');
  assert.equal(backgroundThemeColor('clean'), 'statusBarItem.warningBackground');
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

test('isUntitledLike treats untitled URI scheme as untitled even if isUntitled is false', () => {
  assert.equal(isUntitledLike({
    fileName: 'Untitled-1',
    isUntitled: false,
    uriPath: 'Untitled-1',
    uriScheme: 'untitled',
    uriString: 'untitled:Untitled-1'
  }), true);
  assert.equal(isUntitledLike({
    fileName: 'Untitled-1',
    isUntitled: true,
    uriPath: '/Untitled-1',
    uriScheme: 'file',
    uriString: 'file:///Untitled-1'
  }), true);
  assert.equal(isUntitledLike({
    fileName: 'C:\\Users\\davis\\AppData\\Roaming\\Code\\Backups\\abc\\Untitled-3',
    isUntitled: false,
    uriPath: '/C:/Users/davis/AppData/Roaming/Code/Backups/abc/Untitled-3',
    uriScheme: 'file',
    uriString: 'file:///C%3A/Users/davis/AppData/Roaming/Code/Backups/abc/Untitled-3'
  }), true);
  assert.equal(isUntitledLike({
    fileName: 'notes.txt',
    isUntitled: false,
    uriPath: '/notes.txt',
    uriScheme: 'file',
    uriString: 'file:///notes.txt'
  }), false);
});
