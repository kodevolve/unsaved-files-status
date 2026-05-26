# Unsaved Files Status Bar Color

Shows the number of open dirty text documents in the VS Code status bar.

Click the status bar item to pick and open an unsaved file.

## Settings

- `unsavedFilesStatusbarColor.enabled`
- `unsavedFilesStatusbarColor.includeUntitledFiles`
- `unsavedFilesStatusbarColor.showZeroCount`
- `unsavedFilesStatusbarColor.backgroundColorStrategy`
- `unsavedFilesStatusbarColor.unsaved.icon`
- `unsavedFilesStatusbarColor.unsaved.label`
- `unsavedFilesStatusbarColor.unsaved.tooltip`
- `unsavedFilesStatusbarColor.unsaved.color`
- `unsavedFilesStatusbarColor.unsaved.backgroundColor`
- `unsavedFilesStatusbarColor.clean.icon`
- `unsavedFilesStatusbarColor.clean.label`
- `unsavedFilesStatusbarColor.clean.tooltip`
- `unsavedFilesStatusbarColor.clean.color`
- `unsavedFilesStatusbarColor.clean.backgroundColor`
- `unsavedFilesStatusbarColor.alignment`
- `unsavedFilesStatusbarColor.priority`
- `unsavedFilesStatusbarColor.bounceDelay`

VS Code's stable status bar item API only honors `statusBarItem.warningBackground` and `statusBarItem.errorBackground` for item backgrounds. To support colors such as `#7a1f1f`, this extension can use `backgroundColorStrategy: "workbenchColorCustomization"` and write the selected background and matching foreground token colors into `workbench.colorCustomizations` for the current workspace/window. The extension automatically uses one token channel for unsaved files and the other for the clean state, so the two states can have different colors without extra setup.

`unsavedFilesStatusbarColor.bounceDelay` waits before applying status bar count and style changes. It does not temporarily flash a color.

VS Code does not currently expose per-extension status bar font, font size, or hover color styling.

## Development

```bash
npm install
npm run compile
npm test
npm run package
```

Press `F5` in VS Code or VS Code Insiders to launch an Extension Development Host.

## Manual Release Check

Before publishing, test in an Extension Development Host:

- Dirty saved file increments the count.
- Saving the last dirty file returns to the clean state after `bounceDelay`.
- Untitled files are counted only when `includeUntitledFiles` is enabled.
- Separate clean and unsaved foreground/background colors apply correctly.
- Clicking the status bar item opens the unsaved file picker.
- `themeColor` strategy does not write `workbench.colorCustomizations`.
- `workbenchColorCustomization` strategy writes color customizations only when values are missing or changed.

## Publishing

```bash
npm test
npm run package
vsce publish
```
