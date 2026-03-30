# Implementation Plan: VS Code Native Integration

## Overview

Implement Explorer context menu commands that send file content to Dev Tools webview panels via a postMessage handshake. The work spans the Extension Host (TypeScript), PanelManager, package.json contributions, and five React pages.

## Tasks

- [x] 1. Add message type definitions
  - Create `my-extension/src/types/webviewMessages.ts` with all inbound message interfaces (`DiffSetLeftMessage`, `DiffSetRightMessage`, `CertSetInputMessage`, `JwtSetInputMessage`, `FormatterSetInputMessage`, `Base64SetInputMessage`), the `WebviewMessage` union type, and the outbound `WebviewReadyMessage` interface
  - Export `DiffMode` type and `EXT_TO_DIFF_MODE` / `EXT_TO_FORMATTER_TAB` lookup maps from this file so they can be shared between Extension Host and tests
  - _Requirements: 1.3, 1.6, 1.10, 2.3, 3.4, 4.3, 5.3, 6.2_

- [x] 2. Update PanelManager with sendMessage and webview.ready handshake
  - [x] 2.1 Add pending message queue and ready-panel tracking to `PanelManager.ts`
    - Add `private pendingMessages = new Map<string, WebviewMessage>()` and `private readyPanels = new Set<string>()`
    - Add `sendMessage(toolId: string, message: WebviewMessage): void` — posts immediately if panel is in `readyPanels`, otherwise enqueues in `pendingMessages`
    - In `openOrReveal`, register an `onDidReceiveMessage` handler that listens for `{ command: 'webview.ready' }`, marks the panel ready, flushes any pending message for that `toolId`, then clears the queue entry
    - In `onDidDispose`, remove the `toolId` from both `pendingMessages` and `readyPanels`
    - _Requirements: 6.5, 6.7_

  - [ ]* 2.2 Write property test for pending message delivery (Property 7)
    - **Property 7: Pending messages are delivered after webview.ready handshake**
    - **Validates: Requirements 6.5, 6.7**
    - Use fast-check: for any `toolId` string and any `WebviewMessage`, enqueue via `sendMessage` before ready, then simulate `webview.ready` — assert `postMessage` called exactly once with the original message and queue is cleared

- [x] 3. Create `contextMenuCommands.ts` with all 6 commands
  - [x] 3.1 Scaffold `my-extension/src/contextMenuCommands.ts` with `registerContextMenuCommands(context, panelManager)` export
    - Import `WebviewMessage`, `DiffMode`, `EXT_TO_DIFF_MODE`, `EXT_TO_FORMATTER_TAB` from `./types/webviewMessages`
    - Declare module-level `let diffSide: 'left' | 'right' = 'left'` and a `detectDiffMode(ext: string): DiffMode | undefined` helper using `EXT_TO_DIFF_MODE`
    - _Requirements: 1.5, 1.8, 1.10_

  - [x] 3.2 Implement `devtools.ctx.diffAddLeft` and `devtools.ctx.diffAddRight` commands
    - Read file via `vscode.workspace.fs.readFile`; on error call `vscode.window.showErrorMessage` and return without calling `sendMessage`
    - Build `DiffSetLeftMessage` / `DiffSetRightMessage` with auto-detected `mode`
    - After successful send, toggle `diffSide` and call `vscode.commands.executeCommand('setContext', 'devtools.diffSide', newSide)`
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 1.9, 1.10_

  - [x] 3.3 Implement `devtools.ctx.diffCompare` multi-file command
    - Handler signature: `async (uri: vscode.Uri, allUris: vscode.Uri[]) => void`
    - Read both files; send `setLeft` then `setRight` in sequence; bypass the `diffSide` toggle
    - _Requirements: 1.11_

  - [x] 3.4 Implement `devtools.ctx.inspectCert`, `devtools.ctx.decodeJwt`, `devtools.ctx.openFormatter`, `devtools.ctx.openBase64` commands
    - Each reads the file, builds the appropriate typed message, calls `panelManager.openOrReveal` then `panelManager.sendMessage`
    - JWT handler trims whitespace before sending (`content.trim()`)
    - Base64 handler checks file size > 1 MB and calls `vscode.window.showWarningMessage` before (still) sending
    - All handlers wrap reads in try/catch and call `showErrorMessage` on failure without calling `sendMessage`
    - _Requirements: 2.1, 2.2, 2.3, 2.6, 3.1, 3.2, 3.3, 3.6, 4.1, 4.2, 4.3, 4.7, 5.1, 5.2, 5.3, 5.5, 5.6_

  - [ ]* 3.5 Write property test for read-error suppression (Property 8)
    - **Property 8: Read errors suppress postMessage**
    - **Validates: Requirements 1.9, 2.6, 3.6, 4.7, 5.6**
    - Use fast-check + mock `vscode.workspace.fs`: for any error message string, assert `sendMessage` is never called and `showErrorMessage` is called exactly once

  - [ ]* 3.6 Write property test for diff side state machine (Property 3)
    - **Property 3: Diff side state machine toggles correctly**
    - **Validates: Requirements 1.5, 1.8**
    - Extract `createDiffSideStateMachine()` pure helper; use fast-check `fc.nat({ max: 20 })` to drive N advances and assert each transition flips `left ↔ right`

  - [ ]* 3.7 Write property test for file extension → diff mode mapping (Property 4)
    - **Property 4: File extension maps to correct diff mode**
    - **Validates: Requirements 1.10**
    - Use fast-check `fc.constantFrom` over known extension/mode pairs; assert `detectDiffMode(ext) === expected`; also assert unknown extensions return `undefined`

  - [ ]* 3.8 Write property test for message payload content fidelity (Property 1)
    - **Property 1: Message payload preserves file content**
    - **Validates: Requirements 1.3, 1.6, 2.3, 3.3, 3.4, 4.3, 5.3**
    - Use fast-check `fc.string()`: for any content string, assert that the built message's `content` field equals the input verbatim (and trimmed for JWT)

- [x] 4. Update `package.json` with new command IDs and context menu contributions
  - Add 7 new entries to `contributes.commands`: `devtools.ctx.diffAddLeft`, `devtools.ctx.diffAddRight`, `devtools.ctx.diffCompare`, `devtools.ctx.inspectCert`, `devtools.ctx.decodeJwt`, `devtools.ctx.openFormatter`, `devtools.ctx.openBase64`
  - Add `contributes.menus.explorer/context` array with `when` clauses and `group: "devtools@N"` ordering:
    - `diffAddLeft`: `when: "resourceScheme == file && devtools.diffSide != right"`
    - `diffAddRight`: `when: "resourceScheme == file && devtools.diffSide == right"`
    - `diffCompare`: `when: "resourceScheme == file && listMultiSelection"`
    - `inspectCert`: `when: "resourceScheme == file && resourceExtname =~ /\\.(pem|crt|cer|cert)$/"`
    - `decodeJwt`: `when: "resourceScheme == file && resourceExtname =~ /\\.(jwt|token|json)$/"`
    - `openFormatter`: `when: "resourceScheme == file && resourceExtname =~ /\\.(json|xml|yaml|yml|txt)$/"`
    - `openBase64`: `when: "resourceScheme == file"`
  - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 5. Wire up context menu commands in `extension.ts`
  - Import `registerContextMenuCommands` from `./contextMenuCommands`
  - Call `registerContextMenuCommands(context, panelManager)` after the existing tool command loop
  - _Requirements: 7.1_

- [x] 6. Update React pages with message listeners and webview.ready signal
  - [x] 6.1 Update `DiffCheckerPage.tsx`
    - In a `useEffect` with empty deps: send `vscode.postMessage({ command: 'webview.ready' })` once on mount
    - Register `window.addEventListener('message', handler)` where handler switches on `event.data.command`: `diffChecker.setLeft` → set left state + optional mode, `diffChecker.setRight` → set right state + optional mode
    - Return cleanup calling `window.removeEventListener`
    - _Requirements: 1.4, 1.7, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ]* 6.2 Write property test for DiffCheckerPage message handler (Property 2)
    - **Property 2: Webview message handler updates correct state**
    - **Validates: Requirements 1.4, 1.7**
    - Use `@fast-check/vitest` + `renderHook`: for any content string, dispatch `diffChecker.setLeft` and assert `leftText === content`; dispatch `diffChecker.setRight` and assert `rightText === content`

  - [x] 6.3 Update `CertInspectorPage.tsx`
    - Same `useEffect` pattern: send `webview.ready` on mount, listen for `certInspector.setInput` → set input state and trigger inspect action
    - Return cleanup
    - _Requirements: 2.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 6.4 Update `JwtDecoderPage.tsx`
    - Same pattern: send `webview.ready`, listen for `jwtDecoder.setInput` → set input state and trigger decode action
    - Return cleanup
    - _Requirements: 3.5, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 6.5 Update `FormatterPage.tsx`
    - Same pattern: send `webview.ready`, listen for `formatter.setInput` → set input state in the correct tab field and switch active tab based on `fileExtension` using `EXT_TO_FORMATTER_TAB`
    - Return cleanup
    - _Requirements: 4.4, 4.5, 4.6, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ]* 6.6 Write property test for FormatterPage tab selection (Property 5)
    - **Property 5: Formatter tab selection matches file extension**
    - **Validates: Requirements 4.5, 4.6**
    - Use `@fast-check/vitest` + `fc.constantFrom('json','yaml','yml','xml')`: dispatch `formatter.setInput` with each extension and assert the active tab index matches `EXT_TO_FORMATTER_TAB`

  - [x] 6.7 Update `Base64Page.tsx`
    - Same pattern: send `webview.ready`, listen for `base64.setInput` → set encode input state
    - Return cleanup
    - _Requirements: 5.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ]* 6.8 Write property test for unknown command handling (Property 6)
    - **Property 6: Unknown commands are silently ignored**
    - **Validates: Requirements 6.3**
    - Use `@fast-check/vitest`: for any string not in the known command set, dispatch a message event and assert no state change and no thrown error (test against DiffCheckerPage as representative)

- [x] 7. Checkpoint — compile and verify no TypeScript errors
  - Run `npm run compile` in `my-extension/` and confirm zero TypeScript errors across `extension.ts`, `PanelManager.ts`, `contextMenuCommands.ts`, and `types/webviewMessages.ts`
  - Run `tsc --noEmit` in `my-extension/webview-ui/` and confirm zero errors in all five updated React pages
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Rebuild webview-ui and repackage .vsix
  - Run `npm run build:webview` in `my-extension/` to produce a fresh `webview-ui/dist/`
  - Run `npm run package` in `my-extension/` to compile the Extension Host and produce a new `.vsix`
  - Verify the `.vsix` installs cleanly in VS Code and the context menu commands appear on right-click in the Explorer

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use **fast-check** (Extension Host) and **@fast-check/vitest** (React pages), minimum 100 iterations each
- The `webview.ready` handshake (tasks 2.1 and 6.1–6.7) is the critical path — all context menu commands depend on it
- `EXT_TO_DIFF_MODE` and `EXT_TO_FORMATTER_TAB` are defined once in `types/webviewMessages.ts` and imported everywhere to avoid drift
