"use strict";
const fs = require("fs");
const path = require("path");
const vscode = require("vscode");
const includeDependencies_1 = require("./includeDependencies");
const DEFAULT_COMMONMARK_REGEX = true;
const DEFAULT_MARKDOWN_IT_REGEX = true;
const DEFAULT_NOT_FOUND_MESSAGE = 'File \'{{FILE}}\' not found';
const DEFAULT_CIRCULAR_MESSAGE = 'Circular reference between \'{{FILE}}\' and \'{{PARENT}}\'';
const COMMONMARK_PATTERN = /\:(?:\[([^|\]]*)\|?([^\]]*)\])?\(([^)]+)\)/i;
const MARKDOWN_IT_PATTERN = /\!{3}\s*include\s*\(\s*(.+?)\s*\)\s*\!{3}/i;
module.exports = function Include(markdown, settings) {
    if (settings === undefined) {
        settings = {};
    }
    function getOpenTextDocumentContent(file) {
        const normalizedFile = includeDependencies_1.normalizeFile(file);
        for (const document of vscode.workspace.textDocuments) {
            if (document.uri.scheme === 'file' && includeDependencies_1.normalizeFile(document.fileName) === normalizedFile) {
                return document.getText();
            }
        }
        return undefined;
    }
    function getFileContent(file) {
        const openDocumentContent = getOpenTextDocumentContent(file);
        if (openDocumentContent !== undefined) {
            return openDocumentContent;
        }
        if (fs.existsSync(file)) {
            return fs.readFileSync(file, 'utf8');
        }
        return undefined;
    }
    function findParentFileForContent(content, fallbackFile) {
        if (fallbackFile !== undefined && getFileContent(fallbackFile) === content) {
            return fallbackFile;
        }
        for (const parentFile of includeDependencies_1.getParentFiles()) {
            if (getFileContent(parentFile) === content) {
                return parentFile;
            }
        }
        return fallbackFile;
    }
    function replace(regexResult, parentContent, parentFolder, parentFile, childName, notFoundMessage, circulareMessage, dependencyRootFile, processedFiles) {
        const childFile = path.resolve(parentFolder, childName);
        includeDependencies_1.registerIncludedFile(dependencyRootFile, childFile);
        let childContent;
        if (fs.existsSync(childFile) === false) {
            childContent = notFoundMessage.replace('{{FILE}}', childFile);
        }
        else if (processedFiles.indexOf(childFile) !== -1) {
            childContent = circulareMessage.replace('{{FILE}}', childFile).replace('{{PARENT}}', parentFile);
        }
        else {
            childContent = getFileContent(childFile);
            childContent = execute(childContent, childFile, dependencyRootFile, processedFiles);
        }
        return parentContent.slice(0, regexResult.index)
            + childContent
            + parentContent.slice(regexResult.index + regexResult[0].length, parentContent.length);
    }
    function execute(parentContent, parentFile, dependencyRootFile, processedFiles) {
        processedFiles = processedFiles === undefined ? [] : processedFiles.slice();
        if (parentFile !== undefined) {
            processedFiles.push(parentFile);
        }
        const parentFolder = path.dirname(parentFile);
        let regexResult;
        if (settings.commonmarkRegex === undefined ? DEFAULT_COMMONMARK_REGEX : settings.commonmarkRegex) {
            while ((regexResult = COMMONMARK_PATTERN.exec(parentContent))) {
                parentContent = replace(regexResult, parentContent, parentFolder, parentFile, regexResult[3].trim(), settings.notFoundMessage === undefined
                    ? regexResult[1] === undefined
                        ? DEFAULT_NOT_FOUND_MESSAGE
                        : regexResult[1]
                    : settings.notFoundMessage, settings.circularMessage === undefined
                    ? regexResult[2] === undefined
                        ? DEFAULT_CIRCULAR_MESSAGE
                        : regexResult[2]
                    : settings.circularMessage, dependencyRootFile, processedFiles);
            }
        }
        if (settings.markdownItRegex === undefined ? DEFAULT_MARKDOWN_IT_REGEX : settings.markdownItRegex) {
            while ((regexResult = MARKDOWN_IT_PATTERN.exec(parentContent))) {
                parentContent = replace(regexResult, parentContent, parentFolder, parentFile, regexResult[1].trim(), (settings.notFoundMessage === undefined ? DEFAULT_NOT_FOUND_MESSAGE : settings.notFoundMessage), (settings.circularMessage === undefined ? DEFAULT_CIRCULAR_MESSAGE : settings.circularMessage), dependencyRootFile, processedFiles);
            }
        }
        return parentContent;
    }
    const trigger = (state) => {
        const activeFile = vscode.window.activeTextEditor === undefined
            ? undefined
            : vscode.window.activeTextEditor.document.fileName;
        const file = findParentFileForContent(state.src, activeFile);
        if (file === undefined) {
            return;
        }
        includeDependencies_1.beginParentRender(file);
        state.src = execute(state.src, file, file);
    };
    markdown.core.ruler.before('normalize', 'include', trigger);
};
