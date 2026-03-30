import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

/**
 * Generates a cryptographically random nonce (16-byte hex string).
 * Requirements: 5.1
 */
export function generateNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Reads the compiled React app's index.html, extracts hashed asset filenames,
 * converts them to webview URIs, and returns a full HTML document for the panel.
 *
 * Requirements: 2.2, 4.2, 5.1–5.5, 6.1–6.4, 9.3
 */
export function getWebviewContent(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  toolId: string,
  nonce: string
): string {
  const distPath = path.join(extensionUri.fsPath, 'webview-ui', 'dist', 'index.html');

  let indexHtml: string;
  try {
    indexHtml = fs.readFileSync(distPath, 'utf-8');
  } catch {
    return getErrorHtml();
  }

  // Extract hashed JS filename from the build output
  const jsMatch = indexHtml.match(/src\/[^"']+\.js/);

  if (!jsMatch) {
    return getErrorHtml();
  }

  const jsUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, 'webview-ui', 'dist', jsMatch[0])
  );

  // CSS is optional — MUI injects styles at runtime
  const cssMatch = indexHtml.match(/assets\/[^"']+\.css/);
  const cssUri = cssMatch
    ? webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'webview-ui', 'dist', cssMatch[0]))
    : null;

  const csp = [
    `default-src 'none'`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`,
    `style-src 'unsafe-inline' ${webview.cspSource}`,
    `font-src ${webview.cspSource}`,
    `img-src ${webview.cspSource} data:`,
  ].join('; ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  ${cssUri ? `<link rel="stylesheet" href="${cssUri}">` : ''}
</head>
<body style="background-color: var(--vscode-editor-background); margin: 0; padding: 0;">
  <div id="root"></div>
  <script nonce="${nonce}">window.__TOOL_ID__ = "${toolId}";</script>
  <script nonce="${nonce}" src="${jsUri}"></script>
</body>
</html>`;
}

function getErrorHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="background-color: var(--vscode-editor-background); color: var(--vscode-editor-foreground); font-family: var(--vscode-font-family); padding: 2rem;">
  <h2>Webview UI not built</h2>
  <p>The compiled React app was not found. Please run:</p>
  <pre style="background: var(--vscode-textCodeBlock-background); padding: 1rem; border-radius: 4px;">cd webview-ui &amp;&amp; npm run build</pre>
  <p>Then reload the extension.</p>
</body>
</html>`;
}
