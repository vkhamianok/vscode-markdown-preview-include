import path = require('path')

const includedFilesByParent: Map<string, Set<string>> = new Map<string, Set<string>>()
const parentFiles: Set<string> = new Set<string>()

export function normalizeFile(file: string): string {
    const normalized = path.resolve(file)
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

export function beginParentRender(parentFile: string): void {
    const normalizedParentFile = normalizeFile(parentFile)
    parentFiles.add(normalizedParentFile)
    includedFilesByParent.set(normalizedParentFile, new Set<string>())
}

export function registerIncludedFile(parentFile: string, includedFile: string): void {
    const normalizedParentFile = normalizeFile(parentFile)
    let includedFiles = includedFilesByParent.get(normalizedParentFile)
    if (includedFiles === undefined) {
        includedFiles = new Set<string>()
        includedFilesByParent.set(normalizedParentFile, includedFiles)
    }
    includedFiles.add(normalizeFile(includedFile))
}

export function isIncludedFile(file: string): boolean {
    const normalizedFile = normalizeFile(file)
    for (const includedFiles of includedFilesByParent.values()) {
        if (includedFiles.has(normalizedFile)) {
            return true
        }
    }
    return false
}

export function getParentFiles(): string[] {
    return Array.from(parentFiles)
}
