"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const path = require("path");
const includedFilesByParent = new Map();
const parentFiles = new Set();
function normalizeFile(file) {
    const normalized = path.resolve(file);
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}
exports.normalizeFile = normalizeFile;
function beginParentRender(parentFile) {
    const normalizedParentFile = normalizeFile(parentFile);
    parentFiles.add(normalizedParentFile);
    includedFilesByParent.set(normalizedParentFile, new Set());
}
exports.beginParentRender = beginParentRender;
function registerIncludedFile(parentFile, includedFile) {
    const normalizedParentFile = normalizeFile(parentFile);
    let includedFiles = includedFilesByParent.get(normalizedParentFile);
    if (includedFiles === undefined) {
        includedFiles = new Set();
        includedFilesByParent.set(normalizedParentFile, includedFiles);
    }
    includedFiles.add(normalizeFile(includedFile));
}
exports.registerIncludedFile = registerIncludedFile;
function isIncludedFile(file) {
    const normalizedFile = normalizeFile(file);
    for (const includedFiles of includedFilesByParent.values()) {
        if (includedFiles.has(normalizedFile)) {
            return true;
        }
    }
    return false;
}
exports.isIncludedFile = isIncludedFile;
function getParentFiles() {
    return Array.from(parentFiles);
}
exports.getParentFiles = getParentFiles;
