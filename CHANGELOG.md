# Change Log

## Unreleased

- Uses the display name `Unsaved Files Status (kodevolve)`.
- Namespaces settings, commands, view IDs, and context keys under `kodevolve.unsavedFilesStatus`.
- Organizes settings into `files`, `explorer`, and `statusBar` groups.
- Adds `statusBar.behavior.updateDelayMs` to delay status-bar style updates.
- Tracks named and untitled documents independently for stable counting.
- Counts enabled untitled documents immediately when they are opened.
- Adds an optional movable Unsaved Files Status Explorer view.
- Supports nested or flat file presentation in the Explorer view.
- Adds a distinct Explorer view icon and active file-icon-theme support for file and folder rows.
- Adds Explorer view collapse-all, expand-all, and refresh toolbar actions.
- Adds a nested/flat Explorer presentation toolbar toggle.
- Adds configurable Explorer title, tree view description, and native count badge.
- Adds a global enable setting that hides both the status bar item and Explorer view.
- Adds distinct high-contrast-light foreground and background color overrides for clean and dirty states.
- Shows an explicit `No unsaved files` row in an empty Explorer view.
- Uses the error status-bar color channel for unsaved files and the warning channel for the clean state.
- Uses VS Code's built-in open command for Explorer document rows.
- Defaults to foreground-only styling and makes custom backgrounds an explicit opt-in strategy.
- Adds an active-state-only shared background strategy to reduce cross-extension color collisions.
- Cleans managed shared status-bar token overrides when a non-shared color strategy is selected.
- Backs up and restores pre-existing shared token values instead of deleting user-owned customizations.
- Restores backed-up shared token values during normal extension deactivation.
- Adds a command to clear shared status-bar overrides left by older builds.
- Adds a namespaced log output channel and `Unsaved Files Status (kodevolve): Show Logs` command.
- Adds configurable `error`, `warning`, `info`, and `verbose` logging levels.
- Adds next and previous dirty-file navigation commands with no default keybindings.
- Adds configurable navigation ordering and wrap-around behavior.
- Adds navigation unit tests and named/untitled integration coverage.
- Separates shared color-mode decisions into a testable module and verifies safe modes never manage shared color tokens.
- Adds relative, absolute, and hidden file-path format modes.
- Adds a setting to choose whether nested folder nodes start expanded.
- Adds Command Palette actions for frequently changed settings without installing default keybindings.
- Adds type grouping with counts, alphabetical sorting, and document-order sorting for unsaved file lists.
- Exposes the unsaved file picker through the Command Palette without installing default keybindings.
- Counts dirty VS Code user settings documents opened through `vscode-userdata:` URIs.
- Adds Extension Host integration tests for empty untitled and named-file save lifecycles.

## 0.0.1

- Initial release.
- Shows a configurable status bar count for open unsaved files.
- Supports separate clean and unsaved status bar styles.
- Supports custom foreground/background colors through VS Code theme color customizations.
- Adds Marketplace icon and release documentation.
- Adds patch version bumping for local VSIX builds.
