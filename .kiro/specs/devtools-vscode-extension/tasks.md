# Implementation Plan: DevTools VS Code Extension

## Overview

Wire the 10 existing React + MUI developer tool pages into a VS Code extension with an Activity Bar sidebar, per-tool singleton WebviewPanels, Command Palette commands, and theme-aware React routing — all driven from a single tool catalogue.

## Tasks

- [x] 1. Create tool catalogue and update package.json contributions
  - [x] 1.1 Create `my-extension/src/toolCatalogue.ts` with the `ToolEntry` interface and `TOOL_CATALOGUE` array containing all 10 tool entries
    - Each entry must have `id`, `commandId` (`"devtools." + id`), `displayName`, `icon`, and `routeKey`
    - _Requirements: 7.1, 7.4_
  - [ ]* 1.2 Write property test for catalogue entry completeness
    - **Property 1: Catalogue Entry Completeness**
    - **Validates: Requirements 7.1**
  - [x] 1.3 Update `my-extension/package.json` `contributes` section with `viewsContainers`, `views`, all 10 tool `commands` plus the hub command, and `activationEvents`
    - Follow the schema in the design document; one command per catalogue entry plus `devtools.openHub`
    - `activationEvents`: `onCommand:devtools.<id>` for each tool plus `onView:devtools.toolList`
    - _Requirements: 1.1, 3.1, 3.2, 3.4, 8.1_

- [x] 2. Implement extension host components
  - [x] 2.1 Create `my-extension/src/DevToolsTreeProvider.ts` implementing `vscode.TreeDataProvider<ToolEntry>`
    - `getChildren()` returns the flat `TOOL_CATALOGUE` array
    - `getTreeItem()` returns a `TreeItem` with `label = entry.displayName`, `iconPath = new ThemeIcon(entry.icon)`, and `command` wired to `entry.commandId`
    - _Requirements: 1.2, 7.2_
  - [ ]* 2.2 Write property test for tree provider reflecting catalogue
    - **Property 2: Tree Provider Reflects Catalogue**
    - **Validates: Requirements 1.2, 7.2**
  - [x] 2.3 Create `my-extension/src/getWebviewContent.ts`
    - Read `webview-ui/dist/index.html`, extract hashed JS and CSS filenames via regex
    - Convert paths via `webview.asWebviewUri()`
    - Return full HTML string with CSP meta tag (nonce-restricted `script-src`, `unsafe-inline` `style-src`), `window.__TOOL_ID__` assignment, `<meta charset>`, `<meta viewport>`, and background color CSS variable
    - Return error HTML if build output is missing
    - _Requirements: 2.2, 4.2, 5.1–5.5, 6.1–6.4, 9.3_
  - [ ]* 2.4 Write property test for tool identifier embedded in HTML
    - **Property 5: Tool Identifier Embedded in HTML**
    - **Validates: Requirements 2.2, 4.2**
  - [ ]* 2.5 Write property test for CSP meta tag correctness
    - **Property 9: CSP Meta Tag Correctness**
    - **Validates: Requirements 5.2, 5.3**
  - [ ]* 2.6 Write property test for no raw file URIs in generated HTML
    - **Property 10: No Raw File URIs in Generated HTML**
    - **Validates: Requirements 5.4, 6.2**
  - [ ]* 2.7 Write property test for dynamic asset filename extraction
    - **Property 11: Dynamic Asset Filename Extraction**
    - **Validates: Requirements 6.1, 6.3**
  - [ ]* 2.8 Write unit tests for getWebviewContent specific cases
    - Missing build output returns error HTML (Req 6.4)
    - Generated HTML contains `<meta charset="UTF-8">` and `<meta name="viewport">` (Req 5.5)
    - Background color CSS variable is present (Req 9.3)
  - [x] 2.9 Create `my-extension/src/PanelManager.ts` with singleton panel management
    - `openOrReveal(tool, extensionUri)`: if panel exists in map, call `reveal()`; otherwise create via `vscode.window.createWebviewPanel` with `ViewColumn.One`, `retainContextWhenHidden: true`, `enableScripts: true`
    - Register `onDidDispose` to remove the entry from the internal map
    - Wrap `createWebviewPanel` in try/catch and surface errors via `vscode.window.showErrorMessage()`
    - _Requirements: 1.3, 1.4, 2.1, 2.3, 2.4, 2.5, 2.6_
  - [ ]* 2.10 Write property test for singleton panel invariant
    - **Property 3: Singleton Panel Invariant**
    - **Validates: Requirements 1.4, 2.3**
  - [ ]* 2.11 Write property test for panel created with correct configuration
    - **Property 4: Panel Created with Correct Configuration**
    - **Validates: Requirements 2.1, 2.5, 2.6**
  - [ ]* 2.12 Write property test for panel disposal cleanup
    - **Property 14: Panel Disposal Cleans Up Manager State**
    - **Validates: Requirements 2.4**
  - [ ]* 2.13 Write unit tests for PanelManager specific cases
    - Panel options include `retainContextWhenHidden: true` and `enableScripts: true` (Req 2.5, 2.6)

- [x] 3. Checkpoint — Ensure all extension host tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Rewrite extension entry point
  - [x] 4.1 Rewrite `my-extension/src/extension.ts` to wire everything together
    - Instantiate `PanelManager` and `DevToolsTreeProvider`
    - Register `vscode.window.registerTreeDataProvider("devtools.toolList", treeProvider)`
    - Iterate `TOOL_CATALOGUE` and register each command via `vscode.commands.registerCommand(entry.commandId, () => panelManager.openOrReveal(entry, context.extensionUri))`
    - Register `devtools.openHub` command that calls `vscode.commands.executeCommand("workbench.view.extension.devtools-sidebar")`
    - Push all disposables to `context.subscriptions`
    - _Requirements: 1.3, 3.1, 3.2, 3.3, 3.4, 7.3, 8.2_
  - [ ]* 4.2 Write property test for command registration completeness
    - **Property 12: Command Registration Completeness**
    - **Validates: Requirements 3.1, 3.2, 8.1, 8.2**
  - [ ]* 4.3 Write unit test for hub command registration
    - Hub command registered with title `"Dev Tools: Open Hub"` (Req 3.4)

- [x] 5. Set up webview-ui build tooling
  - [x] 5.1 Check whether `my-extension/webview-ui` already has a `package.json` and Vite/CRA config; if not, initialise a Vite + React + TypeScript project in that directory
    - Ensure the build output goes to `my-extension/webview-ui/dist/`
    - Add `fast-check` and `vitest` (or Jest) as dev dependencies for property tests
    - _Requirements: 6.1_
  - [x] 5.2 Verify existing page components (`Base64Page`, `JwtDecoderPage`, etc.) compile without errors under the new build config
    - _Requirements: 6.1, 6.3_

- [x] 6. Update React app routing and theming
  - [x] 6.1 Create `my-extension/webview-ui/src/useVsCodeTheme.ts` hook
    - `getTheme()` reads `document.body.className` and returns `"dark"` for `vscode-dark`/`vscode-high-contrast`, `"light"` otherwise
    - `useVsCodeTheme()` uses `useState(getTheme)` and a `MutationObserver` on `document.body` with `attributeFilter: ["class"]` to update on theme change; disconnects observer on cleanup
    - _Requirements: 9.1, 9.2_
  - [ ]* 6.2 Write property test for theme detection correctness
    - **Property 13: Theme Detection Correctness**
    - **Validates: Requirements 9.1, 9.2**
  - [x] 6.3 Create `my-extension/webview-ui/src/pages/FallbackPage.tsx` component
    - Renders a message and lists all available tools (sourced from a shared constant or inline array)
    - _Requirements: 4.4_
  - [x] 6.4 Rewrite `my-extension/webview-ui/src/pages/App.tsx`
    - Declare `window.__TOOL_ID__` ambient global
    - Define `PAGE_MAP` mapping each `routeKey` to its page component (all 10 tools + `FallbackPage` fallback)
    - Read `toolId = window.__TOOL_ID__ ?? "unknown"` and render `PAGE_MAP[toolId] ?? FallbackPage`
    - Wrap with MUI `ThemeProvider` using `useVsCodeTheme()` to select dark/light palette
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 9.1, 9.2_
  - [ ]* 6.5 Write property test for React PAGE_MAP coverage
    - **Property 6: React Router Maps All Catalogue Keys**
    - **Validates: Requirements 4.1, 4.3**
  - [ ]* 6.6 Write property test for fallback for unrecognized tool identifier
    - **Property 7: Fallback for Unrecognized Tool Identifier**
    - **Validates: Requirements 4.4**

- [x] 7. Nonce generation and uniqueness
  - [x] 7.1 Add a `generateNonce()` utility function (in `getWebviewContent.ts` or a shared util) using `crypto.randomBytes` or `crypto.getRandomValues`
    - _Requirements: 5.1_
  - [ ]* 7.2 Write property test for nonce uniqueness across renders
    - **Property 8: Nonce Uniqueness Across Renders**
    - **Validates: Requirements 5.1**

- [x] 8. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use **fast-check** with a minimum of 100 iterations each
- Each property test must include the comment tag: `// Feature: devtools-vscode-extension, Property <N>: <property_text>`
- Unit tests and property tests are complementary — both are needed for full coverage
