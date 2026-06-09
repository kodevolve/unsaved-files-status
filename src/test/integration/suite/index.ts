import * as assert from 'node:assert/strict';

import * as vscode from 'vscode';

interface TestSnapshot {
  namedCount: number;
  untitledCount: number;
  totalCount: number;
  statusBarText: string | undefined;
  statusBarVisible: boolean;
  explorerTitle: string | undefined;
  explorerDescription: string | undefined;
  explorerBadge: number | undefined;
  treeExpanded: boolean;
  tree: TestTreeNode[];
}

interface TestTreeNode {
  kind: 'group' | 'folder' | 'document' | 'empty';
  label: string;
  description: string | undefined;
  resourceUri: string | undefined;
  iconId: string | undefined;
  children: TestTreeNode[];
}

const EXTENSION_ID = 'kodevolve.unsaved-files-status';
const GET_SNAPSHOT_COMMAND = 'kodevolve.unsavedFilesStatus.test.getSnapshot';
const CONFIG_SECTION = 'kodevolve.unsavedFilesStatus';

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension(EXTENSION_ID);
  assert.ok(extension, `Extension ${EXTENSION_ID} was not found.`);
  await extension.activate();

  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  await config.update('files.includeUntitled', true, vscode.ConfigurationTarget.Global);
  await config.update('statusBar.behavior.updateDelayMs', 0, vscode.ConfigurationTarget.Global);
  await config.update('explorer.title', 'Integration Unsaved Files', vscode.ConfigurationTarget.Global);
  await config.update('explorer.showBadge', true, vscode.ConfigurationTarget.Global);
  await config.update('explorer.treeViewDescription', '{count} open', vscode.ConfigurationTarget.Global);
  await waitFor(async () => (await getSnapshot()).explorerTitle === 'Integration Unsaved Files');

  await testEmptyUntitledLifecycle();
  await testUntitledSettingOverride();
  await testNamedFileLifecycle();
  await testFilePathFormat();
  await testDirtyUserSettings();
  await testExplorerCommands();
  await testDirtyFileNavigation();
  await testMasterEnabledSetting();
  await testSharedColorLifecycle();
}

async function testDirtyFileNavigation(): Promise<void> {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  await config.update('navigation.order', 'alphabetical', vscode.ConfigurationTarget.Global);
  await config.update('navigation.wrap', true, vscode.ConfigurationTarget.Global);
  await config.update('files.includeUntitled', true, vscode.ConfigurationTarget.Global);

  const firstUntitled = await vscode.workspace.openTextDocument();
  await vscode.window.showTextDocument(firstUntitled, { preview: false });
  const secondUntitled = await vscode.workspace.openTextDocument();
  await vscode.window.showTextDocument(secondUntitled, { preview: false });
  await waitFor(async () => (await getSnapshot()).untitledCount === 2);

  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.navigatePrevious');
  assert.equal(vscode.window.activeTextEditor?.document, firstUntitled);
  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.navigateNext');
  assert.equal(vscode.window.activeTextEditor?.document, secondUntitled);
  await closeActiveEditor();
  await closeActiveEditor();

  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(workspaceFolder, 'Expected a workspace folder.');
  const firstUri = vscode.Uri.joinPath(workspaceFolder.uri, 'navigation-a.txt');
  const secondUri = vscode.Uri.joinPath(workspaceFolder.uri, 'navigation-b.txt');
  await vscode.workspace.fs.writeFile(firstUri, new Uint8Array());
  await vscode.workspace.fs.writeFile(secondUri, new Uint8Array());

  const firstNamed = await vscode.workspace.openTextDocument(firstUri);
  await vscode.window.showTextDocument(firstNamed, { preview: false });
  const firstEdit = new vscode.WorkspaceEdit();
  firstEdit.insert(firstUri, new vscode.Position(0, 0), 'dirty a');
  assert.equal(await vscode.workspace.applyEdit(firstEdit), true);

  const secondNamed = await vscode.workspace.openTextDocument(secondUri);
  await vscode.window.showTextDocument(secondNamed, { preview: false });
  const secondEdit = new vscode.WorkspaceEdit();
  secondEdit.insert(secondUri, new vscode.Position(0, 0), 'dirty b');
  assert.equal(await vscode.workspace.applyEdit(secondEdit), true);
  await waitFor(async () => (await getSnapshot()).namedCount === 2);

  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.navigatePrevious');
  assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), firstUri.toString());
  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.navigateNext');
  assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), secondUri.toString());

  await closeActiveEditor();
  await closeActiveEditor();
  await vscode.workspace.fs.delete(firstUri);
  await vscode.workspace.fs.delete(secondUri);
}

async function testEmptyUntitledLifecycle(): Promise<void> {
  const document = await vscode.workspace.openTextDocument();
  await vscode.window.showTextDocument(document, { preview: false });

  await waitFor(async () => {
    const snapshot = await getSnapshot();
    return snapshot.untitledCount === 1
      && snapshot.totalCount === 1
      && snapshot.explorerTitle === 'Integration Unsaved Files'
      && snapshot.explorerDescription === '1 open'
      && snapshot.explorerBadge === 1;
  }, async () => getSnapshot());

  await closeActiveEditor();
  await waitFor(async () => {
    const snapshot = await getSnapshot();
    return snapshot.totalCount === 0
      && snapshot.tree.length === 1
      && snapshot.tree[0]?.kind === 'empty'
      && snapshot.tree[0]?.label === 'No unsaved files';
  }, async () => getSnapshot());
}

async function testNamedFileLifecycle(): Promise<void> {
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(workspaceFolder, 'Expected a workspace folder.');

  const uri = vscode.Uri.joinPath(workspaceFolder.uri, 'named.txt');
  const document = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(document, { preview: false });

  const edit = new vscode.WorkspaceEdit();
  edit.insert(uri, new vscode.Position(0, 0), 'dirty ');
  assert.equal(await vscode.workspace.applyEdit(edit), true);

  await waitFor(async () => {
    const snapshot = await getSnapshot();
    const fileNode = flattenTree(snapshot.tree).find((node) => node.kind === 'document' && node.label.endsWith('named.txt'));
    return snapshot.namedCount === 1
      && snapshot.totalCount === 1
      && fileNode?.iconId === vscode.ThemeIcon.File.id
      && fileNode.resourceUri === uri.toString();
  }, async () => getSnapshot());

  assert.equal(await document.save(), true);
  await waitFor(async () => (await getSnapshot()).totalCount === 0, async () => getSnapshot());
  await closeActiveEditor();
}

async function testUntitledSettingOverride(): Promise<void> {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  await config.update('files.includeUntitled', false, vscode.ConfigurationTarget.Global);
  await config.update('files.includeUntitled', true, vscode.ConfigurationTarget.Workspace);

  const document = await vscode.workspace.openTextDocument();
  await vscode.window.showTextDocument(document, { preview: false });
  await waitFor(async () => (await getSnapshot()).untitledCount === 1, async () => getSnapshot());

  await closeActiveEditor();
  await waitFor(async () => (await getSnapshot()).untitledCount === 0, async () => getSnapshot());
  await config.update('files.includeUntitled', undefined, vscode.ConfigurationTarget.Workspace);
  await config.update('files.includeUntitled', true, vscode.ConfigurationTarget.Global);
}

async function testFilePathFormat(): Promise<void> {
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(workspaceFolder, 'Expected a workspace folder.');

  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const uri = vscode.Uri.joinPath(workspaceFolder.uri, 'named.txt');
  const document = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(document, { preview: false });

  const edit = new vscode.WorkspaceEdit();
  edit.insert(uri, new vscode.Position(0, 0), 'dirty ');
  assert.equal(await vscode.workspace.applyEdit(edit), true);

  await config.update('files.pathFormat', 'relative', vscode.ConfigurationTarget.Global);
  await waitFor(async () => findDocumentNode(await getSnapshot(), 'named.txt')?.description === 'named.txt');

  await config.update('files.pathFormat', 'absolute', vscode.ConfigurationTarget.Global);
  await waitFor(async () => findDocumentNode(await getSnapshot(), 'named.txt')?.description === uri.fsPath);

  await config.update('files.pathFormat', 'hidden', vscode.ConfigurationTarget.Global);
  await waitFor(async () => findDocumentNode(await getSnapshot(), 'named.txt')?.description === undefined);

  assert.equal(await document.save(), true);
  await closeActiveEditor();
  await config.update('files.pathFormat', 'relative', vscode.ConfigurationTarget.Global);
}

async function testDirtyUserSettings(): Promise<void> {
  await vscode.commands.executeCommand('workbench.action.openSettingsJson');
  const document = vscode.window.activeTextEditor?.document;
  assert.ok(document, 'Expected the User Settings editor.');
  assert.equal(document.uri.scheme, 'vscode-userdata');

  const edit = new vscode.WorkspaceEdit();
  edit.insert(document.uri, new vscode.Position(0, 0), ' ');
  assert.equal(await vscode.workspace.applyEdit(edit), true);
  await waitFor(async () => (await getSnapshot()).namedCount === 1, async () => getSnapshot());

  await vscode.commands.executeCommand('undo');
  await waitFor(async () => (await getSnapshot()).namedCount === 0, async () => getSnapshot());
  await closeActiveEditor();
}

async function testExplorerCommands(): Promise<void> {
  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.useFlatExplorerLayout');
  assert.equal(vscode.workspace.getConfiguration(CONFIG_SECTION).get('explorer.layout'), 'flat');

  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.useNestedExplorerLayout');
  assert.equal(vscode.workspace.getConfiguration(CONFIG_SECTION).get('explorer.layout'), 'nested');

  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.collapseAll');
  assert.equal((await getSnapshot()).treeExpanded, false);

  await vscode.commands.executeCommand('kodevolve.unsavedFilesStatus.expandAll');
  assert.equal((await getSnapshot()).treeExpanded, true);
}

async function testMasterEnabledSetting(): Promise<void> {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  await config.update('statusBar.enabled', true, vscode.ConfigurationTarget.Global);
  await config.update('enabled', false, vscode.ConfigurationTarget.Global);

  await waitFor(async () => !(await getSnapshot()).statusBarVisible, async () => getSnapshot());
  await config.update('enabled', true, vscode.ConfigurationTarget.Global);
  await waitFor(async () => (await getSnapshot()).statusBarVisible, async () => getSnapshot());
}

async function testSharedColorLifecycle(): Promise<void> {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const workbenchConfig = vscode.workspace.getConfiguration('workbench');
  const existingColors = workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue ?? {};
  const existingErrorBackground = existingColors['statusBarItem.errorBackground'];
  const existingWarningBackground = existingColors['statusBarItem.warningBackground'];

  await config.update('statusBar.colors.dirty.default.background', '#123456', vscode.ConfigurationTarget.Global);
  await config.update('statusBar.colors.clean.default.background', '#654321', vscode.ConfigurationTarget.Global);
  await config.update('statusBar.colors.mode', 'customBackground', vscode.ConfigurationTarget.Global);

  await waitFor(() => Promise.resolve(
    workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue?.[
      'statusBarItem.errorBackground'
    ] === '#123456'
    && workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue?.[
      'statusBarItem.warningBackground'
    ] === '#654321'
  ));

  await config.update('statusBar.colors.mode', 'foregroundOnly', vscode.ConfigurationTarget.Global);

  await waitFor(() => {
    const colors = workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue ?? {};
    return Promise.resolve(
      colors['statusBarItem.errorBackground'] === existingErrorBackground
      && colors['statusBarItem.warningBackground'] === existingWarningBackground
    );
  });

  await config.update('statusBar.colors.mode', 'themeBackground', vscode.ConfigurationTarget.Global);
  await waitFor(() => {
    const colors = workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue ?? {};
    return Promise.resolve(
      colors['statusBarItem.errorBackground'] === existingErrorBackground
      && colors['statusBarItem.warningBackground'] === existingWarningBackground
    );
  });

  await config.update('statusBar.colors.mode', 'activeCustomBackground', vscode.ConfigurationTarget.Global);
  await waitFor(() => {
    const colors = workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue ?? {};
    return Promise.resolve(
      colors['statusBarItem.errorBackground'] === existingErrorBackground
      && colors['statusBarItem.warningBackground'] === '#654321'
    );
  });

  const document = await vscode.workspace.openTextDocument();
  await vscode.window.showTextDocument(document, { preview: false });
  await waitFor(() => {
    const colors = workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue ?? {};
    return Promise.resolve(
      colors['statusBarItem.errorBackground'] === '#123456'
      && colors['statusBarItem.warningBackground'] === existingWarningBackground
    );
  });

  await closeActiveEditor();
  await config.update('statusBar.colors.mode', 'foregroundOnly', vscode.ConfigurationTarget.Global);
  await waitFor(() => {
    const colors = workbenchConfig.inspect<Record<string, unknown>>('colorCustomizations')?.workspaceValue ?? {};
    return Promise.resolve(
      colors['statusBarItem.errorBackground'] === existingErrorBackground
      && colors['statusBarItem.warningBackground'] === existingWarningBackground
    );
  });

  await config.update('statusBar.colors.dirty.default.background', undefined, vscode.ConfigurationTarget.Global);
  await config.update('statusBar.colors.clean.default.background', undefined, vscode.ConfigurationTarget.Global);
}

async function getSnapshot(): Promise<TestSnapshot> {
  const snapshot = await vscode.commands.executeCommand<TestSnapshot>(GET_SNAPSHOT_COMMAND);
  assert.ok(snapshot, 'Expected a test snapshot.');
  return snapshot;
}

async function closeActiveEditor(): Promise<void> {
  await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
}

async function waitFor(
  predicate: () => Promise<boolean>,
  details?: () => Promise<unknown>,
  timeout = 3000
): Promise<void> {
  const started = Date.now();

  while (!(await predicate())) {
    if (Date.now() - started > timeout) {
      const extra = details ? ` Last value: ${JSON.stringify(await details())}` : '';
      assert.fail(`Timed out after ${timeout} ms.${extra}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

function flattenTree(nodes: TestTreeNode[]): TestTreeNode[] {
  return nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
}

function findDocumentNode(snapshot: TestSnapshot, name: string): TestTreeNode | undefined {
  return flattenTree(snapshot.tree).find((node) => node.kind === 'document' && node.label === name);
}
