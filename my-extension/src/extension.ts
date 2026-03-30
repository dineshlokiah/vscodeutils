import * as vscode from 'vscode';
import { TOOL_CATALOGUE } from './toolCatalogue';
import { DevToolsTreeProvider } from './DevToolsTreeProvider';
import { PanelManager } from './PanelManager';
import { registerContextMenuCommands } from './contextMenuCommands';

export function activate(context: vscode.ExtensionContext): void {
  const panelManager = new PanelManager();
  const treeProvider = new DevToolsTreeProvider();

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('devtools.toolList', treeProvider)
  );

  for (const entry of TOOL_CATALOGUE) {
    context.subscriptions.push(
      vscode.commands.registerCommand(entry.commandId, () => {
        panelManager.openOrReveal(entry, context.extensionUri);
      })
    );
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.openHub', () => {
      vscode.commands.executeCommand('workbench.view.extension.devtools-sidebar');
    })
  );

  registerContextMenuCommands(context, panelManager);
}

export function deactivate(): void {}
