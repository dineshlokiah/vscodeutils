# Design Document: DevTools VS Code Extension

## Overview

This extension packages 10 existing client-side React + MUI developer tool pages into a VS Code extension. The tools are already built; this design covers how they are wired into VS Code's extension API — specifically the Activity Bar sidebar, per-tool WebviewPanels, Command Palette commands, and the React app's routing and theming inside the webview.

The core architectural principle is a **single tool catalogue** as the source of truth. Every surface (sidebar tree-view, command palette commands, panel creation, React router) derives its data from this catalogue, so adding an 11th tool is a one-line catalogue change.

### Key Design Decisions

- **Per-tool WebviewPanel** (not WebviewView) so each tool gets full editor-area width — critical for Diff Checker and Formatter.
- **Singleton panels per tool**: if a panel is already open, reveal it rather than creating a duplicate.
- **Tool identifier embedded in HTML** at panel creation time; the React app reads it on startup to route to the correct page — no postMessage handshake needed.
- **Asset filenames parsed from the React build's `index.html`** so hashed filenames are always correct after a rebuild.
- **CSP with per-render nonce** for script security; `unsafe-inline` for styles to support MUI's runtime CSS injection.
- **VS Code theme class detection** via `MutationObserver` on `document.body` for live theme switching.

---

## Architecture

```mermaid
graph TD
    subgraph VS Code Host
        A[Activity Bar Sidebar\nDevToolsTreeProvider] -->|click| B[PanelManager]
        C[Command Palette\ndevtools.*] --> B
        B --> D[ToolPanel per tool\nvscode.WebviewPanel]
    end

    subgraph Webview Sandbox
        D -->|HTML with toolId + assets| E[React App\nApp.tsx]
        E -->|reads window.__TOOL_ID__| F[Router]
        F --> G[Tool Page Component]
        H[MutationObserver\nbody class] --> I[MUI ThemeProvider]
    end

    subgraph Build Output
        J[webview-ui/dist/index.html] -->|parse asset filenames| B
        J --> K[hashed JS/CSS bundles]
        K -->|webview.asWebviewUri| D
    end

    subgraph Source of Truth
        L[toolCatalogue.ts] --> A
        L --> C
        L --> B
        L --> F
    end
```

### Component Responsibilities

| Component | Location | Responsibility |
|---|---|---|
| `toolCatalogue.ts` | `src/` | Single source of truth for all tool metadata |
| `extension.ts` | `src/` | Activation: registers commands + tree provider |
| `DevToolsTreeProvider` | `src/` | Sidebar tree-view, implements `TreeDataProvider` |
| `PanelManager` | `src/` | Creates/reveals singleton `WebviewPanel` per tool |
| `getWebviewContent()` | `src/` | Generates HTML: parses build output, injects nonce + toolId |
| `App.tsx` | `webview-ui/src/pages/` | React entry: reads `window.__TOOL_ID__`, routes to page |
| `ThemeProvider wrapper` | `webview-ui/src/` | Detects VS Code body class, applies MUI dark/light theme |

---

## Components and Interfaces

### Tool Catalogue

```typescript
// src/toolCatalogue.ts
export interface ToolEntry {
  id: string;           // e.g. "base64"
  commandId: string;    // e.g. "devtools.base64"
  displayName: string;  // e.g. "Base64 Encoder/Decoder"
  icon: string;         // ThemeIcon id or codicon name
  routeKey: string;     // key the React router uses, e.g. "base64"
}

export const TOOL_CATALOGUE: ToolEntry[] = [
  { id: "base64",           commandId: "devtools.base64",           displayName: "Base64 Encoder/Decoder",      icon: "symbol-string",   routeKey: "base64" },
  { id: "jwtDecoder",       commandId: "devtools.jwtDecoder",       displayName: "JWT Decoder",                 icon: "key",             routeKey: "jwtDecoder" },
  { id: "formatter",        commandId: "devtools.formatter",        displayName: "Formatter",                   icon: "json",            routeKey: "formatter" },
  { id: "diffChecker",      commandId: "devtools.diffChecker",      displayName: "Diff Checker",                icon: "diff",            routeKey: "diffChecker" },
  { id: "queryParser",      commandId: "devtools.queryParser",      displayName: "Query Parser (JQ)",           icon: "search",          routeKey: "queryParser" },
  { id: "regexTester",      commandId: "devtools.regexTester",      displayName: "Regex Tester",                icon: "regex",           routeKey: "regexTester" },
  { id: "sqlFormatter",     commandId: "devtools.sqlFormatter",     displayName: "SQL Formatter",               icon: "database",        routeKey: "sqlFormatter" },
  { id: "tokenExpiry",      commandId: "devtools.tokenExpiry",      displayName: "Token Expiry Calculator",     icon: "clock",           routeKey: "tokenExpiry" },
  { id: "certInspector",    commandId: "devtools.certInspector",    displayName: "Certificate Inspector",       icon: "shield",          routeKey: "certInspector" },
  { id: "yamlLinter",       commandId: "devtools.yamlLinter",       displayName: "YAML Linter & Converter",     icon: "symbol-misc",     routeKey: "yamlLinter" },
];
```

### PanelManager

```typescript
// src/PanelManager.ts
export class PanelManager {
  // Map from toolId -> active WebviewPanel
  private panels = new Map<string, vscode.WebviewPanel>();

  openOrReveal(tool: ToolEntry, extensionUri: vscode.Uri): void;
  private createPanel(tool: ToolEntry, extensionUri: vscode.Uri): vscode.WebviewPanel;
  private onPanelDisposed(toolId: string): void;
}
```

### DevToolsTreeProvider

```typescript
// src/DevToolsTreeProvider.ts
export class DevToolsTreeProvider implements vscode.TreeDataProvider<ToolEntry> {
  getTreeItem(entry: ToolEntry): vscode.TreeItem;
  getChildren(): ToolEntry[];  // returns TOOL_CATALOGUE flat list
}
```

### getWebviewContent

```typescript
// src/getWebviewContent.ts
export function getWebviewContent(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  toolId: string,
  nonce: string
): string;
```

Internally:
1. Reads `webview-ui/dist/index.html`
2. Extracts hashed JS and CSS filenames via regex
3. Converts paths to `webview.asWebviewUri()`
4. Returns full HTML string with CSP meta tag, `window.__TOOL_ID__` assignment, and asset tags

### React App Entry (App.tsx)

```typescript
// Reads tool identifier injected by extension
declare const window: Window & { __TOOL_ID__?: string };

const toolId = window.__TOOL_ID__ ?? "unknown";

// Routes to correct page component
const PAGE_MAP: Record<string, React.ComponentType> = {
  base64: Base64Page,
  jwtDecoder: JwtDecoderPage,
  formatter: FormatterPage,
  diffChecker: DiffCheckerPage,
  queryParser: QueryParserPage,
  regexTester: RegexTesterPage,
  sqlFormatter: SqlFormatterPage,
  tokenExpiry: TokenExpiryPage,
  certInspector: CertInspectorPage,
  yamlLinter: YamlLinterPage,
};

const PageComponent = PAGE_MAP[toolId] ?? FallbackPage;
```

### Theme Detection

```typescript
// webview-ui/src/useVsCodeTheme.ts
function getTheme(): "dark" | "light" {
  const cls = document.body.className;
  return cls.includes("vscode-dark") || cls.includes("vscode-high-contrast")
    ? "dark"
    : "light";
}

export function useVsCodeTheme(): "dark" | "light" {
  const [theme, setTheme] = useState(getTheme);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(getTheme()));
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return theme;
}
```

---

## Data Models

### ToolEntry (runtime)

```typescript
interface ToolEntry {
  id: string;          // unique snake-case identifier
  commandId: string;   // VS Code command id: "devtools.<id>"
  displayName: string; // shown in sidebar and panel title
  icon: string;        // VS Code codicon name
  routeKey: string;    // key used by React PAGE_MAP
}
```

### Panel State (in-memory, PanelManager)

```typescript
// Not persisted — reconstructed on each VS Code session
Map<toolId: string, panel: vscode.WebviewPanel>
```

### Webview HTML Contract

The extension and React app communicate via a single HTML-embedded global:

```html
<script nonce="{nonce}">window.__TOOL_ID__ = "{toolId}";</script>
```

No `postMessage` protocol is needed for routing. Theme is read directly from `document.body.className` (set by VS Code).

### package.json Contributions (generated from catalogue)

```jsonc
{
  "contributes": {
    "viewsContainers": {
      "activitybar": [{
        "id": "devtools-sidebar",
        "title": "Dev Tools",
        "icon": "$(tools)"
      }]
    },
    "views": {
      "devtools-sidebar": [{
        "id": "devtools.toolList",
        "name": "Tools",
        "type": "tree"
      }]
    },
    "commands": [
      // one entry per tool: { "command": "devtools.<id>", "title": "Dev Tools: Open <displayName>" }
      { "command": "devtools.openHub", "title": "Dev Tools: Open Hub" }
    ],
    "activationEvents": [
      // "onCommand:devtools.<id>" for each tool + "onView:devtools.toolList"
    ]
  }
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Catalogue Entry Completeness

*For any* entry in the tool catalogue, all required fields (`id`, `commandId`, `displayName`, `icon`, `routeKey`) must be non-empty strings, and `commandId` must equal `"devtools." + id`.

**Validates: Requirements 7.1**

---

### Property 2: Tree Provider Reflects Catalogue

*For any* tool catalogue, the `DevToolsTreeProvider.getChildren()` result must have the same length as the catalogue, and each tree item's label must equal the corresponding catalogue entry's `displayName`.

**Validates: Requirements 1.2, 7.2**

---

### Property 3: Singleton Panel Invariant

*For any* tool, calling `PanelManager.openOrReveal()` twice in succession must result in exactly one panel existing in the manager's internal map (no duplicate panels created).

**Validates: Requirements 1.4, 2.3**

---

### Property 4: Panel Created with Correct Configuration

*For any* tool in the catalogue, the `WebviewPanel` created by `PanelManager` must have `ViewColumn.One`, `retainContextWhenHidden: true`, and `enableScripts: true`.

**Validates: Requirements 2.1, 2.5, 2.6**

---

### Property 5: Tool Identifier Embedded in HTML

*For any* tool in the catalogue, the HTML string returned by `getWebviewContent()` must contain the substring `window.__TOOL_ID__ = "<toolId>"` where `<toolId>` matches the tool's `routeKey`.

**Validates: Requirements 2.2, 4.2**

---

### Property 6: React Router Maps All Catalogue Keys

*For any* `routeKey` present in the tool catalogue, the React `PAGE_MAP` must contain a corresponding entry that maps to a non-null component. Equivalently, the set of keys in `PAGE_MAP` must be a superset of all `routeKey` values in the catalogue.

**Validates: Requirements 4.1, 4.3**

---

### Property 7: Fallback for Unrecognized Tool Identifier (Edge Case)

*For any* string not present as a key in `PAGE_MAP`, the React `App` component must render the `FallbackPage` component rather than throwing or rendering nothing.

**Validates: Requirements 4.4**

---

### Property 8: Nonce Uniqueness Across Renders

*For any* two separate invocations of the nonce-generation function, the returned strings must be different (collision probability negligible with cryptographic randomness).

**Validates: Requirements 5.1**

---

### Property 9: CSP Meta Tag Correctness

*For any* tool and nonce, the HTML returned by `getWebviewContent()` must contain a `<meta http-equiv="Content-Security-Policy">` tag whose content includes `script-src 'nonce-<nonce>'` and `style-src 'unsafe-inline'`.

**Validates: Requirements 5.2, 5.3**

---

### Property 10: No Raw File URIs in Generated HTML

*For any* generated panel HTML, the string must not contain `file://` URIs — all asset paths must have been converted via `webview.asWebviewUri()` (producing `vscode-webview-resource:` or equivalent scheme).

**Validates: Requirements 5.4, 6.2**

---

### Property 11: Dynamic Asset Filename Extraction

*For any* valid `index.html` build output containing hashed JS and CSS filenames, the asset-extraction function must return the filenames present in that specific build output. Given two different build outputs with different hashes, the function must return different filenames for each.

**Validates: Requirements 6.1, 6.3**

---

### Property 12: Command Registration Completeness

*For any* tool in the catalogue, after `activate()` is called, a VS Code command with id `"devtools.<toolId>"` and title `"Dev Tools: Open <displayName>"` must be registered. The total number of registered devtools commands must equal the catalogue size plus one (for the hub command).

**Validates: Requirements 3.1, 3.2, 8.1, 8.2**

---

### Property 13: Theme Detection Correctness

*For any* VS Code body class string (`"vscode-dark"`, `"vscode-light"`, `"vscode-high-contrast"`), the `useVsCodeTheme` hook must return `"dark"` for dark/high-contrast classes and `"light"` for the light class. When the body class changes, the hook must update its return value to match the new class.

**Validates: Requirements 9.1, 9.2**

---

### Property 14: Panel Disposal Cleans Up Manager State

*For any* tool whose panel has been disposed (via `onDidDispose`), the `PanelManager`'s internal map must no longer contain an entry for that tool's id, so a subsequent `openOrReveal` creates a fresh panel.

**Validates: Requirements 2.4**

---

## Error Handling

### Missing Build Output (Requirement 6.4)

When `getWebviewContent()` cannot find the React build output at `webview-ui/dist/index.html`, it must return an HTML page with a clear error message instructing the user to run the webview build step (e.g., `cd webview-ui && npm run build`). It must not throw an unhandled exception.

### Malformed Build Output

If `index.html` exists but the regex extraction finds no JS or CSS filenames, `getWebviewContent()` should fall back to a known filename pattern or return the error HTML. This prevents a silent blank panel.

### Panel Creation Failure

If `vscode.window.createWebviewPanel()` throws (e.g., VS Code is shutting down), the error should be caught and surfaced via `vscode.window.showErrorMessage()`.

### Unknown Tool ID in React App

Handled by Property 7 — the `FallbackPage` renders a list of all available tools so the user is not left with a blank screen.

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required. They are complementary:

- **Unit tests** cover specific examples, integration points, and error conditions.
- **Property-based tests** verify universal invariants across all inputs using randomized generation.

### Property-Based Testing Library

Use **[fast-check](https://github.com/dubzzz/fast-check)** for TypeScript property-based testing. It integrates with Jest/Vitest and provides rich arbitraries for strings, arrays, and custom data types.

Each property test must run a minimum of **100 iterations**.

Each property test must include a comment tag in the format:
`// Feature: devtools-vscode-extension, Property <N>: <property_text>`

Each correctness property from the design document must be implemented by exactly one property-based test.

### Unit Tests (specific examples and edge cases)

- Catalogue has exactly 10 entries with the correct tool ids (Req 7.4)
- `package.json` contributes section has the correct `viewsContainers` entry (Req 1.1)
- Panel options include `retainContextWhenHidden: true` and `enableScripts: true` (Req 2.5, 2.6)
- Hub command is registered with correct title (Req 3.4)
- Generated HTML contains `<meta charset="UTF-8">` and `<meta name="viewport">` (Req 5.5)
- Background color CSS variable is present in generated HTML (Req 9.3)
- Missing build output returns error HTML (Req 6.4)

### Property-Based Tests

| Test | Property | fast-check Approach |
|---|---|---|
| Catalogue entry completeness | P1 | `fc.record` over catalogue entries, assert all fields non-empty |
| Tree provider reflects catalogue | P2 | Arbitrary catalogue arrays, verify getChildren length and labels |
| Singleton panel invariant | P3 | Any tool from catalogue, call openOrReveal twice, assert map size = 1 |
| Panel configuration | P4 | Any tool, assert createWebviewPanel called with correct options |
| ToolId in HTML | P5 | Any tool, assert HTML contains correct `__TOOL_ID__` assignment |
| React PAGE_MAP coverage | P6 | Any routeKey from catalogue, assert PAGE_MAP[key] is defined |
| Fallback for unknown id | P7 | `fc.string()` filtered to exclude valid keys, assert FallbackPage renders |
| Nonce uniqueness | P8 | Generate 100 nonces, assert all distinct |
| CSP meta tag | P9 | Any tool + nonce string, assert HTML contains correct CSP |
| No file:// URIs | P10 | Any tool, assert generated HTML matches `!/file:\/\//` |
| Dynamic asset extraction | P11 | Arbitrary hashed filenames, build synthetic index.html, assert extraction matches |
| Command registration | P12 | Any catalogue, assert all commands registered after activate() |
| Theme detection | P13 | Any of the three VS Code class strings, assert correct theme mode returned |
| Panel disposal cleanup | P14 | Any tool, open then dispose, assert map no longer contains tool id |

