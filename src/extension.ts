import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { buildGraph, findCycles, countComplexity } from './analyzer';

/**
 * Собирает все .ts, .js и .py файлы в папке, пропуская служебные каталоги.
 *
 * Параметры:
 *   dir (string): путь к директории
 *
 * Возвращаемое значение:
 *   string[]: массив путей к найденным файлам
 *
 * Пример вызова:
 *   const files = collectFiles('/my-project');
 */
function collectFiles(dir: string): string[] {
    const result: string[] = [];
    const skipDirs = new Set(['node_modules', '.git', 'out']);
    const allowedExt = new Set(['.ts', '.js', '.py']);

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!skipDirs.has(entry.name)) {
                result.push(...collectFiles(fullPath));
            }
        } else if (entry.isFile() && allowedExt.has(path.extname(entry.name))) {
            result.push(fullPath);
        }
    }

    return result;
}

/**
 * Активирует плагин в VS Code и регистрирует две команды.
 *
 * Параметры:
 *   context (vscode.ExtensionContext): контекст расширения VS Code
 *
 * Возвращаемое значение:
 *   void
 *
 * Пример вызова:
 *   activate(context);
 */
export function activate(context: vscode.ExtensionContext): void {
    const out = vscode.window.createOutputChannel('Simple Graph Auditor');

    const cmdGraph = vscode.commands.registerCommand('simpleAuditor.checkGraph', () => {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders || folders.length === 0) {
            vscode.window.showWarningMessage('Сначала откройте папку проекта.');
            return;
        }

        const root = folders[0].uri.fsPath;
        const files = collectFiles(root);
        const graph = buildGraph(root, files);
        const cycles = findCycles(graph);

        out.clear();
        out.show(true);
        out.appendLine('=== РЕЗУЛЬТАТ ПРОВЕРКИ ГРАФА ЗАВИСИМОСТЕЙ ===');
        out.appendLine(`Файлов проверено: ${graph.size}`);

        for (const [mod, deps] of graph.entries()) {
            const list = Array.from(deps);
            out.appendLine(`• ${mod} -> [${list.length > 0 ? list.join(', ') : 'нет связей'}]`);
        }

        out.appendLine('');
        if (cycles.length === 0) {
            out.appendLine('Циклов не найдено.');
        } else {
            out.appendLine(`Найдены циклы: ${cycles.join(' | ')}`);
        }
    });

    const cmdComplexity = vscode.commands.registerCommand('simpleAuditor.checkFileComplexity', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('Откройте любой файл в редакторе.');
            return;
        }

        const text = editor.document.getText();
        const score = countComplexity(text);
        const fileName = path.basename(editor.document.fileName);

        out.clear();
        out.show(true);
        out.appendLine(`Файл: ${fileName}`);
        out.appendLine(`Оценка сложности (по ветвлениям и циклам): ${score}`);
    });

    context.subscriptions.push(out, cmdGraph, cmdComplexity);
}

/**
 * Очищает ресурсы при выключении расширения.
 *
 * Параметры:
 *   Нет
 *
 * Возвращаемое значение:
 *   void
 *
 * Пример вызова:
 *   deactivate();
 */
export function deactivate(): void {}