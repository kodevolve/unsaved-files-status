# VS Code API Proposal: Item-Local Status Bar Background Colors

## Problem

`StatusBarItem.backgroundColor` only supports the shared `statusBarItem.errorBackground` and `statusBarItem.warningBackground` theme tokens. An extension that needs an arbitrary background must override one of those global tokens, which recolors unrelated status bar items from VS Code and other extensions.

## Use Cases

- Dirty or unsaved file state
- Build and deployment state
- Connection or synchronization state
- Recording or live-session state
- Security and environment indicators

## Proposed Capability

Allow a status bar item to use an item-local CSS color or extension-contributed `ThemeColor`:

```ts
statusBarItem.backgroundColor = new vscode.ThemeColor(
  'publisher.extension.dirtyBackground'
);
```

The color must apply only to that `StatusBarItem`. Themes and users should be able to override contributed colors, and VS Code may enforce accessibility or contrast requirements.

## Compatibility

Existing semantic warning and error backgrounds remain supported. Item-local colors would be additive and optional.

## Reproduction

1. Extension A overrides `statusBarItem.errorBackground` to color its own status item.
2. Extension B, such as Error Lens, uses the same semantic token.
3. Both items receive Extension A's color even though the extensions are unrelated.

Backing up, restoring, or dynamically switching the shared token changes when the collision occurs but cannot isolate the item.
