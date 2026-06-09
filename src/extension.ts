import * as vscode from 'vscode';

import {
  backgroundThemeColor,
  countState,
  formatTemplate,
  foregroundThemeColor,
  isSupportedBackgroundThemeColor,
  isThemeColorReference,
  isNormalSavedFileLike,
  isUntitledLike,
  statusText,
  type CountState,
  type StyleConfig
} from './config.js';
import {
  navigationTargetIndex,
  orderNavigationItems,
  type NavigationItem,
  type NavigationOrder
} from './navigation.js';
import {
  managedColorStates,
  usesSharedColorCustomizations,
  type StatusBarColorMode
} from './colorMode.js';

type Alignment = 'left' | 'right';
type ColorMode = StatusBarColorMode;
type DocumentBucket = 'named' | 'untitled';
type ExplorerViewLayout = 'nested' | 'flat';
type FilePathFormat = 'relative' | 'absolute' | 'hidden';
type ListSortOrder = 'type' | 'name' | 'openOrder';
type LogLevelSetting = 'error' | 'warning' | 'info' | 'verbose';
type ThemeOverrideKind = 'light' | 'dark' | 'highContrast' | 'highContrastLight';
type UnsavedFilesTreeNode =
  | UnsavedFilesGroupTreeNode
  | UnsavedFilesFolderTreeNode
  | UnsavedFilesDocumentTreeNode
  | UnsavedFilesEmptyTreeNode;

interface UnsavedFilesGroupTreeNode {
  kind: 'group';
  bucket: DocumentBucket;
  children: UnsavedFilesTreeNode[];
}

interface UnsavedFilesFolderTreeNode {
  kind: 'folder';
  label: string;
  resourceUri?: vscode.Uri;
  children: UnsavedFilesTreeNode[];
}

interface UnsavedFilesDocumentTreeNode {
  kind: 'document';
  document: vscode.TextDocument;
}

interface UnsavedFilesEmptyTreeNode {
  kind: 'empty';
}

interface ResolvedSetting<T> {
  value: T;
  rank: number;
}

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
  kind: UnsavedFilesTreeNode['kind'];
  label: string;
  description: string | undefined;
  resourceUri: string | undefined;
  iconId: string | undefined;
  children: TestTreeNode[];
}

interface ExtensionConfig {
  extensionEnabled: boolean;
  enabled: boolean;
  includeUntitled: boolean;
  showZeroCount: boolean;
  explorerTitle: string;
  explorerShowBadge: boolean;
  explorerTreeViewDescription: string;
  explorerViewLayout: ExplorerViewLayout;
  expandFoldersByDefault: boolean;
  listSortOrder: ListSortOrder;
  filePathFormat: FilePathFormat;
  navigationOrder: NavigationOrder;
  navigationWrap: boolean;
  logLevel: LogLevelSetting;
  colorMode: ColorMode;
  unsaved: StyleConfig;
  clean: StyleConfig;
  alignment: Alignment;
  priority: number;
  updateDelay: number;
}

const CONFIG_SECTION = 'kodevolve.unsavedFilesStatus';
const VIEW_ID = 'kodevolve.unsavedFilesStatus.view';
const SHOW_UNSAVED_COMMAND = 'kodevolve.unsavedFilesStatus.show';
const REFRESH_COMMAND = 'kodevolve.unsavedFilesStatus.refresh';
const COLLAPSE_ALL_COMMAND = 'kodevolve.unsavedFilesStatus.collapseAll';
const EXPAND_ALL_COMMAND = 'kodevolve.unsavedFilesStatus.expandAll';
const TOGGLE_EXPLORER_VIEW_COMMAND = 'kodevolve.unsavedFilesStatus.toggleExplorerView';
const SET_EXPLORER_LAYOUT_COMMAND = 'kodevolve.unsavedFilesStatus.setExplorerLayout';
const USE_FLAT_EXPLORER_LAYOUT_COMMAND = 'kodevolve.unsavedFilesStatus.useFlatExplorerLayout';
const USE_NESTED_EXPLORER_LAYOUT_COMMAND = 'kodevolve.unsavedFilesStatus.useNestedExplorerLayout';
const SET_EXPLORER_TITLE_COMMAND = 'kodevolve.unsavedFilesStatus.setExplorerTitle';
const SET_EXPLORER_TREE_VIEW_DESCRIPTION_COMMAND = 'kodevolve.unsavedFilesStatus.setExplorerTreeViewDescription';
const TOGGLE_EXPLORER_COUNT_BADGE_COMMAND = 'kodevolve.unsavedFilesStatus.toggleExplorerCountBadge';
const SET_FILES_SORT_ORDER_COMMAND = 'kodevolve.unsavedFilesStatus.setFilesSortOrder';
const SET_FILES_PATH_FORMAT_COMMAND = 'kodevolve.unsavedFilesStatus.setFilesPathFormat';
const TOGGLE_EXPLORER_EXPAND_FOLDERS_COMMAND = 'kodevolve.unsavedFilesStatus.toggleExplorerExpandFoldersByDefault';
const TOGGLE_FILES_INCLUDE_UNTITLED_COMMAND = 'kodevolve.unsavedFilesStatus.toggleFilesIncludeUntitled';
const TOGGLE_EXTENSION_COMMAND = 'kodevolve.unsavedFilesStatus.toggleEnabled';
const TOGGLE_ENABLED_COMMAND = 'kodevolve.unsavedFilesStatus.toggleStatusBar';
const TOGGLE_STATUS_BAR_SHOW_ZERO_COUNT_COMMAND = 'kodevolve.unsavedFilesStatus.toggleStatusBarShowZeroCount';
const SET_STATUS_BAR_LAYOUT_ALIGNMENT_COMMAND = 'kodevolve.unsavedFilesStatus.setStatusBarLayoutAlignment';
const SET_COLOR_MODE_COMMAND = 'kodevolve.unsavedFilesStatus.setStatusBarColorMode';
const CLEAR_SHARED_COLOR_OVERRIDES_COMMAND = 'kodevolve.unsavedFilesStatus.clearSharedColorOverrides';
const SET_STATUS_BAR_BEHAVIOR_UPDATE_DELAY_MS_COMMAND = 'kodevolve.unsavedFilesStatus.setStatusBarBehaviorUpdateDelayMs';
const SET_STATUS_BAR_LAYOUT_PRIORITY_COMMAND = 'kodevolve.unsavedFilesStatus.setStatusBarLayoutPriority';
const OPEN_SETTINGS_COMMAND = 'kodevolve.unsavedFilesStatus.openSettings';
const SHOW_LOGS_COMMAND = 'kodevolve.unsavedFilesStatus.showLogs';
const NEXT_DIRTY_FILE_COMMAND = 'kodevolve.unsavedFilesStatus.navigateNext';
const PREVIOUS_DIRTY_FILE_COMMAND = 'kodevolve.unsavedFilesStatus.navigatePrevious';
const SET_NAVIGATION_ORDER_COMMAND = 'kodevolve.unsavedFilesStatus.setNavigationOrder';
const TOGGLE_NAVIGATION_WRAP_COMMAND = 'kodevolve.unsavedFilesStatus.toggleNavigationWrap';
const SET_LOGGING_LEVEL_COMMAND = 'kodevolve.unsavedFilesStatus.setLoggingLevel';
const TEST_GET_SNAPSHOT_COMMAND = 'kodevolve.unsavedFilesStatus.test.getSnapshot';
const MANAGED_COLOR_TOKENS = [
  'statusBarItem.warningBackground',
  'statusBarItem.warningForeground',
  'statusBarItem.errorBackground',
  'statusBarItem.errorForeground'
] as const;
const GLOBAL_COLOR_BACKUP_KEY = 'sharedColorBackup.global';
const WORKSPACE_COLOR_BACKUP_KEY = 'sharedColorBackup.workspace';

let controller: UnsavedFilesStatus | undefined;

export function activate(context: vscode.ExtensionContext): void {
  controller = new UnsavedFilesStatus(context);
  controller.activate();
}

export async function deactivate(): Promise<void> {
  await controller?.deactivate();
  controller?.dispose();
  controller = undefined;
}

class UnsavedFilesStatus implements vscode.Disposable {
  private readonly disposables: vscode.Disposable[] = [];
  private statusBarItem: vscode.StatusBarItem | undefined;
  private statusBarVisible = false;
  private config = this.readConfig();
  private lastRenderSignature = '';
  private trackedNamedDocuments = new Map<string, vscode.TextDocument>();
  private trackedUntitledDocuments = new Map<string, vscode.TextDocument>();
  private renderTimer: ReturnType<typeof setTimeout> | undefined;
  private colorCustomizationUpdate: Thenable<void> | undefined;
  private needsColorCustomizationUpdate = false;
  private recentDocumentSequence = 0;
  private readonly recentDocuments = new Map<string, number>();
  private readonly treeDataProvider: UnsavedFilesTreeDataProvider;
  private readonly log: vscode.LogOutputChannel;
  private treeView: vscode.TreeView<UnsavedFilesTreeNode> | undefined;

  public constructor(private readonly context: vscode.ExtensionContext) {
    this.log = vscode.window.createOutputChannel('Unsaved Files Status (kodevolve)', { log: true });
    this.treeDataProvider = new UnsavedFilesTreeDataProvider(
      () => this.treeNodes(),
      (document) => this.documentName(document),
      (document) => this.documentDescription(document),
      () => this.config.expandFoldersByDefault
    );
  }

  public activate(): void {
    this.logInfo('Activating extension.');
    this.logColorModeWarning();
    this.recreateStatusBarItem();
    this.refreshColorCustomizationsAndUpdate(true);

    this.disposables.push(
      this.treeDataProvider,
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration(CONFIG_SECTION)) {
          this.logInfo('Configuration changed.');
          const previousAlignment = this.config.alignment;
          const previousPriority = this.config.priority;

          this.config = this.readConfig();
          this.logColorModeWarning();
          this.treeDataProvider.resetExpansionOverride();
          this.rebuildTrackedUnsavedDocuments();

          if (previousAlignment !== this.config.alignment || previousPriority !== this.config.priority) {
            this.recreateStatusBarItem();
          }

          this.refreshColorCustomizationsAndUpdate(true);
        }
      }),
      vscode.workspace.onDidOpenTextDocument((document) => this.reconcileDocumentAndUpdate(document)),
      vscode.workspace.onDidChangeTextDocument((event) => this.reconcileDocumentAndUpdate(event.document)),
      vscode.workspace.onDidSaveTextDocument((document) => this.reconcileDocumentAndUpdate(document)),
      vscode.workspace.onDidCloseTextDocument((document) => {
        const key = this.documentKey(document);
        this.recentDocuments.delete(key);

        if (this.removeTrackedDocument(key, document) !== undefined) {
          this.update();
        }
      }),
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        if (editor) {
          this.markDocumentRecent(editor.document);
          this.reconcileDocumentAndUpdate(editor.document);
        }
      }),
      vscode.window.onDidChangeActiveColorTheme(() => {
        this.logInfo(`Active color theme changed: ${this.colorThemeKindLabel()}.`);
        this.config = this.readConfig();
        this.rebuildTrackedUnsavedDocuments();
        this.refreshColorCustomizationsAndUpdate(true);
      }),
      vscode.commands.registerCommand(SHOW_UNSAVED_COMMAND, () => this.showUnsavedFiles()),
      vscode.commands.registerCommand(REFRESH_COMMAND, () => {
        this.logInfo('Manual refresh requested.');
        this.treeDataProvider.resetExpansionOverride();
        this.rebuildTrackedUnsavedDocuments();
        this.logState('Manual refresh scan');
        this.update(true);
      }),
      vscode.commands.registerCommand(COLLAPSE_ALL_COMMAND, () => this.treeDataProvider.setAllExpanded(false)),
      vscode.commands.registerCommand(EXPAND_ALL_COMMAND, () => this.treeDataProvider.setAllExpanded(true)),
      vscode.commands.registerCommand(TOGGLE_EXPLORER_VIEW_COMMAND, () => (
        this.toggleSetting('explorer.enabled', false)
      )),
      vscode.commands.registerCommand(SET_EXPLORER_LAYOUT_COMMAND, () => this.setExplorerLayout()),
      vscode.commands.registerCommand(USE_FLAT_EXPLORER_LAYOUT_COMMAND, () => (
        this.updateSetting('explorer.layout', 'flat')
      )),
      vscode.commands.registerCommand(USE_NESTED_EXPLORER_LAYOUT_COMMAND, () => (
        this.updateSetting('explorer.layout', 'nested')
      )),
      vscode.commands.registerCommand(SET_EXPLORER_TITLE_COMMAND, () => this.setExplorerTitle()),
      vscode.commands.registerCommand(SET_EXPLORER_TREE_VIEW_DESCRIPTION_COMMAND, () => this.setExplorerDescription()),
      vscode.commands.registerCommand(TOGGLE_EXPLORER_COUNT_BADGE_COMMAND, () => (
        this.toggleSetting('explorer.showBadge', true)
      )),
      vscode.commands.registerCommand(SET_FILES_SORT_ORDER_COMMAND, () => this.setListSortOrder()),
      vscode.commands.registerCommand(SET_FILES_PATH_FORMAT_COMMAND, () => this.setFilePathFormat()),
      vscode.commands.registerCommand(TOGGLE_EXPLORER_EXPAND_FOLDERS_COMMAND, () => (
        this.toggleSetting('explorer.expandFoldersByDefault', true)
      )),
      vscode.commands.registerCommand(TOGGLE_FILES_INCLUDE_UNTITLED_COMMAND, () => (
        this.toggleSetting('files.includeUntitled', true)
      )),
      vscode.commands.registerCommand(TOGGLE_EXTENSION_COMMAND, () => this.toggleSetting('enabled', true)),
      vscode.commands.registerCommand(TOGGLE_ENABLED_COMMAND, () => this.toggleSetting('statusBar.enabled', true)),
      vscode.commands.registerCommand(TOGGLE_STATUS_BAR_SHOW_ZERO_COUNT_COMMAND, () => (
        this.toggleSetting('statusBar.behavior.showZeroCount', true)
      )),
      vscode.commands.registerCommand(SET_STATUS_BAR_LAYOUT_ALIGNMENT_COMMAND, () => this.setAlignment()),
      vscode.commands.registerCommand(SET_COLOR_MODE_COMMAND, () => this.setColorMode()),
      vscode.commands.registerCommand(CLEAR_SHARED_COLOR_OVERRIDES_COMMAND, () => this.clearSharedColorOverrides()),
      vscode.commands.registerCommand(SET_STATUS_BAR_BEHAVIOR_UPDATE_DELAY_MS_COMMAND, () => this.setNumberSetting(
        'statusBar.behavior.updateDelayMs',
        'Enter milliseconds to wait before applying status bar changes',
        0
      )),
      vscode.commands.registerCommand(SET_STATUS_BAR_LAYOUT_PRIORITY_COMMAND, () => this.setNumberSetting(
        'statusBar.layout.priority',
        'Enter status bar priority',
        undefined
      )),
      vscode.commands.registerCommand(OPEN_SETTINGS_COMMAND, () => {
        void vscode.commands.executeCommand('workbench.action.openSettings', '@ext:kodevolve.unsaved-files-status');
      }),
      vscode.commands.registerCommand(SHOW_LOGS_COMMAND, () => this.log.show()),
      vscode.commands.registerCommand(NEXT_DIRTY_FILE_COMMAND, () => this.navigateDirtyFile(1)),
      vscode.commands.registerCommand(PREVIOUS_DIRTY_FILE_COMMAND, () => this.navigateDirtyFile(-1)),
      vscode.commands.registerCommand(SET_NAVIGATION_ORDER_COMMAND, () => this.setNavigationOrder()),
      vscode.commands.registerCommand(TOGGLE_NAVIGATION_WRAP_COMMAND, () => this.toggleSetting('navigation.wrap', true)),
      vscode.commands.registerCommand(SET_LOGGING_LEVEL_COMMAND, () => this.setLoggingLevel()),
    );

    if (this.context.extensionMode !== vscode.ExtensionMode.Production) {
      this.disposables.push(
        vscode.commands.registerCommand(TEST_GET_SNAPSHOT_COMMAND, () => this.testSnapshot())
      );
    }

    this.treeView = vscode.window.createTreeView(VIEW_ID, { treeDataProvider: this.treeDataProvider });
    this.disposables.push(this.treeView);
    this.treeDataProvider.resetExpansionOverride();
    this.rebuildTrackedUnsavedDocuments();
    if (vscode.window.activeTextEditor) {
      this.markDocumentRecent(vscode.window.activeTextEditor.document);
    }
    this.logState('Initial document scan');
    this.update(true);
  }

  public dispose(): void {
    this.logInfo('Disposing extension resources.');
    this.clearRenderTimer();
    this.statusBarItem?.dispose();

    while (this.disposables.length > 0) {
      this.disposables.pop()?.dispose();
    }

    this.log.dispose();
  }

  public async deactivate(): Promise<void> {
    this.logInfo('Deactivating extension.');
    this.clearRenderTimer();
    const config = vscode.workspace.getConfiguration('workbench');
    await this.restoreManagedColorCustomizations(config, vscode.ConfigurationTarget.Global);
    await this.restoreManagedColorCustomizations(config, vscode.ConfigurationTarget.Workspace);
  }

  private recreateStatusBarItem(): void {
    this.statusBarItem?.dispose();
    this.lastRenderSignature = '';

    const alignment = this.config.alignment === 'right'
      ? vscode.StatusBarAlignment.Right
      : vscode.StatusBarAlignment.Left;

    this.statusBarItem = vscode.window.createStatusBarItem(alignment, this.config.priority);
    this.statusBarItem.command = SHOW_UNSAVED_COMMAND;
    this.context.subscriptions.push(this.statusBarItem);
  }

  private update(immediate = false): void {
    this.clearRenderTimer();
    this.treeDataProvider.refresh();
    void vscode.commands.executeCommand(
      'setContext',
      'kodevolve.unsavedFilesStatus.hasDirtyFiles',
      this.config.extensionEnabled && this.getUnsavedDocuments().length > 0
    );

    if (this.usesSharedColorCustomizations()) {
      void this.ensureWorkbenchColorCustomizations()
        .then(() => this.scheduleRender(immediate))
        .catch((error: unknown) => this.logError('Failed to update shared status bar color customizations.', error));
      return;
    }

    this.scheduleRender(immediate);
  }

  private scheduleRender(immediate: boolean): void {
    if (immediate || this.config.updateDelay === 0) {
      this.render();
      return;
    }

    this.renderTimer = setTimeout(() => this.render(), this.config.updateDelay);
  }

  private refreshColorCustomizationsAndUpdate(immediate: boolean): void {
    void this.ensureWorkbenchColorCustomizations()
      .then(() => this.update(immediate))
      .catch((error: unknown) => this.logError('Failed to refresh shared status bar color customizations.', error));
  }

  private render(): void {
    if (!this.statusBarItem) {
      return;
    }

    const unsavedFiles = this.getUnsavedDocuments();
    const count = unsavedFiles.length;
    this.updateTreeViewHeader(count);

    if (!this.config.extensionEnabled || !this.config.enabled || (!this.config.showZeroCount && count === 0)) {
      const renderSignature = `hidden:${count}`;

      if (renderSignature === this.lastRenderSignature) {
        return;
      }

      this.statusBarItem.hide();
      this.statusBarVisible = false;
      this.lastRenderSignature = renderSignature;
      this.logInfo(`Status bar hidden. count=${count}, extensionEnabled=${this.config.extensionEnabled}, statusBarEnabled=${this.config.enabled}, showZeroCount=${this.config.showZeroCount}.`);
      return;
    }

    const state = countState(count);
    const style = this.config[state];
    const text = statusText(style, count);
    const renderSignature = JSON.stringify({
      count,
      style,
      text,
      documents: unsavedFiles.map((document) => this.documentLabel(document))
    });

    if (renderSignature === this.lastRenderSignature) {
      return;
    }

    this.lastRenderSignature = renderSignature;

    this.statusBarItem.text = text;
    this.statusBarItem.tooltip = this.buildTooltip(count, unsavedFiles, style);
    this.statusBarItem.color = this.toForegroundColor(state, style);
    this.statusBarItem.backgroundColor = this.toBackgroundColor(state, style);

    this.statusBarItem.show();
    this.statusBarVisible = true;
    this.logInfo(`Status bar rendered. state=${state}, count=${count}, text="${text}", colorMode=${this.config.colorMode}.`);
  }

  private updateTreeViewHeader(count: number): void {
    if (!this.treeView) {
      return;
    }

    const title = this.config.explorerTitle.trim();
    const description = formatTemplate(this.config.explorerTreeViewDescription, count).trim();

    this.treeView.title = title.length > 0 ? title : 'Unsaved Files Status';
    this.treeView.description = description.length > 0 ? description : undefined;
    this.treeView.badge = this.config.explorerShowBadge
      ? { value: count, tooltip: `${count} open unsaved file(s)` }
      : undefined;
  }

  private testSnapshot(): TestSnapshot {
    return {
      namedCount: this.trackedNamedDocuments.size,
      untitledCount: this.config.includeUntitled ? this.trackedUntitledDocuments.size : 0,
      totalCount: this.getUnsavedDocuments().length,
      statusBarText: this.statusBarItem?.text,
      statusBarVisible: this.statusBarVisible,
      explorerTitle: this.treeView?.title,
      explorerDescription: this.treeView?.description,
      explorerBadge: this.treeView?.badge?.value,
      treeExpanded: this.treeDataProvider.isExpanded(),
      tree: this.treeDataProvider.testSnapshot()
    };
  }

  private getUnsavedDocuments(): vscode.TextDocument[] {
    return [
      ...this.trackedNamedDocuments.values(),
      ...(this.config.includeUntitled ? this.trackedUntitledDocuments.values() : [])
    ];
  }

  private rebuildTrackedUnsavedDocuments(): void {
    this.trackedNamedDocuments.clear();
    this.trackedUntitledDocuments.clear();

    for (const document of vscode.workspace.textDocuments) {
      this.reconcileDocument(document);
    }

    this.logState('Rebuilt tracked documents');
  }

  private reconcileDocumentAndUpdate(document: vscode.TextDocument): void {
    const changed = this.reconcileDocument(document);

    if (changed) {
      this.logState('Tracked document counts changed');
      this.update();
    }
  }

  private reconcileDocument(document: vscode.TextDocument): boolean {
    const key = this.documentKey(document);
    const previousBucket = this.removeTrackedDocument(key, document);

    const nextBucket = this.classifyDocument(document);

    if (nextBucket === 'named') {
      this.trackedNamedDocuments.set(key, document);
    } else if (nextBucket === 'untitled') {
      this.trackedUntitledDocuments.set(key, document);
    }

    const changed = previousBucket !== nextBucket;

    if (changed) {
      this.logVerbose(`Document tracking changed. ${this.documentLogLabel(document)}: ${previousBucket ?? 'untracked'} -> ${nextBucket ?? 'untracked'}.`);
    }

    return changed;
  }

  private removeTrackedDocument(key: string, document: vscode.TextDocument): DocumentBucket | undefined {
    const previousBucket = this.documentBucket(key);

    this.trackedNamedDocuments.delete(key);
    this.trackedUntitledDocuments.delete(key);

    const namedDocumentKey = this.documentKeyForTrackedDocument(this.trackedNamedDocuments, document);
    const untitledDocumentKey = this.documentKeyForTrackedDocument(this.trackedUntitledDocuments, document);

    if (namedDocumentKey) {
      this.trackedNamedDocuments.delete(namedDocumentKey);
    }

    if (untitledDocumentKey) {
      this.trackedUntitledDocuments.delete(untitledDocumentKey);
    }

    return previousBucket
      ?? (namedDocumentKey ? 'named' : undefined)
      ?? (untitledDocumentKey ? 'untitled' : undefined);
  }

  private documentKeyForTrackedDocument(
    documents: Map<string, vscode.TextDocument>,
    document: vscode.TextDocument
  ): string | undefined {
    for (const [key, trackedDocument] of documents) {
      if (trackedDocument === document) {
        return key;
      }
    }

    return undefined;
  }

  private classifyDocument(document: vscode.TextDocument): DocumentBucket | undefined {
    if (document.uri.scheme === 'output' || document.uri.scheme === 'debug') {
      return undefined;
    }

    if (this.isUntitledDocument(document)) {
      return 'untitled';
    }

    if (document.isDirty && this.isNormalSavedFileDocument(document)) {
      return 'named';
    }

    return undefined;
  }

  private documentBucket(key: string): DocumentBucket | undefined {
    if (this.trackedNamedDocuments.has(key)) {
      return 'named';
    }

    if (this.trackedUntitledDocuments.has(key)) {
      return 'untitled';
    }

    return undefined;
  }

  private documentKey(document: vscode.TextDocument): string {
    return document.uri.toString();
  }

  private documentLogLabel(document: vscode.TextDocument): string {
    return `${this.documentLabel(document)} [scheme=${document.uri.scheme}, dirty=${document.isDirty}, untitled=${document.isUntitled}]`;
  }

  private logState(reason: string): void {
    this.logVerbose(
      `${reason}. named=${this.trackedNamedDocuments.size}, untitledTracked=${this.trackedUntitledDocuments.size}, untitledIncluded=${this.config.includeUntitled}, total=${this.getUnsavedDocuments().length}.`
    );
  }

  private shouldLog(level: LogLevelSetting): boolean {
    const rank: Record<LogLevelSetting, number> = {
      error: 0,
      warning: 1,
      info: 2,
      verbose: 3
    };

    return rank[level] <= rank[this.config.logLevel];
  }

  private logError(message: string, error?: unknown): void {
    if (this.shouldLog('error')) {
      this.log.error(message, error);
    }
  }

  private logWarning(message: string): void {
    if (this.shouldLog('warning')) {
      this.log.warn(message);
    }
  }

  private logInfo(message: string): void {
    if (this.shouldLog('info')) {
      this.log.info(message);
    }
  }

  private logVerbose(message: string): void {
    if (this.shouldLog('verbose')) {
      this.log.debug(message);
    }
  }

  private logColorModeWarning(): void {
    if (this.usesSharedColorCustomizations()) {
      this.logWarning(
        `${this.config.colorMode} uses shared VS Code warning/error status bar tokens; unrelated status bar items can inherit these colors.`
      );
    }
  }

  private colorThemeKindLabel(): string {
    switch (vscode.window.activeColorTheme.kind) {
      case vscode.ColorThemeKind.Light:
        return 'light';
      case vscode.ColorThemeKind.Dark:
        return 'dark';
      case vscode.ColorThemeKind.HighContrast:
        return 'highContrast';
      case vscode.ColorThemeKind.HighContrastLight:
        return 'highContrastLight';
      default:
        return 'unknown';
    }
  }

  private isUntitledDocument(document: vscode.TextDocument): boolean {
    return isUntitledLike({
      fileName: document.fileName,
      isUntitled: document.isUntitled,
      uriPath: document.uri.path,
      uriScheme: document.uri.scheme,
      uriString: document.uri.toString()
    });
  }

  private isNormalSavedFileDocument(document: vscode.TextDocument): boolean {
    return isNormalSavedFileLike({
      fileName: document.fileName,
      isUntitled: document.isUntitled,
      uriPath: document.uri.path,
      uriScheme: document.uri.scheme,
      uriString: document.uri.toString()
    });
  }

  private async showUnsavedFiles(): Promise<void> {
    const unsavedFiles = this.getUnsavedDocuments();

    if (unsavedFiles.length === 0) {
      void vscode.window.showInformationMessage('There are no open unsaved files.');
      return;
    }

    const selected = await vscode.window.showQuickPick(
      this.quickPickItems(unsavedFiles),
      {
        placeHolder: 'Open unsaved file'
      }
    );

    if (selected?.document) {
      await vscode.window.showTextDocument(selected.document, { preview: false });
    }
  }

  private async navigateDirtyFile(direction: 1 | -1): Promise<void> {
    const documents = this.navigationDocuments();

    if (documents.length === 0) {
      void vscode.window.setStatusBarMessage('Unsaved Files Status (kodevolve): No dirty files.', 2500);
      return;
    }

    const activeKey = vscode.window.activeTextEditor
      ? this.documentKey(vscode.window.activeTextEditor.document)
      : undefined;
    const currentIndex = activeKey
      ? documents.findIndex((document) => this.documentKey(document) === activeKey)
      : -1;
    const targetIndex = navigationTargetIndex(
      documents.length,
      currentIndex,
      direction,
      this.config.navigationWrap
    );

    if (targetIndex === undefined) {
      const edge = direction === 1 ? 'last' : 'first';
      void vscode.window.setStatusBarMessage(`Unsaved Files Status (kodevolve): Already at the ${edge} dirty file.`, 2500);
      return;
    }

    const target = documents[targetIndex];
    this.logInfo(`Navigating to ${direction === 1 ? 'next' : 'previous'} dirty file: ${this.documentLogLabel(target)}.`);
    await vscode.window.showTextDocument(target, { preview: false, preserveFocus: false });
  }

  private navigationDocuments(): vscode.TextDocument[] {
    const editorIndices = this.editorDocumentIndices();
    const items: Array<NavigationItem<vscode.TextDocument>> = this.getUnsavedDocuments().map((document) => {
      const key = this.documentKey(document);
      const name = this.documentName(document);
      const path = this.documentDescription(document) ?? name;
      const extensionIndex = name.lastIndexOf('.');

      return {
        value: document,
        key,
        name,
        path,
        fileType: extensionIndex > 0 ? name.slice(extensionIndex + 1) : '',
        untitled: this.isUntitledDocument(document),
        editorIndex: editorIndices.get(key) ?? Number.MAX_SAFE_INTEGER,
        recentIndex: this.recentDocuments.get(key) ?? 0
      };
    });

    return orderNavigationItems(items, this.config.navigationOrder).map((item) => item.value);
  }

  private editorDocumentIndices(): Map<string, number> {
    const indices = new Map<string, number>();
    let index = 0;

    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        const input = tab.input as { uri?: vscode.Uri };

        if (input.uri) {
          indices.set(input.uri.toString(), index);
        }

        index += 1;
      }
    }

    return indices;
  }

  private markDocumentRecent(document: vscode.TextDocument): void {
    this.recentDocumentSequence += 1;
    this.recentDocuments.set(this.documentKey(document), this.recentDocumentSequence);
  }

  private quickPickItems(
    documents: vscode.TextDocument[]
  ): Array<vscode.QuickPickItem & { document?: vscode.TextDocument }> {
    if (this.config.listSortOrder === 'type') {
      return this.documentsByType(documents).flatMap(({ bucket, documents: groupedDocuments }) => [
        {
          label: `${this.bucketLabel(bucket)} (${groupedDocuments.length})`,
          kind: vscode.QuickPickItemKind.Separator
        },
        ...groupedDocuments.map((document) => this.documentQuickPickItem(document))
      ]);
    }

    return this.sortDocuments(documents, this.config.listSortOrder)
      .map((document) => this.documentQuickPickItem(document));
  }

  private documentQuickPickItem(
    document: vscode.TextDocument
  ): vscode.QuickPickItem & { document: vscode.TextDocument } {
    return {
      label: this.documentName(document),
      description: this.documentDescription(document),
      document
    };
  }

  private sortDocuments(documents: vscode.TextDocument[], sortOrder: ListSortOrder): vscode.TextDocument[] {
    if (sortOrder === 'openOrder') {
      return [...documents];
    }

    return [...documents].sort((left, right) => (
      this.documentLabel(left).localeCompare(this.documentLabel(right), undefined, { sensitivity: 'base' })
    ));
  }

  private documentsByType(
    documents: vscode.TextDocument[]
  ): Array<{ bucket: DocumentBucket; documents: vscode.TextDocument[] }> {
    const named = this.sortDocuments(documents.filter((document) => !this.isUntitledDocument(document)), 'name');
    const untitled = this.sortDocuments(documents.filter((document) => this.isUntitledDocument(document)), 'name');
    const groups: Array<{ bucket: DocumentBucket; documents: vscode.TextDocument[] }> = [
      { bucket: 'named', documents: named },
      { bucket: 'untitled', documents: untitled }
    ];

    return groups.filter((group) => group.documents.length > 0);
  }

  private bucketLabel(bucket: DocumentBucket): string {
    return bucket === 'named' ? 'Named Files' : 'Untitled Files';
  }

  private treeNodes(): UnsavedFilesTreeNode[] {
    const documents = this.getUnsavedDocuments();

    if (documents.length === 0) {
      return [{ kind: 'empty' }];
    }

    if (this.config.listSortOrder === 'type') {
      return this.documentsByType(documents).map((group) => ({
        kind: 'group',
        bucket: group.bucket,
        children: this.documentTreeNodes(group.documents)
      }));
    }

    return this.documentTreeNodes(this.sortDocuments(documents, this.config.listSortOrder));
  }

  private documentTreeNodes(documents: vscode.TextDocument[]): UnsavedFilesTreeNode[] {
    if (this.config.explorerViewLayout === 'flat') {
      return documents.map((document) => ({
        kind: 'document',
        document
      }));
    }

    const named = documents.filter((document) => !this.isUntitledDocument(document));
    const untitled: UnsavedFilesDocumentTreeNode[] = documents
      .filter((document) => this.isUntitledDocument(document))
      .map((document) => ({
        kind: 'document',
        document
      }));

    return [...this.nestedNamedDocumentNodes(named), ...untitled];
  }

  private nestedNamedDocumentNodes(documents: vscode.TextDocument[]): UnsavedFilesTreeNode[] {
    const root: UnsavedFilesFolderTreeNode = {
      kind: 'folder',
      label: '',
      children: []
    };

    for (const document of documents) {
      const segments = this.documentTreePath(document);
      let parent = root;

      for (const [index, segment] of segments.slice(0, -1).entries()) {
        let folder = parent.children.find(
          (node): node is UnsavedFilesFolderTreeNode => node.kind === 'folder' && node.label === segment
        );

        if (!folder) {
          folder = {
            kind: 'folder',
            label: segment,
            resourceUri: this.folderUri(document, segments.slice(0, index + 1)),
            children: []
          };
          parent.children.push(folder);
        }

        parent = folder;
      }

      parent.children.push({
        kind: 'document',
        document
      });
    }

    this.sortTreeNodes(root.children);
    return root.children;
  }

  private documentTreePath(document: vscode.TextDocument): string[] {
    const relativePath = vscode.workspace.asRelativePath(document.uri, false).replace(/\\/g, '/');
    const segments = relativePath.split('/').filter((segment) => segment.length > 0);

    return segments.length > 0 ? segments : [this.documentLabel(document)];
  }

  private folderUri(document: vscode.TextDocument, segments: string[]): vscode.Uri | undefined {
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);

    if (workspaceFolder) {
      return vscode.Uri.joinPath(workspaceFolder.uri, ...segments);
    }

    const documentPathSegments = document.uri.path.split('/').filter((segment) => segment.length > 0);
    const folderPathSegments = documentPathSegments.slice(0, -1);

    if (segments.length > folderPathSegments.length) {
      return undefined;
    }

    return document.uri.with({
      path: `/${folderPathSegments.slice(0, segments.length).join('/')}`,
      query: '',
      fragment: ''
    });
  }

  private sortTreeNodes(nodes: UnsavedFilesTreeNode[]): void {
    nodes.sort((left, right) => {
      if (left.kind === 'folder' && right.kind !== 'folder') {
        return -1;
      }

      if (left.kind !== 'folder' && right.kind === 'folder') {
        return 1;
      }

      return this.treeNodeLabel(left).localeCompare(this.treeNodeLabel(right), undefined, { sensitivity: 'base' });
    });

    for (const node of nodes) {
      if (node.kind === 'folder') {
        this.sortTreeNodes(node.children);
      }
    }
  }

  private treeNodeLabel(node: UnsavedFilesTreeNode): string {
    if (node.kind === 'group') {
      return this.bucketLabel(node.bucket);
    }

    if (node.kind === 'folder') {
      return node.label;
    }

    return node.kind === 'document' ? this.documentLabel(node.document) : 'No unsaved files';
  }

  private buildTooltip(count: number, documents: vscode.TextDocument[], style: StyleConfig): vscode.MarkdownString {
    const tooltip = new vscode.MarkdownString(undefined, true);
    tooltip.isTrusted = false;

    tooltip.appendText(formatTemplate(style.tooltip, count));

    if (documents.length > 0) {
      tooltip.appendMarkdown('\n\n');
      for (const document of documents.slice(0, 10)) {
        tooltip.appendMarkdown(`- ${this.escapeMarkdown(this.documentLabel(document))}\n`);
      }

      if (documents.length > 10) {
        tooltip.appendMarkdown(`- ${documents.length - 10} more...\n`);
      }
    }

    return tooltip;
  }

  private documentLabel(document: vscode.TextDocument): string {
    return this.documentPath(document) ?? this.documentName(document);
  }

  private documentName(document: vscode.TextDocument): string {
    const normalized = document.fileName.replace(/\\/g, '/');
    return normalized.split('/').pop() ?? document.fileName;
  }

  private documentDescription(document: vscode.TextDocument): string | undefined {
    return this.isUntitledDocument(document) ? 'Untitled' : this.documentPath(document);
  }

  private documentPath(document: vscode.TextDocument): string | undefined {
    if (this.isUntitledDocument(document) || this.config.filePathFormat === 'hidden') {
      return undefined;
    }

    if (this.config.filePathFormat === 'absolute') {
      return document.uri.scheme === 'file' ? document.uri.fsPath : document.uri.toString();
    }

    return vscode.workspace.asRelativePath(document.uri, false);
  }

  private clearRenderTimer(): void {
    if (this.renderTimer) {
      clearTimeout(this.renderTimer);
      this.renderTimer = undefined;
    }
  }

  private async toggleSetting(key: string, fallback: boolean): Promise<void> {
    const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
    const current = this.resolveSetting(config, key, fallback).value;
    await config.update(key, !current, this.configurationTargetForSetting(config, key));
  }

  private async setExplorerLayout(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        { label: 'Nested', description: 'Show named files beneath collapsible folder nodes.', value: 'nested' },
        { label: 'Flat', description: 'Show files without folder nodes.', value: 'flat' }
      ] satisfies Array<vscode.QuickPickItem & { value: ExplorerViewLayout }>,
      { placeHolder: 'Select Explorer view layout' }
    );

    if (selected) {
      await this.updateSetting('explorer.layout', selected.value);
    }
  }

  private async setExplorerTitle(): Promise<void> {
    const value = await vscode.window.showInputBox({
      prompt: 'Enter the Explorer view title. Leave empty to use Unsaved Files Status.',
      value: this.config.explorerTitle
    });

    if (value !== undefined) {
      await this.updateSetting('explorer.title', value);
    }
  }

  private async setExplorerDescription(): Promise<void> {
    const value = await vscode.window.showInputBox({
      prompt: 'Enter secondary Explorer title text. Use {count} for the unsaved file count.',
      value: this.config.explorerTreeViewDescription
    });

    if (value !== undefined) {
      await this.updateSetting('explorer.treeViewDescription', value);
    }
  }

  private async setListSortOrder(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        { label: 'Type', description: 'Group named and untitled files separately.', value: 'type' },
        { label: 'Name', description: 'Show one alphabetical list.', value: 'name' },
        { label: 'Open Order', description: "Use VS Code's document order.", value: 'openOrder' }
      ] satisfies Array<vscode.QuickPickItem & { value: ListSortOrder }>,
      { placeHolder: 'Select unsaved files list sort order' }
    );

    if (selected) {
      await this.updateSetting('files.sortOrder', selected.value);
    }
  }

  private async setFilePathFormat(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        { label: 'Relative', description: 'Show paths relative to the workspace.', value: 'relative' },
        { label: 'Absolute', description: 'Show complete file paths.', value: 'absolute' },
        { label: 'Hidden', description: 'Show file names without paths.', value: 'hidden' }
      ] satisfies Array<vscode.QuickPickItem & { value: FilePathFormat }>,
      { placeHolder: 'Select file path format' }
    );

    if (selected) {
      await this.updateSetting('files.pathFormat', selected.value);
    }
  }

  private async setAlignment(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' }
      ] satisfies Array<vscode.QuickPickItem & { value: Alignment }>,
      { placeHolder: 'Select status bar alignment' }
    );

    if (selected) {
      await this.updateSetting('statusBar.layout.alignment', selected.value);
    }
  }

  private async setColorMode(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        {
          label: 'Foreground Only',
          description: 'Apply foreground colors without changing shared VS Code background tokens.',
          value: 'foregroundOnly'
        },
        {
          label: 'Theme Background',
          description: 'Use VS Code error or warning backgrounds without overriding their theme colors.',
          value: 'themeBackground'
        },
        {
          label: 'Custom Background',
          description: 'Apply arbitrary backgrounds through both shared VS Code tokens for faster state switching.',
          value: 'customBackground'
        },
        {
          label: 'Active Custom Background',
          description: 'Apply only the visible state background through a shared token to reduce collisions.',
          value: 'activeCustomBackground'
        }
      ] satisfies Array<vscode.QuickPickItem & { value: ColorMode }>,
      { placeHolder: 'Select status bar color mode' }
    );

    if (selected) {
      await this.updateSetting('statusBar.colors.mode', selected.value);
    }
  }

  private async setNavigationOrder(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        { label: 'Editor Order', value: 'editorOrder' },
        { label: 'Alphabetical', value: 'alphabetical' },
        { label: 'Workspace Path', value: 'workspacePath' },
        { label: 'File Type', value: 'fileType' },
        { label: 'Recently Used', value: 'recentlyUsed' },
        { label: 'Named Files First', value: 'namedFirst' }
      ] satisfies Array<vscode.QuickPickItem & { value: NavigationOrder }>,
      { placeHolder: 'Select dirty file navigation order' }
    );

    if (selected) {
      await this.updateSetting('navigation.order', selected.value);
    }
  }

  private async setLoggingLevel(): Promise<void> {
    const selected = await vscode.window.showQuickPick(
      [
        { label: 'Error', description: 'Errors only.', value: 'error' },
        { label: 'Warning', description: 'Warnings and errors.', value: 'warning' },
        { label: 'Info', description: 'Normal lifecycle information, warnings, and errors.', value: 'info' },
        { label: 'Verbose', description: 'Detailed document and color customization activity.', value: 'verbose' }
      ] satisfies Array<vscode.QuickPickItem & { value: LogLevelSetting }>,
      { placeHolder: 'Select logging level' }
    );

    if (selected) {
      await this.updateSetting('logging.level', selected.value);
    }
  }

  private async setNumberSetting(key: string, prompt: string, minimum: number | undefined): Promise<void> {
    const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
    const current = this.resolveSetting(config, key, 0).value;
    const value = await vscode.window.showInputBox({
      prompt,
      value: current.toString(),
      validateInput: (input) => {
        const number = Number(input);

        if (!Number.isFinite(number)) {
          return 'Enter a number.';
        }

        if (minimum !== undefined && number < minimum) {
          return `Enter a number greater than or equal to ${minimum}.`;
        }

        return undefined;
      }
    });

    if (value !== undefined) {
      await this.updateSetting(key, Number(value));
    }
  }

  private async updateSetting<T>(key: string, value: T): Promise<void> {
    const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
    this.logInfo(`Updating setting ${CONFIG_SECTION}.${key}.`);
    await config.update(key, value, this.configurationTargetForSetting(config, key));
  }

  private configurationTargetForSetting(
    config: vscode.WorkspaceConfiguration,
    key: string
  ): vscode.ConfigurationTarget {
    const inspected = config.inspect(key);

    if (inspected?.workspaceFolderValue !== undefined) {
      return vscode.ConfigurationTarget.WorkspaceFolder;
    }

    if (inspected?.workspaceValue !== undefined) {
      return vscode.ConfigurationTarget.Workspace;
    }

    return vscode.ConfigurationTarget.Global;
  }

  private readConfig(): ExtensionConfig {
    const config = vscode.workspace.getConfiguration(CONFIG_SECTION);

    return {
      extensionEnabled: this.resolveSetting(config, 'enabled', true).value,
      enabled: this.resolveSetting(config, 'statusBar.enabled', true).value,
      includeUntitled: this.resolveSetting(config, 'files.includeUntitled', true).value,
      showZeroCount: this.resolveSetting(config, 'statusBar.behavior.showZeroCount', true).value,
      explorerTitle: this.resolveSetting(config, 'explorer.title', 'Unsaved Files Status').value,
      explorerShowBadge: this.resolveSetting(config, 'explorer.showBadge', true).value,
      explorerTreeViewDescription: this.resolveSetting(config, 'explorer.treeViewDescription', '').value,
      explorerViewLayout: this.resolveSetting<ExplorerViewLayout>(config, 'explorer.layout', 'nested').value,
      expandFoldersByDefault: this.resolveSetting(config, 'explorer.expandFoldersByDefault', true).value,
      listSortOrder: this.resolveSetting<ListSortOrder>(config, 'files.sortOrder', 'type').value,
      filePathFormat: this.resolveSetting<FilePathFormat>(config, 'files.pathFormat', 'relative').value,
      navigationOrder: this.resolveSetting<NavigationOrder>(config, 'navigation.order', 'editorOrder').value,
      navigationWrap: this.resolveSetting(config, 'navigation.wrap', true).value,
      logLevel: this.resolveSetting<LogLevelSetting>(config, 'logging.level', 'info').value,
      colorMode: this.resolveSetting<ColorMode>(config, 'statusBar.colors.mode', 'foregroundOnly').value,
      unsaved: this.readStyle(config, 'dirty', {
        icon: this.resolveSetting(config, 'statusBar.dirty.icon', '$(warning)').value,
        label: this.resolveSetting(config, 'statusBar.dirty.label', 'UNSAVED: {count}').value,
        tooltip: this.resolveSetting(config, 'statusBar.dirty.tooltip', '{count} open unsaved file(s). Click to show them.').value,
        color: this.resolveSetting(config, 'statusBar.colors.dirty.default.foreground', ''),
        backgroundColor: this.resolveSetting(config, 'statusBar.colors.dirty.default.background', '')
      }),
      clean: this.readStyle(config, 'clean', {
        icon: this.resolveSetting(config, 'statusBar.clean.icon', '$(check)').value,
        label: this.resolveSetting(config, 'statusBar.clean.label', 'UNSAVED: 0').value,
        tooltip: this.resolveSetting(config, 'statusBar.clean.tooltip', 'No open unsaved files.').value,
        color: this.resolveSetting(config, 'statusBar.colors.clean.default.foreground', ''),
        backgroundColor: this.resolveSetting(config, 'statusBar.colors.clean.default.background', '')
      }),
      alignment: this.resolveSetting<Alignment>(config, 'statusBar.layout.alignment', 'left').value,
      priority: this.resolveSetting(config, 'statusBar.layout.priority', 100).value,
      updateDelay: Math.max(0, this.resolveSetting(config, 'statusBar.behavior.updateDelayMs', 0).value)
    };
  }

  private readStyle(
    config: vscode.WorkspaceConfiguration,
    section: CountState | 'dirty',
    base: Omit<StyleConfig, 'color' | 'backgroundColor'> & {
      color: ResolvedSetting<string>;
      backgroundColor: ResolvedSetting<string>;
    }
  ): StyleConfig {
    const overrideKind = this.activeThemeOverrideKind();
    const stateKey = section === 'unsaved' ? 'dirty' : section;
    const prefix = `statusBar.colors.${stateKey}`;
    const color = this.resolveThemeAwareColor(
      config,
      overrideKind ? `${prefix}.${overrideKind}.foreground` : undefined,
      base.color
    );
    const backgroundColor = this.resolveThemeAwareColor(
      config,
      overrideKind ? `${prefix}.${overrideKind}.background` : undefined,
      base.backgroundColor
    );

    return {
      icon: base.icon,
      label: base.label,
      tooltip: base.tooltip,
      color: color.value,
      backgroundColor: backgroundColor.value
    };
  }

  private resolveThemeAwareColor(
    config: vscode.WorkspaceConfiguration,
    overrideKey: string | undefined,
    base: ResolvedSetting<string>
  ): ResolvedSetting<string> {
    if (!overrideKey) {
      return base;
    }

    const override = this.resolveSetting(config, overrideKey, '');

    if (override.value.trim().length > 0 && override.rank >= base.rank) {
      return override;
    }

    return base;
  }

  private resolveSetting<T>(config: vscode.WorkspaceConfiguration, key: string, fallback: T): ResolvedSetting<T> {
    const inspected = config.inspect<T>(key);

    if (inspected?.workspaceFolderValue !== undefined) {
      return { value: inspected.workspaceFolderValue, rank: 3 };
    }

    if (inspected?.workspaceValue !== undefined) {
      return { value: inspected.workspaceValue, rank: 2 };
    }

    if (inspected?.globalValue !== undefined) {
      return { value: inspected.globalValue, rank: 1 };
    }

    if (inspected?.defaultValue !== undefined) {
      return { value: inspected.defaultValue, rank: 0 };
    }

    return { value: fallback, rank: 0 };
  }

  private activeThemeOverrideKind(): ThemeOverrideKind | undefined {
    switch (vscode.window.activeColorTheme.kind) {
      case vscode.ColorThemeKind.Light:
        return 'light';
      case vscode.ColorThemeKind.Dark:
        return 'dark';
      case vscode.ColorThemeKind.HighContrast:
        return 'highContrast';
      case vscode.ColorThemeKind.HighContrastLight:
        return 'highContrastLight';
      default:
        return undefined;
    }
  }

  private usesSharedColorCustomizations(): boolean {
    return usesSharedColorCustomizations(this.config.colorMode);
  }

  private shouldManageSharedColorCustomizations(): boolean {
    if (!this.config.extensionEnabled || !this.config.enabled) {
      return false;
    }

    return this.config.showZeroCount || this.getUnsavedDocuments().length > 0;
  }

  private toStatusBarColor(value: string): string | vscode.ThemeColor | undefined {
    const trimmed = value.trim();

    if (trimmed.length === 0) {
      return undefined;
    }

    if (isThemeColorReference(trimmed)) {
      return new vscode.ThemeColor(trimmed);
    }

    return trimmed;
  }

  private toForegroundColor(state: CountState, style: StyleConfig): string | vscode.ThemeColor | undefined {
    const color = style.color.trim();
    const background = style.backgroundColor.trim();

    if (
      color.length > 0
      && background.length > 0
      && !isThemeColorReference(color)
      && this.usesSharedColorCustomizations()
    ) {
      return new vscode.ThemeColor(foregroundThemeColor(backgroundThemeColor(state)));
    }

    return this.toStatusBarColor(color);
  }

  private toBackgroundColor(state: CountState, style: StyleConfig): vscode.ThemeColor | undefined {
    if (this.config.colorMode === 'foregroundOnly') {
      return undefined;
    }

    const trimmed = style.backgroundColor.trim();

    if (trimmed.length === 0) {
      return undefined;
    }

    if (isSupportedBackgroundThemeColor(trimmed)) {
      return new vscode.ThemeColor(trimmed);
    }

    if (this.usesSharedColorCustomizations()) {
      return new vscode.ThemeColor(backgroundThemeColor(state));
    }

    return undefined;
  }

  private async ensureWorkbenchColorCustomizations(): Promise<void> {
    if (this.colorCustomizationUpdate) {
      this.needsColorCustomizationUpdate = true;
      this.logVerbose('Shared color customization update already running; queued another pass.');
      await this.colorCustomizationUpdate;
      return;
    }

    do {
      this.needsColorCustomizationUpdate = false;
      this.colorCustomizationUpdate = this.updateWorkbenchColorCustomizations();

      try {
        await this.colorCustomizationUpdate;
      } finally {
        this.colorCustomizationUpdate = undefined;
      }
    } while (this.needsColorCustomizationUpdate);
  }

  private async updateWorkbenchColorCustomizations(): Promise<void> {
    const workbenchConfig = vscode.workspace.getConfiguration('workbench');
    const target = vscode.workspace.workspaceFolders
      ? vscode.ConfigurationTarget.Workspace
      : vscode.ConfigurationTarget.Global;

    if (!this.usesSharedColorCustomizations() || !this.shouldManageSharedColorCustomizations()) {
      this.logVerbose(`Shared color customizations disabled or not applicable. colorMode=${this.config.colorMode}.`);
      await this.restoreManagedColorCustomizations(workbenchConfig, vscode.ConfigurationTarget.Global);
      await this.restoreManagedColorCustomizations(workbenchConfig, vscode.ConfigurationTarget.Workspace);
      return;
    }

    if (target === vscode.ConfigurationTarget.Workspace) {
      this.logVerbose('Using workspace shared color customizations; restoring any managed global color customizations.');
      await this.restoreManagedColorCustomizations(workbenchConfig, vscode.ConfigurationTarget.Global);
    }

    const existing = this.getTargetColorCustomizations(workbenchConfig, target);
    await this.ensureManagedColorBackup(target, existing);
    const next = {
      ...this.withoutManagedColorTokens(existing),
      ...this.managedColorBackup(target)
    };

    const states = managedColorStates(
      this.config.colorMode,
      countState(this.getUnsavedDocuments().length)
    );
    this.logVerbose(`Preparing shared color customizations. target=${this.configurationTargetLabel(target)}, states=${states.join(',')}.`);

    for (const state of states) {
      const style = this.config[state];
      const backgroundToken = backgroundThemeColor(state);
      const backgroundColor = style.backgroundColor.trim();

      if (backgroundColor.length > 0 && !isSupportedBackgroundThemeColor(backgroundColor)) {
        next[backgroundToken] = backgroundColor;
      }

      const foregroundColor = style.color.trim();

      if (
        foregroundColor.length > 0
        && backgroundColor.length > 0
        && !isThemeColorReference(foregroundColor)
      ) {
        next[foregroundThemeColor(backgroundToken)] = foregroundColor;
      }
    }

    await this.updateTargetColorCustomizationsIfChanged(workbenchConfig, target, existing, next);
  }

  private async ensureManagedColorBackup(
    target: vscode.ConfigurationTarget,
    existing: Record<string, unknown>
  ): Promise<void> {
    const memento = this.colorBackupMemento(target);
    const key = this.colorBackupKey(target);

    if (memento.get<Record<string, unknown>>(key) !== undefined) {
      return;
    }

    const backup: Record<string, unknown> = {};

    for (const token of MANAGED_COLOR_TOKENS) {
      if (Object.prototype.hasOwnProperty.call(existing, token)) {
        backup[token] = existing[token];
      }
    }

    await memento.update(key, backup);
    this.logVerbose(`Backed up shared color customizations. target=${this.configurationTargetLabel(target)}, tokenCount=${Object.keys(backup).length}.`);
  }

  private managedColorBackup(target: vscode.ConfigurationTarget): Record<string, unknown> {
    return this.colorBackupMemento(target).get<Record<string, unknown>>(this.colorBackupKey(target)) ?? {};
  }

  private async restoreManagedColorCustomizations(
    config: vscode.WorkspaceConfiguration,
    target: vscode.ConfigurationTarget
  ): Promise<void> {
    const memento = this.colorBackupMemento(target);
    const key = this.colorBackupKey(target);
    const backup = memento.get<Record<string, unknown>>(key);

    if (backup === undefined) {
      return;
    }

    const existing = this.getTargetColorCustomizations(config, target);
    const next = { ...this.withoutManagedColorTokens(existing), ...backup };
    await this.updateTargetColorCustomizationsIfChanged(config, target, existing, next);
    await memento.update(key, undefined);
    this.logInfo(`Restored shared color customizations. target=${this.configurationTargetLabel(target)}.`);
  }

  private async clearSharedColorOverrides(): Promise<void> {
    const config = vscode.workspace.getConfiguration('workbench');
    this.logInfo('Clearing shared status bar color overrides.');

    for (const target of [vscode.ConfigurationTarget.Global, vscode.ConfigurationTarget.Workspace]) {
      const existing = this.getTargetColorCustomizations(config, target);
      const next = this.withoutManagedColorTokens(existing);
      await this.updateTargetColorCustomizationsIfChanged(config, target, existing, next);
      await this.colorBackupMemento(target).update(this.colorBackupKey(target), undefined);
    }

    await this.updateSetting('statusBar.colors.mode', 'foregroundOnly');
    void vscode.window.showInformationMessage(
      'Unsaved Files Status shared status bar color overrides were removed and foreground-only mode was selected.'
    );
  }

  private colorBackupMemento(target: vscode.ConfigurationTarget): vscode.Memento {
    return target === vscode.ConfigurationTarget.Workspace
      ? this.context.workspaceState
      : this.context.globalState;
  }

  private colorBackupKey(target: vscode.ConfigurationTarget): string {
    return target === vscode.ConfigurationTarget.Workspace
      ? WORKSPACE_COLOR_BACKUP_KEY
      : GLOBAL_COLOR_BACKUP_KEY;
  }

  private configurationTargetLabel(target: vscode.ConfigurationTarget): string {
    switch (target) {
      case vscode.ConfigurationTarget.Global:
        return 'global';
      case vscode.ConfigurationTarget.Workspace:
        return 'workspace';
      case vscode.ConfigurationTarget.WorkspaceFolder:
        return 'workspaceFolder';
      default:
        return 'unknown';
    }
  }

  private withoutManagedColorTokens(colors: Record<string, unknown>): Record<string, unknown> {
    const next = { ...colors };

    for (const token of MANAGED_COLOR_TOKENS) {
      delete next[token];
    }

    return next;
  }

  private async updateTargetColorCustomizationsIfChanged(
    config: vscode.WorkspaceConfiguration,
    target: vscode.ConfigurationTarget,
    existing: Record<string, unknown>,
    next: Record<string, unknown>
  ): Promise<void> {
    if (!this.sameColorCustomizations(existing, next)) {
      this.logInfo(`Updating workbench.colorCustomizations. target=${this.configurationTargetLabel(target)}.`);
      await config.update('colorCustomizations', next, target);
    }
  }

  private getTargetColorCustomizations(
    config: vscode.WorkspaceConfiguration,
    target: vscode.ConfigurationTarget
  ): Record<string, unknown> {
    const inspected = config.inspect<Record<string, unknown>>('colorCustomizations');

    if (target === vscode.ConfigurationTarget.Workspace) {
      return inspected?.workspaceValue ?? {};
    }

    return inspected?.globalValue ?? {};
  }

  private sameColorCustomizations(left: Record<string, unknown>, right: Record<string, unknown>): boolean {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();

    if (leftKeys.length !== rightKeys.length) {
      return false;
    }

    return leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key]);
  }

  private escapeMarkdown(value: string): string {
    return value.replace(/([\\`*_{}[\]()#+\-.!|>])/g, '\\$1');
  }
}

class UnsavedFilesTreeDataProvider implements vscode.TreeDataProvider<UnsavedFilesTreeNode>, vscode.Disposable {
  private readonly changeEmitter = new vscode.EventEmitter<UnsavedFilesTreeNode | undefined>();
  private expansionOverride: boolean | undefined;
  private treeRevision = 0;

  public readonly onDidChangeTreeData = this.changeEmitter.event;

  public constructor(
    private readonly rootNodes: () => UnsavedFilesTreeNode[],
    private readonly documentLabel: (document: vscode.TextDocument) => string,
    private readonly documentDescription: (document: vscode.TextDocument) => string | undefined,
    private readonly expandFoldersByDefault: () => boolean
  ) {}

  public refresh(): void {
    this.changeEmitter.fire(undefined);
  }

  public dispose(): void {
    this.changeEmitter.dispose();
  }

  public setAllExpanded(expanded: boolean): void {
    this.expansionOverride = expanded;
    this.treeRevision += 1;
    void vscode.commands.executeCommand('setContext', 'kodevolve.unsavedFilesStatus.treeExpanded', expanded);
    this.refresh();
  }

  public resetExpansionOverride(): void {
    this.expansionOverride = undefined;
    this.treeRevision += 1;
    void vscode.commands.executeCommand(
      'setContext',
      'kodevolve.unsavedFilesStatus.treeExpanded',
      this.expandFoldersByDefault()
    );
  }

  public isExpanded(): boolean {
    return this.expansionOverride ?? this.expandFoldersByDefault();
  }

  public testSnapshot(): TestTreeNode[] {
    return this.testSnapshotNodes(this.rootNodes());
  }

  public getTreeItem(node: UnsavedFilesTreeNode): vscode.TreeItem {
    if (node.kind === 'group') {
      const label = node.bucket === 'named' ? 'Named Files' : 'Untitled Files';
      const item = new vscode.TreeItem(`${label} (${this.documentCount(node.children)})`, this.groupCollapsibleState());
      item.id = `${this.treeRevision}:group:${node.bucket}`;
      item.iconPath = new vscode.ThemeIcon(node.bucket === 'named' ? 'files' : 'new-file');
      return item;
    }

    if (node.kind === 'folder') {
      const item = new vscode.TreeItem(node.label, this.folderCollapsibleState());
      item.id = `${this.treeRevision}:folder:${node.resourceUri?.toString() ?? node.label}`;
      item.iconPath = vscode.ThemeIcon.Folder;
      item.resourceUri = node.resourceUri;
      return item;
    }

    if (node.kind === 'empty') {
      const item = new vscode.TreeItem('No unsaved files', vscode.TreeItemCollapsibleState.None);
      item.id = `${this.treeRevision}:empty`;
      item.iconPath = new vscode.ThemeIcon('check');
      return item;
    }

    const item = new vscode.TreeItem(this.documentLabel(node.document), vscode.TreeItemCollapsibleState.None);
    item.description = this.documentDescription(node.document);
    item.command = {
      command: 'vscode.open',
      title: 'Open Unsaved File',
      arguments: [node.document.uri]
    };
    item.resourceUri = node.document.uri;
    item.id = `${this.treeRevision}:document:${node.document.uri.toString()}`;
    item.iconPath = vscode.ThemeIcon.File;
    return item;
  }

  public getChildren(node?: UnsavedFilesTreeNode): UnsavedFilesTreeNode[] {
    if (!node) {
      return this.rootNodes();
    }

    if (node.kind === 'group' || node.kind === 'folder') {
      return node.children;
    }

    return [];
  }

  private documentCount(nodes: UnsavedFilesTreeNode[]): number {
    return nodes.reduce((count, node) => {
      if (node.kind === 'document') {
        return count + 1;
      }

      return node.kind === 'empty' ? count : count + this.documentCount(node.children);
    }, 0);
  }

  private groupCollapsibleState(): vscode.TreeItemCollapsibleState {
    return this.expansionOverride === false
      ? vscode.TreeItemCollapsibleState.Collapsed
      : vscode.TreeItemCollapsibleState.Expanded;
  }

  private folderCollapsibleState(): vscode.TreeItemCollapsibleState {
    const expanded = this.expansionOverride ?? this.expandFoldersByDefault();
    return expanded ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed;
  }

  private testSnapshotNodes(nodes: UnsavedFilesTreeNode[]): TestTreeNode[] {
    return nodes.map((node) => {
      const item = this.getTreeItem(node);
      const label = typeof item.label === 'string' ? item.label : item.label?.label ?? '';
      const iconId = item.iconPath instanceof vscode.ThemeIcon ? item.iconPath.id : undefined;
      const children = node.kind === 'document' || node.kind === 'empty'
        ? []
        : this.testSnapshotNodes(node.children);

      return {
        kind: node.kind,
        label,
        description: typeof item.description === 'string' ? item.description : undefined,
        resourceUri: item.resourceUri?.toString(),
        iconId,
        children
      };
    });
  }
}
