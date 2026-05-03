import fs = require('fs')
import path = require('path')
import * as vscode from 'vscode'
import MarkdownIt = require('markdown-it')
import StateCore = require('markdown-it/lib/rules_core/state_core');
import IncludeSettings from './includeSettings'
import { beginParentRender, getParentFiles, normalizeFile, registerIncludedFile } from './includeDependencies'

// Default settings
const DEFAULT_COMMONMARK_REGEX: boolean = true
const DEFAULT_MARKDOWN_IT_REGEX: boolean = true
const DEFAULT_NOT_FOUND_MESSAGE: string = 'File \'{{FILE}}\' not found'
const DEFAULT_CIRCULAR_MESSAGE: string = 'Circular reference between \'{{FILE}}\' and \'{{PARENT}}\''

// Default regex patterns
const COMMONMARK_PATTERN: RegExp = /\:(?:\[([^|\]]*)\|?([^\]]*)\])?\(([^)]+)\)/i
const MARKDOWN_IT_PATTERN: RegExp = /\!{3}\s*include\s*\(\s*(.+?)\s*\)\s*\!{3}/i

/** Main entry point for markdown-it plugin */
export = function Include(markdown: MarkdownIt, settings: IncludeSettings) {

    // Ensure there is a settings object
    if (settings === undefined) {
        settings = { }
    }

    function getOpenTextDocumentContent(file: string): string | undefined {
        const normalizedFile = normalizeFile(file)
        for (const document of vscode.workspace.textDocuments) {
            if (document.uri.scheme === 'file' && normalizeFile(document.fileName) === normalizedFile) {
                return document.getText()
            }
        }
        return undefined
    }

    function getFileContent(file: string): string | undefined {
        const openDocumentContent = getOpenTextDocumentContent(file)
        if (openDocumentContent !== undefined) {
            return openDocumentContent
        }
        if (fs.existsSync(file)) {
            return fs.readFileSync(file, 'utf8')
        }
        return undefined
    }

    function findParentFileForContent(content: string, fallbackFile: string | undefined): string | undefined {
        if (fallbackFile !== undefined && getFileContent(fallbackFile) === content) {
            return fallbackFile
        }

        for (const parentFile of getParentFiles()) {
            if (getFileContent(parentFile) === content) {
                return parentFile
            }
        }

        return fallbackFile
    }

    /** Replace include mark in parent content with assemblied child content */
    function replace(
        regexResult: RegExpExecArray,
        parentContent: string,
        parentFolder: string,
        parentFile: string,
        childName: string,
        notFoundMessage: string,
        circulareMessage: string,
        dependencyRootFile: string,
        processedFiles: string[]): string {

        // Assembly path to child file
        const childFile: string = path.resolve(parentFolder, childName)
        registerIncludedFile(dependencyRootFile, childFile)

        // Assembly child content
        let childContent: string
        if (fs.existsSync(childFile) === false) {
            // Child file does not exist
            childContent = notFoundMessage.replace('{{FILE}}', childFile)
        } else if (processedFiles.indexOf(childFile) !== -1) {
            // Child file would be a circular reference
            childContent = circulareMessage.replace('{{FILE}}', childFile).replace('{{PARENT}}', parentFile as string)
        } else {
            // Get child file content and process it
            childContent = getFileContent(childFile) as string
            childContent = execute(childContent, childFile, dependencyRootFile, processedFiles);
        }

        // Execute replace
        return parentContent.slice(0, regexResult.index)
            + childContent
            + parentContent.slice(regexResult.index + regexResult[0].length, parentContent.length);
    }

    /** Execute including of child files (execute the transclusion) */
    function execute(parentContent: string, parentFile: string, dependencyRootFile: string, processedFiles?: string[]): string {
        // Prepare checking for circulare references
        processedFiles = processedFiles === undefined ? [] : processedFiles.slice()
        if (parentFile !== undefined) {
            processedFiles.push(parentFile)
        }

        // Get folder of parent file as reference for child files
        const parentFolder: string = path.dirname(parentFile)

        // Replace include marks in parent file
        let regexResult

        // Check for COMMONMARK pattern `:[NotFoundMessage|CircularMessage](file.md)`
        if (settings.commonmarkRegex === undefined ? DEFAULT_COMMONMARK_REGEX : settings.commonmarkRegex) {
            while ((regexResult = COMMONMARK_PATTERN.exec(parentContent))) {
                parentContent = replace(
                    regexResult,
                    parentContent,
                    parentFolder,
                    parentFile,
                    regexResult[3].trim(),
                    settings.notFoundMessage === undefined
                        ? regexResult[1] === undefined
                            ? DEFAULT_NOT_FOUND_MESSAGE
                            : regexResult[1]
                        : settings.notFoundMessage,
                    settings.circularMessage === undefined
                        ? regexResult[2] === undefined
                            ? DEFAULT_CIRCULAR_MESSAGE
                            : regexResult[2]
                        : settings.circularMessage,
                    dependencyRootFile,
                    processedFiles
                )
            }
        }

        // Check for MARKDOWN-IT-INCLUDE pattern `!!!include(file.md)!!!`
        if (settings.markdownItRegex === undefined ? DEFAULT_MARKDOWN_IT_REGEX : settings.markdownItRegex) {
            while ((regexResult = MARKDOWN_IT_PATTERN.exec(parentContent))) {
                parentContent = replace(
                    regexResult,
                    parentContent,
                    parentFolder,
                    parentFile,
                    regexResult[1].trim(),
                    (settings.notFoundMessage === undefined ? DEFAULT_NOT_FOUND_MESSAGE : settings.notFoundMessage),
                    (settings.circularMessage === undefined ? DEFAULT_CIRCULAR_MESSAGE : settings.circularMessage),
                    dependencyRootFile,
                    processedFiles
                )
            }
        }

        // Return include (transclusion) result
        return parentContent
    }

    /** Trigger the execution of include (trigger the transclusion) */
    const trigger: MarkdownIt.Rule<StateCore> = (state: StateCore) => {
        const activeFile = vscode.window.activeTextEditor === undefined
            ? undefined
            : vscode.window.activeTextEditor.document.fileName
        const file: string | undefined = findParentFileForContent(state.src, activeFile)
        if (file === undefined) {
            return
        }
        beginParentRender(file)

        // Execute transclusion
        state.src = execute(state.src, file, file)
    }

    // Add plugin to markdown-it parser instance
    markdown.core.ruler.before('normalize', 'include', trigger)
}
