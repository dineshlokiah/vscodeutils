import * as vscode from 'vscode';
import * as path from 'path';
import { PanelManager } from './PanelManager';
import {
  WebviewMessage,
  DiffMode,
  EXT_TO_DIFF_MODE,
  EXT_TO_FORMATTER_TAB,
  DiffSetLeftMessage,
  DiffSetRightMessage,
} from './types/webviewMessages';
import { TOOL_CATALOGUE } from './toolCatalogue';

let diffSide: 'left' | 'right' = 'left';

function detectDiffMode(ext: string): DiffMode | undefined {
  return EXT_TO_DIFF_MODE[ext];
}

export function registerContextMenuCommands(
  context: vscode.ExtensionContext,
  panelManager: PanelManager
): void {
  // devtools.ctx.diffAddLeft
  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.ctx.diffAddLeft', async (uri: vscode.Uri) => {
      let content: string;
      try {
        content = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
      } catch (err) {
        vscode.window.showErrorMessage(
          `Dev Tools: Failed to read "${path.basename(uri.fsPath)}": ${err}`
        );
        return;
      }

      const ext = path.extname(uri.fsPath).toLowerCase().replace(/^\./, '');
      const message: DiffSetLeftMessage = {
        command: 'diffChecker.setLeft',
        content,
        mode: detectDiffMode(ext),
      };

      const tool = TOOL_CATALOGUE.find(t => t.id === 'diffChecker')!;
      panelManager.openOrReveal(tool, context.extensionUri);
      panelManager.sendMessage('diffChecker', message);

      diffSide = 'right';
      vscode.commands.executeCommand('setContext', 'devtools.diffSide', 'right');
    })
  );

  // devtools.ctx.diffAddRight
  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.ctx.diffAddRight', async (uri: vscode.Uri) => {
      let content: string;
      try {
        content = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
      } catch (err) {
        vscode.window.showErrorMessage(
          `Dev Tools: Failed to read "${path.basename(uri.fsPath)}": ${err}`
        );
        return;
      }

      const ext = path.extname(uri.fsPath).toLowerCase().replace(/^\./, '');
      const message: DiffSetRightMessage = {
        command: 'diffChecker.setRight',
        content,
        mode: detectDiffMode(ext),
      };

      const tool = TOOL_CATALOGUE.find(t => t.id === 'diffChecker')!;
      panelManager.openOrReveal(tool, context.extensionUri);
      panelManager.sendMessage('diffChecker', message);

      diffSide = 'left';
      vscode.commands.executeCommand('setContext', 'devtools.diffSide', 'left');
    })
  );

  // devtools.ctx.diffCompare
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'devtools.ctx.diffCompare',
      async (uri: vscode.Uri, allUris: vscode.Uri[]) => {
        const uris = allUris && allUris.length >= 2 ? allUris : [uri, uri];
        const leftUri = uris[0];
        const rightUri = uris[1];

        let leftContent: string;
        let rightContent: string;
        try {
          leftContent = new TextDecoder().decode(await vscode.workspace.fs.readFile(leftUri));
          rightContent = new TextDecoder().decode(await vscode.workspace.fs.readFile(rightUri));
        } catch (err) {
          vscode.window.showErrorMessage(
            `Dev Tools: Failed to read file for comparison: ${err}`
          );
          return;
        }

        const tool = TOOL_CATALOGUE.find(t => t.id === 'diffChecker')!;
        panelManager.openOrReveal(tool, context.extensionUri);

        const leftExt = path.extname(leftUri.fsPath).toLowerCase().replace(/^\./, '');
        const rightExt = path.extname(rightUri.fsPath).toLowerCase().replace(/^\./, '');

        const leftMsg: DiffSetLeftMessage = {
          command: 'diffChecker.setLeft',
          content: leftContent,
          mode: detectDiffMode(leftExt),
        };
        const rightMsg: DiffSetRightMessage = {
          command: 'diffChecker.setRight',
          content: rightContent,
          mode: detectDiffMode(rightExt),
        };

        panelManager.sendMessage('diffChecker', leftMsg);
        panelManager.sendMessage('diffChecker', rightMsg);
      }
    )
  );

  // devtools.ctx.inspectCert
  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.ctx.inspectCert', async (uri: vscode.Uri) => {
      let content: string;
      try {
        content = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
      } catch (err) {
        vscode.window.showErrorMessage(
          `Dev Tools: Failed to read "${path.basename(uri.fsPath)}": ${err}`
        );
        return;
      }

      const tool = TOOL_CATALOGUE.find(t => t.id === 'certInspector')!;
      panelManager.openOrReveal(tool, context.extensionUri);
      panelManager.sendMessage('certInspector', { command: 'certInspector.setInput', content });
    })
  );

  // devtools.ctx.decodeJwt
  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.ctx.decodeJwt', async (uri: vscode.Uri) => {
      let content: string;
      try {
        content = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
      } catch (err) {
        vscode.window.showErrorMessage(
          `Dev Tools: Failed to read "${path.basename(uri.fsPath)}": ${err}`
        );
        return;
      }

      const tool = TOOL_CATALOGUE.find(t => t.id === 'jwtDecoder')!;
      panelManager.openOrReveal(tool, context.extensionUri);
      panelManager.sendMessage('jwtDecoder', { command: 'jwtDecoder.setInput', content: content.trim() });
    })
  );

  // devtools.ctx.openFormatter
  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.ctx.openFormatter', async (uri: vscode.Uri) => {
      let content: string;
      try {
        content = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
      } catch (err) {
        vscode.window.showErrorMessage(
          `Dev Tools: Failed to read "${path.basename(uri.fsPath)}": ${err}`
        );
        return;
      }

      const ext = path.extname(uri.fsPath).toLowerCase().replace(/^\./, '');
      const tool = TOOL_CATALOGUE.find(t => t.id === 'formatter')!;
      panelManager.openOrReveal(tool, context.extensionUri);
      panelManager.sendMessage('formatter', { command: 'formatter.setInput', content, fileExtension: ext });
    })
  );

  // devtools.ctx.openBase64
  context.subscriptions.push(
    vscode.commands.registerCommand('devtools.ctx.openBase64', async (uri: vscode.Uri) => {
      let rawBytes: Uint8Array;
      let content: string;
      try {
        rawBytes = await vscode.workspace.fs.readFile(uri);
        content = new TextDecoder().decode(rawBytes);
      } catch (err) {
        vscode.window.showErrorMessage(
          `Dev Tools: Failed to read "${path.basename(uri.fsPath)}": ${err}`
        );
        return;
      }

      if (rawBytes.byteLength > 1048576) {
        vscode.window.showWarningMessage(
          `Dev Tools: "${path.basename(uri.fsPath)}" is larger than 1 MB and may be too large to encode.`
        );
      }

      const tool = TOOL_CATALOGUE.find(t => t.id === 'base64')!;
      panelManager.openOrReveal(tool, context.extensionUri);
      panelManager.sendMessage('base64', { command: 'base64.setInput', content });
    })
  );
}
