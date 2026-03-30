# Requirements Document

## Introduction

This feature packages an existing suite of 10 client-side developer tools (Base64, JWT Decoder, Formatter, Diff Checker, Query Parser, Regex Tester, SQL Formatter, Token Expiry Calculator, Certificate Inspector, YAML Linter) into a VS Code extension. The tools already exist as React + MUI pages; this spec covers how they are surfaced, navigated, and integrated into the VS Code UX.

### UX Design Rationale

VS Code offers several surfaces for extensions: editor panels (WebviewPanel), sidebar views (WebviewView), status bar items, and the command palette. The chosen approach for this extension is:

- **A single persistent WebviewPanel per tool**, opened in the editor area. This gives each tool maximum screen real estate — critical for tools like Diff Checker and Formatter that need wide layouts.
- **A dedicated Activity Bar sidebar** (custom viewContainer) listing all tools. This mirrors how users navigate between tools in the web app and is always visible without cluttering the editor. Clicking a tool in the sidebar opens or focuses its panel.
- **Command Palette commands** for every tool (`DevTools: Open <Tool Name>`). This is the keyboard-first path that VS Code power users expect.
- **A single "DevTools Hub" welcome view** in the sidebar that also acts as a launcher when no tool is open yet.

This approach avoids embedding tools inside the sidebar itself (which would be too narrow for most tools) while still providing persistent, discoverable navigation.

---

## Glossary

- **Extension**: The VS Code extension described in this document.
- **Tool**: One of the 10 developer utility pages (Base64, JWT Decoder, etc.).
- **Panel**: A `vscode.WebviewPanel` instance rendered in the VS Code editor area.
- **Sidebar**: The custom VS Code Activity Bar entry and its associated tree-view that lists all Tools.
- **Hub**: The welcome/launcher view shown in the Sidebar when no Panel is open.
- **Webview**: The sandboxed HTML/JS environment inside a Panel or Sidebar view.
- **React App**: The existing React + MUI single-page application that renders all Tool pages.
- **Router**: The client-side routing layer inside the React App that maps a tool identifier to the correct page component.
- **Command**: A VS Code command registered in `package.json` and executable via the Command Palette.
- **Active Tool**: The Tool whose Panel is currently visible and focused in the editor.
- **CSP**: Content Security Policy applied to the Webview HTML.
- **Nonce**: A cryptographic random value used in the CSP to allow inline scripts.

---

## Requirements

### Requirement 1: Activity Bar Sidebar Navigation

**User Story:** As a developer, I want a dedicated DevTools sidebar in the VS Code Activity Bar, so that I can see all available tools at a glance and open any tool with a single click without leaving the keyboard or searching the command palette.

#### Acceptance Criteria

1. THE Extension SHALL register a custom Activity Bar viewContainer with a DevTools icon and the label "Dev Tools".
2. THE Sidebar SHALL display a tree-view list containing one entry for each of the 10 Tools, each with a descriptive icon and the tool's display name.
3. WHEN a user clicks a Tool entry in the Sidebar, THE Extension SHALL open or reveal the Panel for that Tool in the editor area.
4. WHEN a Panel for a Tool is already open, THE Extension SHALL reveal and focus that existing Panel rather than opening a duplicate.
5. THE Sidebar SHALL remain visible and interactive while any Tool Panel is open.

---

### Requirement 2: Per-Tool Editor Panel

**User Story:** As a developer, I want each tool to open in a full-width editor panel, so that I have enough screen space to use tools like Diff Checker and Formatter effectively.

#### Acceptance Criteria

1. WHEN a Tool is opened, THE Extension SHALL create a `vscode.WebviewPanel` in `ViewColumn.One` with the tool's display name as the panel title.
2. THE Panel SHALL render the React App with the Router navigated to the selected Tool's route.
3. WHEN a Panel is already open for a Tool and the user opens that Tool again, THE Panel SHALL be revealed and focused without creating a second Panel instance.
4. WHEN a Panel is closed by the user, THE Extension SHALL dispose of the Panel's resources and allow a new Panel to be created on next open.
5. THE Panel SHALL have `retainContextWhenHidden` set to `true` so that tool state is preserved when the user switches editor tabs.
6. THE Panel's Webview SHALL have `enableScripts` set to `true` to allow the React App to execute.

---

### Requirement 3: Command Palette Integration

**User Story:** As a developer, I want to open any tool via the Command Palette, so that I can stay keyboard-focused and access tools without clicking the sidebar.

#### Acceptance Criteria

1. THE Extension SHALL register one Command per Tool in `package.json` following the naming pattern `devtools.<toolId>` (e.g., `devtools.base64`, `devtools.jwtDecoder`).
2. EACH Command SHALL have a title following the pattern `Dev Tools: Open <Tool Display Name>` (e.g., `Dev Tools: Open Base64 Encoder/Decoder`).
3. WHEN a Command is executed, THE Extension SHALL open or reveal the Panel for the corresponding Tool, identical in behavior to clicking the Sidebar entry.
4. THE Extension SHALL register a `Dev Tools: Open Hub` command that opens or reveals the Sidebar and focuses the DevTools Activity Bar entry.

---

### Requirement 4: React App Routing

**User Story:** As a developer, I want each tool panel to load directly into the correct tool page, so that I don't have to navigate inside the webview after opening a tool.

#### Acceptance Criteria

1. THE Router SHALL accept a tool identifier passed as an initial route parameter when the React App is bootstrapped inside a Panel.
2. WHEN the Panel HTML is generated, THE Extension SHALL embed the tool identifier into the HTML so the React App can read it on startup.
3. THE React App SHALL render the correct Tool page component on initial load without requiring user interaction.
4. IF an unrecognized tool identifier is provided, THEN THE React App SHALL render a fallback page listing all available Tools.

---

### Requirement 5: Webview Security

**User Story:** As a developer, I want the extension's webviews to follow VS Code security best practices, so that the extension does not introduce XSS or script injection vulnerabilities.

#### Acceptance Criteria

1. THE Extension SHALL generate a unique Nonce for each Panel HTML document at render time.
2. THE Panel HTML SHALL include a `<meta http-equiv="Content-Security-Policy">` tag that restricts `script-src` to `'nonce-{nonce}'` and the webview's own origin.
3. THE Panel HTML SHALL restrict `style-src` to `'unsafe-inline'` and the webview's own origin to support MUI's runtime CSS injection.
4. THE Extension SHALL use `webview.asWebviewUri()` to convert all local asset URIs (JS bundles, CSS, fonts) before embedding them in the HTML.
5. THE Panel HTML SHALL set `<meta charset="UTF-8">` and a `<meta name="viewport">` tag.

---

### Requirement 6: Asset Loading

**User Story:** As a developer, I want the React app's compiled assets to load correctly inside the webview, so that all tools render and function as they do in the browser.

#### Acceptance Criteria

1. THE Extension SHALL locate the compiled React App's `index.html` build output and extract the hashed JS and CSS asset filenames at Panel creation time.
2. THE Panel HTML SHALL inject the correct `<script>` and `<link>` tags pointing to the webview-URI-converted asset paths.
3. WHEN the React App build output changes (e.g., after a rebuild with new hashes), THE Extension SHALL load the updated asset filenames without requiring changes to the extension's TypeScript source.
4. IF the compiled React App assets are not found at the expected path, THEN THE Extension SHALL display an error message in the Panel instructing the user to build the webview UI first.

---

### Requirement 7: Tool Catalogue

**User Story:** As a developer, I want a consistent, discoverable list of all tools, so that the sidebar, command palette, and routing all stay in sync from a single source of truth.

#### Acceptance Criteria

1. THE Extension SHALL define a single Tool catalogue data structure containing each Tool's identifier, display name, sidebar icon, command ID, and React route path.
2. THE Sidebar tree-view SHALL be generated from the Tool catalogue.
3. THE Commands SHALL be registered programmatically from the Tool catalogue so that adding a new Tool requires only a catalogue entry.
4. THE Tool catalogue SHALL include entries for all 10 Tools: Base64 Encoder/Decoder, JWT Decoder, Formatter, Diff Checker, Query Parser (JQ), Regex Tester, SQL Formatter, Token Expiry Calculator, Certificate Inspector, and YAML Linter & Converter.

---

### Requirement 8: Extension Activation

**User Story:** As a developer, I want the extension to activate efficiently, so that it does not slow down VS Code startup.

#### Acceptance Criteria

1. THE Extension SHALL declare `onCommand` activation events in `package.json` for each registered Command so that the extension is not loaded until a tool is first requested.
2. WHEN the Extension activates, THE Extension SHALL register all Commands and the Sidebar tree-view provider.
3. THE Extension SHALL complete its activation without making any network requests, as all Tools are client-side only.

---

### Requirement 9: VS Code Theme Compatibility

**User Story:** As a developer, I want the tools to visually adapt to the user's VS Code color theme, so that the extension feels native and does not look jarring in dark or light themes.

#### Acceptance Criteria

1. THE React App SHALL read the VS Code theme class (`vscode-dark`, `vscode-light`, `vscode-high-contrast`) from the `<body>` element injected by VS Code and apply the corresponding MUI theme (dark or light palette).
2. WHEN the user changes the VS Code color theme while a Panel is open, THE React App SHALL update its MUI theme to match the new theme class without requiring a Panel reload.
3. THE Panel background color SHALL be set to `var(--vscode-editor-background)` so there is no flash of white before the React App renders.
