"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vscode = require("vscode");
const includeDependencies_1 = require("./includeDependencies");
function activate(context) {
    const refreshIfIncluded = (uri) => {
        if (uri.scheme === 'file' && includeDependencies_1.isIncludedFile(uri.fsPath)) {
            vscode.commands.executeCommand('markdown.preview.refresh');
        }
    };
    const watcher = vscode.workspace.createFileSystemWatcher('**/*');
    context.subscriptions.push(watcher);
    context.subscriptions.push(watcher.onDidChange(refreshIfIncluded));
    context.subscriptions.push(watcher.onDidCreate(refreshIfIncluded));
    context.subscriptions.push(watcher.onDidDelete(refreshIfIncluded));
    context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => refreshIfIncluded(event.document.uri)));
    return {
        extendMarkdownIt(md) {
            return md.use(require('./include'));
        }
    };
}
exports.activate = activate;
