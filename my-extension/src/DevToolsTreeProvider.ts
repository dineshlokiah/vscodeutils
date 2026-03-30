import * as vscode from 'vscode';
import { TOOL_CATALOGUE, ToolEntry } from './toolCatalogue';

export class DevToolsTreeProvider implements vscode.TreeDataProvider<ToolEntry> {
  getTreeItem(entry: ToolEntry): vscode.TreeItem {
    const item = new vscode.TreeItem(entry.displayName);
    item.iconPath = new vscode.ThemeIcon(entry.icon);
    item.command = {
      command: entry.commandId,
      title: entry.displayName,
    };
    return item;
  }

  getChildren(): ToolEntry[] {
    return TOOL_CATALOGUE;
  }
}
