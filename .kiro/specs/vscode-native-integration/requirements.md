# Requirements Document

## Introduction

This feature adds VS Code-native integration to the Dev Tools Suite extension. Currently, all tools open as embedded webview panels with no awareness of the VS Code IDE — users must manually copy/paste or drag files into the tools. This feature introduces Explorer context menu commands so users can right-click files directly in the VS Code file tree and send their content to the appropriate tool, pre-populating the input fields automatically. The goal is to make the tools feel like first-class VS Code citizens rather than embedded web pages.

## Glossary

- **Extension_Host**: The Node.js process that runs the VS Code extension code (TypeScript/`extension.ts`).
- **Webview**: The sandboxed browser context that renders the React + MUI tool UI inside a VS Code panel.
- **PanelManager**: The existing class (`PanelManager.ts`) responsible for creating and revealing `WebviewPanel` instances.
- **Context_Menu**: The right-click menu that appears when a user right-clicks a file or folder in the VS Code Explorer.
- **postMessage**: The VS Code API mechanism used to pass data between the Extension_Host and a Webview.
- **File_Content**: The UTF-8 text content read from a file on disk by the Extension_Host using `vscode.workspace.fs`.
- **Diff_Side**: Either the "left" (original) or "right" (modified) input slot of the Diff Checker tool.
- **Pending_Diff_Side**: A transient state held by the Extension_Host that tracks which Diff_Side was last assigned, so the context menu label can toggle between "Add to Left" and "Add to Right".
- **Context_Menu_Command**: A VS Code command registered with a `menus/explorer/context` contribution that appears when right-clicking a file.
- **File_Extension**: The suffix of a filename (e.g., `.pem`, `.crt`, `.json`, `.yaml`) used to determine which tools are applicable.

---

## Requirements

### Requirement 1: Diff Checker — Add to Left / Add to Right

**User Story:** As a developer, I want to right-click any file in the Explorer and send it to the Diff Checker's left or right input panel, so that I can compare two files without manually copying their contents. (refer how the beyond compare desktop tool works )

#### Acceptance Criteria

1. WHEN a user right-clicks any file in the VS Code Explorer, THE Context_Menu SHALL display the command "Diff Checker: Add to Left".
2. WHEN the user selects "Diff Checker: Add to Left", THE Extension_Host SHALL read the File_Content of the selected file and open (or reveal) the Diff Checker panel.
3. WHEN the Diff Checker panel is open and File_Content has been read, THE Extension_Host SHALL send a `postMessage` to the Webview with `{ command: "diffChecker.setLeft", content: <File_Content> }`.
4. WHEN the Webview receives the `diffChecker.setLeft` message, THE Webview SHALL populate the left input textarea with the received content.
5. WHEN a file has been added to the left side and the Diff Checker panel is open, THE Context_Menu SHALL display "Diff Checker: Add to Right" instead of "Diff Checker: Add to Left" for the next file right-clicked.
6. WHEN the user selects "Diff Checker: Add to Right", THE Extension_Host SHALL read the File_Content of the selected file and send a `postMessage` with `{ command: "diffChecker.setRight", content: <File_Content> }`.
7. WHEN the Webview receives the `diffChecker.setRight` message, THE Webview SHALL populate the right input textarea with the received content.
8. WHEN both left and right content have been set via context menu, THE Context_Menu SHALL reset and display "Diff Checker: Add to Left" again for subsequent selections.
9. IF the selected file cannot be read (e.g., binary file, permission error), THEN THE Extension_Host SHALL display a VS Code error notification with a descriptive message and SHALL NOT send a postMessage to the Webview.
10. WHEN a file is added to either side, THE Extension_Host SHALL auto-detect the diff mode from the file extension (json → JSON mode, yaml/yml → YAML mode, xml → XML mode, properties/cfg/ini/conf/env → Properties mode) and SHALL send the detected mode in the postMessage as `{ command: "diffChecker.setLeft", content: <File_Content>, mode: <DiffMode> }`.
11. If i select 2 files and rightclick it shd show option to add it to diff checker.

### Requirement 2: Certificate Inspector — Inspect from Explorer

**User Story:** As a developer, I want to right-click a certificate file in the Explorer and open it directly in the Certificate Inspector, so that I can inspect its details without manually copying the PEM content.

#### Acceptance Criteria

1. WHEN a user right-clicks a file with extension `.pem`, `.crt`, `.cer`, or `.cert` in the VS Code Explorer, THE Context_Menu SHALL display the command "Inspect Certificate".
2. WHEN the user selects "Inspect Certificate", THE Extension_Host SHALL read the File_Content of the selected file and open (or reveal) the Certificate Inspector panel.
3. WHEN the Certificate Inspector panel is open and File_Content has been read, THE Extension_Host SHALL send a `postMessage` to the Webview with `{ command: "certInspector.setInput", content: <File_Content> }`.
4. WHEN the Webview receives the `certInspector.setInput` message, THE Webview SHALL populate the PEM input textarea with the received content and SHALL automatically trigger the inspect action.
5. IF the selected file does not contain a valid PEM header (`-----BEGIN CERTIFICATE-----`), THEN THE Extension_Host SHALL still send the content to the Webview and the Webview SHALL display the existing parse error UI.
6. IF the selected file cannot be read, THEN THE Extension_Host SHALL display a VS Code error notification and SHALL NOT send a postMessage to the Webview.

### Requirement 3: JWT Decoder — Decode from Explorer

**User Story:** As a developer, I want to right-click a `.json` file or a `.jwt`/`.token` file in the Explorer and decode it as a JWT, so that I can inspect token claims without leaving VS Code.

#### Acceptance Criteria

1. WHEN a user right-clicks a file with extension `.jwt` or `.token` in the VS Code Explorer, THE Context_Menu SHALL display the command "Decode JWT".
2. WHEN a user right-clicks a file with extension `.json` in the VS Code Explorer, THE Context_Menu SHALL display the command "Decode JWT".
3. WHEN the user selects "Decode JWT", THE Extension_Host SHALL read the File_Content of the selected file, trim whitespace, and open (or reveal) the JWT Decoder panel.
4. WHEN the JWT Decoder panel is open and File_Content has been read, THE Extension_Host SHALL send a `postMessage` to the Webview with `{ command: "jwtDecoder.setInput", content: <trimmed File_Content> }`.
5. WHEN the Webview receives the `jwtDecoder.setInput` message, THE Webview SHALL populate the JWT input textarea with the received content and SHALL automatically trigger the decode action.
6. IF the selected file cannot be read, THEN THE Extension_Host SHALL display a VS Code error notification and SHALL NOT send a postMessage to the Webview.

### Requirement 4: Formatter — Open in Formatter

**User Story:** As a developer, I want to right-click any text-based file in the Explorer and open it in the Formatter tool, so that I can format JSON, XML, or YAML files without copying their contents manually.

#### Acceptance Criteria

1. WHEN a user right-clicks a file with extension `.json`, `.xml`, `.yaml`, `.yml`, or `.txt` in the VS Code Explorer, THE Context_Menu SHALL display the command "Open in Formatter".
2. WHEN the user selects "Open in Formatter", THE Extension_Host SHALL read the File_Content of the selected file and open (or reveal) the Formatter panel.
3. WHEN the Formatter panel is open and File_Content has been read, THE Extension_Host SHALL send a `postMessage` to the Webview with `{ command: "formatter.setInput", content: <File_Content>, fileExtension: <extension> }`.
4. WHEN the Webview receives the `formatter.setInput` message, THE Webview SHALL populate the appropriate input field (JSON tab for `.json`, XML tab for `.xml`, JSON tab for `.yaml`/`.yml`) with the received content.
5. WHEN the Webview receives the `formatter.setInput` message with a `.json` extension, THE Webview SHALL switch to the JSON Formatter tab.
6. WHEN the Webview receives the `formatter.setInput` message with an `.xml` extension, THE Webview SHALL switch to the XML Formatter tab.
7. IF the selected file cannot be read, THEN THE Extension_Host SHALL display a VS Code error notification and SHALL NOT send a postMessage to the Webview.

### Requirement 5: Base64 — Open in Base64 Encoder

**User Story:** As a developer, I want to right-click any file in the Explorer and open its content in the Base64 Encoder, so that I can encode file contents without manually copying them.

#### Acceptance Criteria

1. WHEN a user right-clicks any file in the VS Code Explorer, THE Context_Menu SHALL display the command "Open in Base64 Encoder".
2. WHEN the user selects "Open in Base64 Encoder", THE Extension_Host SHALL read the File_Content of the selected file and open (or reveal) the Base64 panel.
3. WHEN the Base64 panel is open and File_Content has been read, THE Extension_Host SHALL send a `postMessage` to the Webview with `{ command: "base64.setInput", content: <File_Content> }`.
4. WHEN the Webview receives the `base64.setInput` message, THE Webview SHALL populate the encode input field with the received content.
5. IF the selected file is larger than 1 MB, THEN THE Extension_Host SHALL display a VS Code warning notification stating the file may be too large and SHALL still send the content to the Webview.
6. IF the selected file cannot be read, THEN THE Extension_Host SHALL display a VS Code error notification and SHALL NOT send a postMessage to the Webview.

### Requirement 6: postMessage Handling in Webviews

**User Story:** As a developer, I want each tool's webview to listen for and handle incoming postMessage commands from the Extension_Host, so that file content sent from the Explorer context menu pre-populates the tool's input fields.

#### Acceptance Criteria

1. THE Webview SHALL register a `window.addEventListener('message', ...)` handler on mount for each tool that supports context menu integration (Diff Checker, Certificate Inspector, JWT Decoder, Formatter, Base64).
2. WHEN a `message` event is received, THE Webview SHALL read the `command` field from `event.data` to determine which action to perform.
3. WHEN the Webview receives a message with an unrecognised `command`, THE Webview SHALL ignore the message and SHALL NOT throw an error.
4. THE Webview SHALL remove the `message` event listener on component unmount to prevent memory leaks.
5. WHEN the Webview panel is not yet rendered (i.e., the panel was just opened), THE Extension_Host SHALL wait for the Webview to signal readiness before sending the file content postMessage, using a `{ command: "webview.ready" }` handshake.
6. WHEN the Webview component mounts, THE Webview SHALL send `{ command: "webview.ready" }` to the Extension_Host via `vscode.postMessage`.
7. WHEN the Extension_Host receives `{ command: "webview.ready" }` from a Webview that has a pending file content message, THE Extension_Host SHALL deliver the pending postMessage to that Webview.

### Requirement 7: Context Menu Grouping and Ordering

**User Story:** As a developer, I want the Dev Tools context menu commands to be visually grouped together in the Explorer right-click menu, so that they are easy to find and don't clutter the top-level menu.

#### Acceptance Criteria

1. THE Extension_Host SHALL register all Dev Tools context menu commands in the `explorer/context` menu contribution point in `package.json`.
2. THE Context_Menu commands SHALL be placed in a dedicated menu group named `devtools` to visually separate them from built-in VS Code commands.
3. WHEN multiple Dev Tools commands are applicable for a given file type, THE Context_Menu SHALL display all applicable commands within the same `devtools` group.
4. THE Context_Menu commands SHALL use the `when` clause to restrict visibility to `resourceScheme == file` (local files only), ensuring commands do not appear for virtual file systems or remote URIs where file reading may not be supported.
