# Dev Tools Suite

10 developer utilities built into VS Code / Kiro — all client-side, no data leaves your machine.

## Tools included

| Tool | Command |
|---|---|
| Base64 Encoder/Decoder | `Dev Tools: Open Base64 Encoder/Decoder` |
| JWT Decoder | `Dev Tools: Open JWT Decoder` |
| Formatter (JSON/XML/YAML) | `Dev Tools: Open Formatter` |
| Diff Checker | `Dev Tools: Open Diff Checker` |
| Query Parser (JQ) | `Dev Tools: Open Query Parser (JQ)` |
| Regex Tester | `Dev Tools: Open Regex Tester` |
| SQL Formatter | `Dev Tools: Open SQL Formatter` |
| Token Expiry Calculator | `Dev Tools: Open Token Expiry Calculator` |
| Certificate Inspector | `Dev Tools: Open Certificate Inspector` |
| YAML Linter & Converter | `Dev Tools: Open YAML Linter & Converter` |

## Installation

### Option 1 — Install from VSIX (recommended for sharing)

1. Download `devtools-suite-1.0.0.vsix`
2. Open VS Code or Kiro
3. Press `Ctrl+Shift+P` → type **"Install from VSIX"**
4. Select the downloaded `.vsix` file
5. Reload when prompted

### Option 2 — VS Code Marketplace

Search for **"Dev Tools Suite"** in the Extensions panel (`Ctrl+Shift+X`).

## Usage

- Click the **Dev Tools** icon in the Activity Bar (left sidebar)
- Or press `Ctrl+Shift+P` and type `Dev Tools: Open <tool name>`

## For developers — building from source

```bash
git clone https://github.com/dinesh-lokiah/devtools-vscode-extension
cd my-extension

# Install dependencies
npm install
npm install --prefix webview-ui

# Build webview UI
npm run build:webview

# Compile extension
node_modules/.bin/tsc -p ./

# Package into .vsix
npx @vscode/vsce package --no-dependencies
```

This produces `devtools-suite-1.0.0.vsix` — share this file with anyone.
