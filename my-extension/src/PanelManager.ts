import * as vscode from 'vscode';
import { ToolEntry } from './toolCatalogue';
import { getWebviewContent, generateNonce } from './getWebviewContent';
import { WebviewMessage } from './types/webviewMessages';

export class PanelManager {
  private panels = new Map<string, vscode.WebviewPanel>();
  private pendingMessages = new Map<string, WebviewMessage>();
  private readyPanels = new Set<string>();

  sendMessage(toolId: string, message: WebviewMessage): void {
    if (this.readyPanels.has(toolId)) {
      this.panels.get(toolId)?.webview.postMessage(message);
    } else {
      this.pendingMessages.set(toolId, message);
    }
  }

  openOrReveal(tool: ToolEntry, extensionUri: vscode.Uri): void {
    const existing = this.panels.get(tool.id);
    if (existing) {
      existing.reveal(vscode.ViewColumn.One);
      return;
    }

    let panel: vscode.WebviewPanel;
    try {
      panel = vscode.window.createWebviewPanel(
        tool.id,
        tool.displayName,
        vscode.ViewColumn.One,
        {
          enableScripts: true,
          retainContextWhenHidden: true,
          localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'webview-ui', 'dist')],
        }
      );
    } catch (err) {
      vscode.window.showErrorMessage(`Dev Tools: Failed to open ${tool.displayName}: ${err}`);
      return;
    }

    const nonce = generateNonce();
    panel.webview.html = getWebviewContent(panel.webview, extensionUri, tool.routeKey, nonce);

    this.panels.set(tool.id, panel);

    panel.webview.onDidReceiveMessage((msg) => {
      if (msg?.command === 'webview.ready') {
        this.readyPanels.add(tool.id);
        if (this.pendingMessages.has(tool.id)) {
          panel.webview.postMessage(this.pendingMessages.get(tool.id));
          this.pendingMessages.delete(tool.id);
        }
      }
    });

    panel.onDidDispose(() => {
      this.panels.delete(tool.id);
      this.pendingMessages.delete(tool.id);
      this.readyPanels.delete(tool.id);
    });
  }
}
