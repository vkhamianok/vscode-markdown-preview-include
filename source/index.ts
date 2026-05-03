import * as MarkdownIt from 'markdown-it'
import * as vscode from 'vscode'
import { isIncludedFile } from './includeDependencies'

export function activate(context: vscode.ExtensionContext) {
    const refreshIfIncluded = (uri: vscode.Uri): void => {
        if (uri.scheme === 'file' && isIncludedFile(uri.fsPath)) {
            vscode.commands.executeCommand('markdown.preview.refresh')
        }
    }

    // Include dependencies are discovered during render, so watch broadly and filter through the registry.
    const watcher = vscode.workspace.createFileSystemWatcher('**/*')
    context.subscriptions.push(watcher)
    context.subscriptions.push(watcher.onDidChange(refreshIfIncluded))
    context.subscriptions.push(watcher.onDidCreate(refreshIfIncluded))
    context.subscriptions.push(watcher.onDidDelete(refreshIfIncluded))
    context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => refreshIfIncluded(event.document.uri)))

    return {
        extendMarkdownIt(md: MarkdownIt) {

            // Define settings for include plugin
            /* For future use
            const settings: IncludeSettings = {
            }
            */

            // Enable plugin within markdown-it parser
            return md.use(require('./include')/*, settings */)
        }
    }
}
