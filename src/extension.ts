import * as vscode from 'vscode';

import {
  backgroundThemeColor,
  countState,
  formatTemplate,
  foregroundThemeColor,
  isSupportedBackgroundThemeColor,
  isThemeColorReference,
  statusText,
  type CountState,
  type StyleConfig
} from './config.js';

type Alignment = 'left' | 'right';
type BackgroundColorStrategy = 'themeColor' | 'workbenchColorCustomization';

interface ExtensionConfig {
  enabled: boolean;
  includeUntitledFiles: boolean;
  showZeroCount: boolean;
  backgroundColorStrategy: BackgroundColorStrategy;
  unsaved: StyleConfig;
  clean: StyleConfig;
  alignment: Alignment;
  priority: number;
  bounceDelay: number;
}

const CONFIG_SECTION = 'unsavedFilesStatusbarColor';
const SHOW_UNSAVED_COMMAND = 'unsavedFilesStatusbarColor.showUnsavedFiles';

let controller: UnsavedFilesStatusBar | undefined;

export function activate(context: vscode.ExtensionContext): void {
  controller = new UnsavedFilesStatusBar(context);
  controller.activate();
}

export function deactivate(): void {
  controller?.dispose();
  controller = undefined;
}

class UnsavedFilesStatusBar implements vscode.Disposable {
  private readonly disposables: vscode.Disposable[] = [];
  private statusBarItem: vscode.StatusBarItem | undefined;
  private config = this.readConfig();
  private lastRenderSignature = '';
  private renderTimer: ReturnType<typeof setTimeout> | undefined;
  private colorCustomizationUpdate: Thenable<void> | undefined;

  public constructor(private readonly context: vscode.ExtensionContext) {}

  public activate(): void {
    this.recreateStatusBarItem();
    void this.ensureWorkbenchColorCustomizations();

    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration(CONFIG_SECTION)) {
          const previousAlignment = this.config.alignment;
          const previousPriority = this.config.priority;

          this.config = this.readConfig();

          if (previousAlignment !== this.config.alignment || previousPriority !== this.config.priority) {
            this.recreateStatusBarItem();
          }

          void this.ensureWorkbenchColorCustomizations();
          this.update();
        }
      }),
      vscode.workspace.onDidChangeTextDocument(() => this.update()),
      vscode.workspace.onDidSaveTextDocument(() => this.update()),
      vscode.workspace.onDidCloseTextDocument(() => this.update()),
      vscode.window.onDidChangeActiveTextEditor(() => this.update()),
      vscode.commands.registerCommand(SHOW_UNSAVED_COMMAND, () => this.showUnsavedFiles())
    );

    this.update(true);
  }

  public dispose(): void {
    this.clearRenderTimer();
    this.statusBarItem?.dispose();

    while (this.disposables.length > 0) {
      this.disposables.pop()?.dispose();
    }
  }

  private recreateStatusBarItem(): void {
    this.statusBarItem?.dispose();

    const alignment = this.config.alignment === 'right'
      ? vscode.StatusBarAlignment.Right
      : vscode.StatusBarAlignment.Left;

    this.statusBarItem = vscode.window.createStatusBarItem(alignment, this.config.priority);
    this.statusBarItem.command = SHOW_UNSAVED_COMMAND;
    this.context.subscriptions.push(this.statusBarItem);
  }

  private update(immediate = false): void {
    this.clearRenderTimer();

    if (immediate || this.config.bounceDelay === 0) {
      this.render();
      return;
    }

    this.renderTimer = setTimeout(() => this.render(), this.config.bounceDelay);
  }

  private render(): void {
    if (!this.statusBarItem) {
      return;
    }

    const unsavedFiles = this.getUnsavedDocuments();
    const count = unsavedFiles.length;

    if (!this.config.enabled || (!this.config.showZeroCount && count === 0)) {
      this.statusBarItem.hide();
      this.lastRenderSignature = `hidden:${count}`;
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
  }

  private getUnsavedDocuments(): vscode.TextDocument[] {
    return vscode.workspace.textDocuments.filter((document) => {
      if (!document.isDirty) {
        return false;
      }

      if (document.uri.scheme === 'output' || document.uri.scheme === 'debug') {
        return false;
      }

      if (!this.config.includeUntitledFiles && document.isUntitled) {
        return false;
      }

      return true;
    });
  }

  private async showUnsavedFiles(): Promise<void> {
    const unsavedFiles = this.getUnsavedDocuments();

    if (unsavedFiles.length === 0) {
      void vscode.window.showInformationMessage('There are no open unsaved files.');
      return;
    }

    const selected = await vscode.window.showQuickPick(
      unsavedFiles.map((document) => ({
        label: this.documentLabel(document),
        description: document.isUntitled ? 'Untitled' : vscode.workspace.asRelativePath(document.uri, false),
        document
      })),
      {
        placeHolder: 'Open unsaved file'
      }
    );

    if (selected) {
      await vscode.window.showTextDocument(selected.document, { preview: false });
    }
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
    if (document.isUntitled) {
      return document.fileName;
    }

    return vscode.workspace.asRelativePath(document.uri, false);
  }

  private clearRenderTimer(): void {
    if (this.renderTimer) {
      clearTimeout(this.renderTimer);
      this.renderTimer = undefined;
    }
  }

  private readConfig(): ExtensionConfig {
    const config = vscode.workspace.getConfiguration(CONFIG_SECTION);

    return {
      enabled: config.get('enabled', true),
      includeUntitledFiles: config.get('includeUntitledFiles', true),
      showZeroCount: config.get('showZeroCount', true),
      backgroundColorStrategy: config.get<BackgroundColorStrategy>('backgroundColorStrategy', 'workbenchColorCustomization'),
      unsaved: {
        icon: config.get('unsaved.icon', '$(warning)'),
        label: config.get('unsaved.label', 'UNSAVED: {count}'),
        tooltip: config.get('unsaved.tooltip', '{count} open unsaved file(s). Click to show them.'),
        color: config.get('unsaved.color', ''),
        backgroundColor: config.get('unsaved.backgroundColor', '')
      },
      clean: {
        icon: config.get('clean.icon', '$(check)'),
        label: config.get('clean.label', 'UNSAVED: 0'),
        tooltip: config.get('clean.tooltip', 'No open unsaved files.'),
        color: config.get('clean.color', ''),
        backgroundColor: config.get('clean.backgroundColor', '')
      },
      alignment: config.get<Alignment>('alignment', 'left'),
      priority: config.get('priority', 100),
      bounceDelay: Math.max(0, config.get('bounceDelay', 0))
    };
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
      && this.config.backgroundColorStrategy === 'workbenchColorCustomization'
    ) {
      return new vscode.ThemeColor(foregroundThemeColor(backgroundThemeColor(state)));
    }

    return this.toStatusBarColor(color);
  }

  private toBackgroundColor(state: CountState, style: StyleConfig): vscode.ThemeColor | undefined {
    const trimmed = style.backgroundColor.trim();

    if (trimmed.length === 0) {
      return undefined;
    }

    if (isSupportedBackgroundThemeColor(trimmed)) {
      return new vscode.ThemeColor(trimmed);
    }

    if (this.config.backgroundColorStrategy === 'workbenchColorCustomization') {
      return new vscode.ThemeColor(backgroundThemeColor(state));
    }

    return undefined;
  }

  private async ensureWorkbenchColorCustomizations(): Promise<void> {
    if (this.config.backgroundColorStrategy !== 'workbenchColorCustomization' || this.colorCustomizationUpdate) {
      return;
    }

    this.colorCustomizationUpdate = this.updateWorkbenchColorCustomizations();

    try {
      await this.colorCustomizationUpdate;
    } finally {
      this.colorCustomizationUpdate = undefined;
    }
  }

  private async updateWorkbenchColorCustomizations(): Promise<void> {
    const workbenchConfig = vscode.workspace.getConfiguration('workbench');
    const existing = workbenchConfig.get<Record<string, unknown>>('colorCustomizations', {});
    const next: Record<string, unknown> = { ...existing };
    let changed = false;

    for (const state of ['unsaved', 'clean'] satisfies CountState[]) {
      const style = this.config[state];
      const backgroundToken = backgroundThemeColor(state);
      const backgroundColor = style.backgroundColor.trim();

      if (backgroundColor.length > 0 && !isSupportedBackgroundThemeColor(backgroundColor)) {
        changed = this.setColorCustomization(next, backgroundToken, backgroundColor) || changed;
      }

      const foregroundColor = style.color.trim();

      if (
        foregroundColor.length > 0
        && backgroundColor.length > 0
        && !isThemeColorReference(foregroundColor)
      ) {
        changed = this.setColorCustomization(
          next,
          foregroundThemeColor(backgroundToken),
          foregroundColor
        ) || changed;
      }
    }

    if (!changed) {
      return;
    }

    const target = vscode.workspace.workspaceFolders
      ? vscode.ConfigurationTarget.Workspace
      : vscode.ConfigurationTarget.Global;

    await workbenchConfig.update('colorCustomizations', next, target);
  }

  private setColorCustomization(colors: Record<string, unknown>, key: string, value: string): boolean {
    if (colors[key] === value) {
      return false;
    }

    colors[key] = value;
    return true;
  }

  private escapeMarkdown(value: string): string {
    return value.replace(/([\\`*_{}[\]()#+\-.!|>])/g, '\\$1');
  }
}
