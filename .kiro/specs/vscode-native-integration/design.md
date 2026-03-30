# Design Document: VS Code Native Integration

## Overview

This feature adds Explorer context menu commands to the Dev Tools Suite extension, allowing users to right-click files in the VS Code file tree and send their content directly to the appropriate tool panel. The integration bridges the Extension Host (Node.js) and the Webview (React) using VS Code's `postMessage` API with a readiness handshake to handle the race condition between panel creation and React mount.

The five tools receiving context menu integration are: Diff Checker, Certificate Inspector, JWT Decoder, Formatter, and Base64 Encoder.

## Architecture

The flow from user action to populated tool UI has four stages:

```
User right-clicks file in Explorer
        │
        ▼
[Extension Host]
contextMenuCommands.ts
  1. Read file via vscode.workspace.fs
  2. Call panelManager.openOrReveal(tool, extensionUri)
  3. Call panelManager.sendMessage(toolId, message)
        │
        ▼
[PanelManager]
  - If panel already open and ready → webview.postMessage(message) immediately
  - If panel just created → enqueue message in pendingMessages Map
        │
        ▼
[Webview — React]
  On mount: vscode.postMessage({ command: 'webview.ready' })
        │
        ▼
[PanelManager — onDidReceiveMessage handler]
  Receives 'webview.ready' → flushes pendingMessages for that panel
        │
        ▼
[Webview — React]
  window.addEventListener('message', handler) receives the payload
  → populates input state
```

### Sequence Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant EH as Extension Host
    participant PM as PanelManager
    participant WV as Webview (React)

    U->>EH: Right-click → "Diff Checker: Add to Left"
    EH->>EH: Read file content
    EH->>PM: openOrReveal(diffChecker)
    PM->>WV: createWebviewPanel (new panel)
    EH->>PM: sendMessage(diffChecker, {command: diffChecker.setLeft, ...})
    PM->>PM: enqueue message (panel not ready yet)
    WV->>WV: React mounts
    WV->>PM: postMessage({command: webview.ready})
    PM->>WV: postMessage(pending message)
    WV->>WV: handler sets leftText state
```

## Components and Interfaces

### New File: `my-extension/src/contextMenuCommands.ts`

Registers all Explorer context menu commands. Responsible for:
- Reading file content via `vscode.workspace.fs.readFile`
- Detecting diff mode from file extension
- Managing the diff side toggle state (`left → right → reset`)
- Calling `panelManager.openOrReveal` then `panelManager.sendMessage`
- Displaying error/warning notifications on read failure

```typescript
export function registerContextMenuCommands(
  context: vscode.ExtensionContext,
  panelManager: PanelManager
): void
```

Commands registered:
| Command ID | Title | When clause |
|---|---|---|
| `devtools.ctx.diffAddLeft` | `Diff Checker: Add to Left` | `resourceScheme == file` |
| `devtools.ctx.diffAddRight` | `Diff Checker: Add to Right` | `resourceScheme == file && devtools.diffSide == right` |
| `devtools.ctx.inspectCert` | `Inspect Certificate` | `resourceScheme == file && resourceExtname =~ /\.(pem\|crt\|cer\|cert)$/` |
| `devtools.ctx.decodeJwt` | `Decode JWT` | `resourceScheme == file && resourceExtname =~ /\.(jwt\|token\|json)$/` |
| `devtools.ctx.openFormatter` | `Open in Formatter` | `resourceScheme == file && resourceExtname =~ /\.(json\|xml\|yaml\|yml\|txt)$/` |
| `devtools.ctx.openBase64` | `Open in Base64 Encoder` | `resourceScheme == file` |

### Modified File: `my-extension/src/PanelManager.ts`

Adds two responsibilities:
1. `sendMessage(toolId: string, message: WebviewMessage): void` — posts immediately if the panel is ready, otherwise enqueues.
2. Pending message queue: `private pendingMessages = new Map<string, WebviewMessage>()` and `private readyPanels = new Set<string>()`.
3. `onDidReceiveMessage` handler per panel that listens for `webview.ready` and flushes the queue.

### Modified File: `my-extension/package.json`

Adds:
- New command entries for all six context menu command IDs
- `menus.explorer/context` contributions with `when` clauses and `group: "devtools@1"` through `"devtools@6"`
- A `setContext` key `devtools.diffSide` used to toggle the diff label

### Modified File: `my-extension/src/extension.ts`

Calls `registerContextMenuCommands(context, panelManager)` after the existing tool command loop.

### Modified React Pages

Each affected page adds a `useEffect` on mount that:
1. Sends `vscode.postMessage({ command: 'webview.ready' })` once.
2. Registers a `window.addEventListener('message', handler)` for its tool-specific commands.
3. Returns a cleanup that calls `window.removeEventListener`.

Affected pages: `DiffCheckerPage`, `CertInspectorPage`, `JwtDecoderPage`, `FormatterPage`, `Base64Page`.

## Data Models

### postMessage Protocol — Message Type Definitions

All messages flowing from Extension Host → Webview:

```typescript
// Shared base
interface BaseMessage {
  command: string;
}

// Diff Checker
type DiffMode = 'text' | 'json' | 'xml' | 'yaml' | 'properties';

interface DiffSetLeftMessage extends BaseMessage {
  command: 'diffChecker.setLeft';
  content: string;
  mode?: DiffMode;
}

interface DiffSetRightMessage extends BaseMessage {
  command: 'diffChecker.setRight';
  content: string;
  mode?: DiffMode;
}

// Certificate Inspector
interface CertSetInputMessage extends BaseMessage {
  command: 'certInspector.setInput';
  content: string;
}

// JWT Decoder
interface JwtSetInputMessage extends BaseMessage {
  command: 'jwtDecoder.setInput';
  content: string;
}

// Formatter
interface FormatterSetInputMessage extends BaseMessage {
  command: 'formatter.setInput';
  content: string;
  fileExtension: string; // e.g. 'json', 'xml', 'yaml'
}

// Base64
interface Base64SetInputMessage extends BaseMessage {
  command: 'base64.setInput';
  content: string;
}

// Union type for all inbound messages
type WebviewMessage =
  | DiffSetLeftMessage
  | DiffSetRightMessage
  | CertSetInputMessage
  | JwtSetInputMessage
  | FormatterSetInputMessage
  | Base64SetInputMessage;
```

Messages flowing from Webview → Extension Host:

```typescript
interface WebviewReadyMessage {
  command: 'webview.ready';
}
```

### Diff Side State Machine

The Extension Host tracks which diff side to populate next using a VS Code context key (`devtools.diffSide`) and a module-level variable in `contextMenuCommands.ts`.

```
States: 'left' | 'right'
Initial state: 'left'

Transitions:
  'left'  --[user sends file to left]-->  'right'
  'right' --[user sends file to right]--> 'left'   (reset)

Context key update:
  After each transition, call:
    vscode.commands.executeCommand('setContext', 'devtools.diffSide', newState)

This drives the package.json `when` clause so the correct command label appears.
```

The two commands `devtools.ctx.diffAddLeft` and `devtools.ctx.diffAddRight` are both always registered, but only one is visible at a time via `when` clauses:
- `devtools.ctx.diffAddLeft` is visible when `devtools.diffSide != right`
- `devtools.ctx.diffAddRight` is visible when `devtools.diffSide == right`

### Multi-file Selection (Requirement 1.11 — Compare in Diff Checker)

When the user selects exactly 2 files in the Explorer and right-clicks, VS Code passes both URIs to the command handler. The command `devtools.ctx.diffCompare` is registered and its `when` clause uses `listMultiSelection`. The handler reads both files and sends `setLeft` then `setRight` in sequence, bypassing the toggle state machine.

```typescript
// Handler signature for multi-select
async function diffCompareCommand(
  uri: vscode.Uri,           // first selected file
  allUris: vscode.Uri[]      // all selected files
): Promise<void>
```

### File Extension → DiffMode Mapping

```typescript
const EXT_TO_DIFF_MODE: Record<string, DiffMode> = {
  json: 'json',
  xml: 'xml', xsd: 'xml', xsl: 'xml', svg: 'xml', pom: 'xml',
  yaml: 'yaml', yml: 'yaml',
  properties: 'properties', cfg: 'properties', ini: 'properties',
  conf: 'properties', env: 'properties',
};
```

### File Extension → Formatter Tab Mapping

```typescript
// tab index matches the Tabs order in FormatterPage: 0=JSON, 1=XML, 2=Compress
const EXT_TO_FORMATTER_TAB: Record<string, number> = {
  json: 0, yaml: 0, yml: 0,
  xml: 1,
  txt: 0, // default to JSON tab
};
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Message payload preserves file content

*For any* file content string and any supported tool command (setLeft, setRight, certInspector.setInput, jwtDecoder.setInput, formatter.setInput, base64.setInput), the `content` field of the postMessage sent by the Extension Host must equal the file content that was read from disk (trimmed for JWT, verbatim for all others).

**Validates: Requirements 1.3, 1.6, 2.3, 3.3, 3.4, 4.3, 5.3**

### Property 2: Webview message handler updates correct state

*For any* valid inbound message with a known command, the React component's state after handling the message must reflect the content from that message in the correct field (leftText for setLeft, rightText for setRight, input for certInspector/jwtDecoder/base64, jsonInput/xmlInput for formatter based on extension).

**Validates: Requirements 1.4, 1.7, 2.4, 3.5, 4.4, 5.4**

### Property 3: Diff side state machine toggles correctly

*For any* sequence of "add to left" and "add to right" invocations, the `devtools.diffSide` context key must follow the state machine: starting at `left`, each successful send to left transitions to `right`, each successful send to right transitions back to `left`.

**Validates: Requirements 1.5, 1.8**

### Property 4: File extension maps to correct diff mode

*For any* file extension in the known set (`json`, `xml`, `xsd`, `yaml`, `yml`, `properties`, `cfg`, `ini`, `conf`, `env`), the `detectDiffMode` function must return the expected `DiffMode` value. For any extension not in the known set, it must return `undefined`.

**Validates: Requirements 1.10**

### Property 5: Formatter tab selection matches file extension

*For any* `formatter.setInput` message, the tab index selected by the Webview handler must match the extension-to-tab mapping: `.json`/`.yaml`/`.yml` → tab 0 (JSON), `.xml` → tab 1 (XML).

**Validates: Requirements 4.5, 4.6**

### Property 6: Unknown commands are silently ignored

*For any* message event whose `command` field is not one of the recognised commands for a given tool page, the handler must not throw an error and the component state must remain unchanged.

**Validates: Requirements 6.3**

### Property 7: Pending messages are delivered after webview.ready handshake

*For any* message enqueued before the Webview signals readiness, after the Webview sends `{ command: "webview.ready" }`, the PanelManager must deliver exactly that pending message to the Webview and clear the queue for that panel.

**Validates: Requirements 6.5, 6.7**

### Property 8: Read errors suppress postMessage

*For any* file URI that causes `vscode.workspace.fs.readFile` to throw, the command handler must not call `panelManager.sendMessage` and must call `vscode.window.showErrorMessage` exactly once.

**Validates: Requirements 1.9, 2.6, 3.6, 4.7, 5.6**

## Error Handling

**File read failures**: All command handlers wrap `vscode.workspace.fs.readFile` in a try/catch. On failure, `vscode.window.showErrorMessage` is called with a descriptive message including the filename and error reason. No `sendMessage` call is made.

**Large files (Base64)**: Files exceeding 1 MB trigger `vscode.window.showWarningMessage` but the content is still sent. The size check happens after the read succeeds.

**Invalid PEM content (Certificate Inspector)**: The Extension Host does not validate PEM structure. It sends whatever content was read. The existing parse error UI in `CertInspectorPage` handles the display.

**Panel creation failure**: `PanelManager.openOrReveal` already wraps `createWebviewPanel` in a try/catch and shows an error message. `sendMessage` is a no-op if the panel does not exist in the map.

**Unrecognised postMessage commands**: Each Webview handler uses a `switch` statement with a default no-op branch, satisfying requirement 6.3.

**Webview.ready never fires**: If the Webview crashes before sending `webview.ready`, the pending message stays in the queue indefinitely. The queue is cleared when the panel is disposed via `onDidDispose`.

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required. Unit tests cover specific examples and integration points; property tests verify universal correctness across generated inputs.

### Unit Tests

- Command handler integration: given a mock `vscode.workspace.fs` and `PanelManager`, verify that each command reads the correct file and calls `sendMessage` with the right command string.
- Error path: given a mock that throws, verify `showErrorMessage` is called and `sendMessage` is not.
- `webview.ready` handshake: verify that a message enqueued before ready is delivered exactly once after ready fires.
- Listener cleanup: verify that after component unmount, subsequent message events do not update state.
- Large file warning: verify that content > 1 MB triggers `showWarningMessage` but still calls `sendMessage`.

### Property-Based Tests

Use **fast-check** (TypeScript) for the Extension Host tests and **@fast-check/vitest** for the React Webview tests. Each property test runs a minimum of **100 iterations**.

**Property 1 — Message payload preserves file content**
```
// Feature: vscode-native-integration, Property 1: message payload preserves file content
fc.assert(fc.asyncProperty(fc.string(), async (content) => {
  const msg = buildDiffSetLeftMessage(content, undefined);
  expect(msg.content).toBe(content);
}), { numRuns: 100 });
```

**Property 2 — Webview message handler updates correct state**
```
// Feature: vscode-native-integration, Property 2: webview message handler updates correct state
fc.assert(fc.property(fc.string(), (content) => {
  const { result } = renderHook(() => useDiffCheckerMessageHandler());
  act(() => window.dispatchEvent(new MessageEvent('message', { data: { command: 'diffChecker.setLeft', content } })));
  expect(result.current.leftText).toBe(content);
}), { numRuns: 100 });
```

**Property 3 — Diff side state machine toggles correctly**
```
// Feature: vscode-native-integration, Property 3: diff side state machine toggles correctly
fc.assert(fc.property(fc.nat({ max: 20 }), (n) => {
  const sm = createDiffSideStateMachine();
  for (let i = 0; i < n; i++) {
    const side = sm.currentSide();
    sm.advance();
    expect(sm.currentSide()).toBe(side === 'left' ? 'right' : 'left');
  }
}), { numRuns: 100 });
```

**Property 4 — File extension maps to correct diff mode**
```
// Feature: vscode-native-integration, Property 4: file extension maps to correct diff mode
const knownMappings = [['json','json'],['yaml','yaml'],['yml','yaml'],['xml','xml'],['properties','properties'],...];
fc.assert(fc.property(fc.constantFrom(...knownMappings), ([ext, expected]) => {
  expect(detectDiffMode(ext)).toBe(expected);
}), { numRuns: 100 });
```

**Property 5 — Formatter tab selection matches file extension**
```
// Feature: vscode-native-integration, Property 5: formatter tab selection matches file extension
fc.assert(fc.property(fc.constantFrom('json','yaml','yml','xml'), (ext) => {
  const tab = getFormatterTabForExtension(ext);
  expect(tab).toBe(ext === 'xml' ? 1 : 0);
}), { numRuns: 100 });
```

**Property 6 — Unknown commands are silently ignored**
```
// Feature: vscode-native-integration, Property 6: unknown commands are silently ignored
const knownCommands = ['diffChecker.setLeft','diffChecker.setRight','certInspector.setInput',...];
fc.assert(fc.property(fc.string().filter(s => !knownCommands.includes(s)), (cmd) => {
  const { result } = renderHook(() => useDiffCheckerMessageHandler());
  const before = { ...result.current };
  expect(() => act(() => window.dispatchEvent(new MessageEvent('message', { data: { command: cmd } })))).not.toThrow();
  expect(result.current).toEqual(before);
}), { numRuns: 100 });
```

**Property 7 — Pending messages delivered after webview.ready**
```
// Feature: vscode-native-integration, Property 7: pending messages delivered after webview.ready
fc.assert(fc.property(fc.string(), fc.string(), (toolId, content) => {
  const pm = new PanelManager();
  const mockPanel = createMockPanel();
  pm.registerPanel(toolId, mockPanel);
  const msg = { command: 'base64.setInput', content };
  pm.sendMessage(toolId, msg);
  expect(mockPanel.postMessageCalls).toHaveLength(0); // not yet ready
  pm.handleWebviewMessage(toolId, { command: 'webview.ready' });
  expect(mockPanel.postMessageCalls).toHaveLength(1);
  expect(mockPanel.postMessageCalls[0]).toEqual(msg);
}), { numRuns: 100 });
```

**Property 8 — Read errors suppress postMessage**
```
// Feature: vscode-native-integration, Property 8: read errors suppress postMessage
fc.assert(fc.asyncProperty(fc.string(), async (errorMessage) => {
  const mockFs = { readFile: jest.fn().mockRejectedValue(new Error(errorMessage)) };
  const mockPm = { sendMessage: jest.fn() };
  const mockNotify = jest.fn();
  await handleBase64Command(fakeUri, mockFs, mockPm, mockNotify);
  expect(mockPm.sendMessage).not.toHaveBeenCalled();
  expect(mockNotify).toHaveBeenCalledTimes(1);
}), { numRuns: 100 });
```
