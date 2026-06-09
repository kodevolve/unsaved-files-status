# Marketplace Checklist

## Before First Publish

- Confirm `publisher` in `package.json` is the intended Marketplace publisher.
- Confirm `repository`, `homepage`, and `bugs.url` point to the final GitHub repository.
- Confirm `LICENSE` is correct.
- Confirm `images/icon.png` is the intended Marketplace icon.
- Run:

```bash
npm test
npm run test:integration
npm run package
```

- Install the generated VSIX into VS Code or VS Code Insiders:

```bash
code-insiders --install-extension "E:\code\vscode\my-vscode-extensions\visx\unsaved-files-status-0.0.N.vsix" --force
```

## Manual QA

- Clean state appears with configured clean colors.
- Light, dark, high-contrast, and high-contrast-light overrides apply correctly and fall back to their base state colors when empty.
- Dirty saved file increments the count.
- Saving the final dirty file returns to clean state.
- Untitled files are excluded when `files.includeUntitled` is false.
- Untitled files are included when `files.includeUntitled` is true.
- Status item click opens a quick pick of unsaved files.
- Workspace settings override User settings.
- Explorer title, badge, nested/flat toggle, expand/collapse, and refresh work as expected.
- Explorer view shows `No unsaved files` when its count is zero.
- Clicking named and untitled Explorer rows opens the selected document.
- Relative, absolute, and hidden file-path format modes work as expected.
- Global enable setting hides both the status bar item and Explorer view.
- `foregroundOnly` and `themeBackground` do not write shared status bar token colors.
- `customBackground` writes the expected status bar token colors and switching away removes them.
- `activeCustomBackground` writes only the visible state's shared channel and restores it after switching away.
- `Unsaved Files Status (kodevolve): Clear Shared Status Bar Color Overrides` removes legacy shared overrides.
- Error-style and warning-style status bar items from other extensions are checked for expected shared-token behavior.
- Disable, uninstall, reinstall, and reload work as expected.

## Publish

```bash
vsce login kodevolve
vsce publish
```
