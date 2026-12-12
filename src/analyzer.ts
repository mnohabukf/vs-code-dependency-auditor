import * as fs from 'fs';
import * as path from 'path';

/**
 * Находит строки с import / require в тексте файла.
 *
 * Параметры:
 *   code (string): текст исходного файла
 *
 * Возвращаемое значение:
 *   string[]: список найденных импортов
 *
 * Пример вызова:
 *   const list = getImports("import { x } from './helper';");
 *   // Результат: ['./helper']
 */
export function getImports(code: string): string[] {
    const result: string[] = [];
    const lines = code.split('\n');

    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('import ') || trimmed.includes('require(')) {
            const match = trimmed.match(/['"]([^'"]+)['"]/);
            if (match && match[1]) {
                result.push(match[1]);
            }
        }
    }

    return result;
}

/**
 * Строит граф зависимостей файлов в виде Map: ключ — файл, значение — Set его зависимостей.
 *
 * Параметры:
 *   rootDir (string): путь к папке проекта
 *   files (string[]): список путей к файлам проекта
 *
 * Возвращаемое значение:
 *   Map<string, Set<string>>: граф связей между модулями
 *
 * Пример вызова:
 *   const graph = buildGraph('/project', ['/project/a.ts', '/project/b.ts']);
 */
export function buildGraph(rootDir: string, files: string[]): Map<string, Set<string>> {
    const graph = new Map<string, Set<string>>();
    const knownModules = new Set<string>();

    // Сначала регистрируем все файлы без расширения
    for (const file of files) {
        const rel = path.relative(rootDir, file).replace(/\\/g, '/').replace(/\.(ts|js|py)$/, '');
        knownModules.add(rel);
        graph.set(rel, new Set<string>());
    }

    // Затем добавляем рёбра (куда ссылается каждый файл)
    for (const file of files) {
        const currentMod = path
            .relative(rootDir, file)
            .replace(/\\/g, '/')
            .replace(/\.(ts|js|py)$/, '');
        const currentDir = path.posix.dirname(currentMod);
        const content = fs.readFileSync(file, 'utf-8');
        const imports = getImports(content);

        for (const imp of imports) {
            if (!imp.startsWith('.')) {
                continue;
            }
            const targetMod = path.posix
                .normalize(path.posix.join(currentDir, imp))
                .replace(/\.(ts|js|py)$/, '');

            if (knownModules.has(targetMod) && targetMod !== currentMod) {
                graph.get(currentMod)?.add(targetMod);
            }
        }
    }

    return graph;
}

/**
 * Ищет циклические зависимости в графе простым обходом в глубину (DFS).
 *
 * Параметры:
 *   graph (Map<string, Set<string>>): граф зависимостей
 *
 * Возвращаемое значение:
 *   string[]: список найденных циклов в виде читаемых строк
 *
 * Пример вызова:
 *   const cycles = findCycles(graph);
 */
export function findCycles(graph: Map<string, Set<string>>): string[] {
    const cycles: string[] = [];
    const visited = new Set<string>();
    const onStack = new Set<string>();
    const stack: string[] = [];

    function dfs(node: string): void {
        visited.add(node);
        onStack.add(node);
        stack.push(node);

        const neighbors = graph.get(node) || new Set<string>();
        for (const next of neighbors) {
            if (!visited.has(next)) {
                dfs(next);
            } else if (onStack.has(next)) {
                const startIndex = stack.indexOf(next);
                const cyclePath = [...stack.slice(startIndex), next].join(' -> ');
                cycles.push(cyclePath);
            }
        }

        stack.pop();
        onStack.delete(node);
    }

    for (const node of graph.keys()) {
        if (!visited.has(node)) {
            dfs(node);
        }
    }

    return cycles;
}

/**
 * Считает простую оценку сложности кода по количеству ветвлений и циклов.
 *
 * Параметры:
 *   code (string): текст анализируемого файла
 *
 * Возвращаемое значение:
 *   number: итоговая оценка сложности (минимум 1)
 *
 * Пример вызова:
 *   const score = countComplexity("if (a) { for (let i = 0; i < 3; i++) {} }");
 *   // Результат: 3
 */
export function countComplexity(code: string): number {
    let score = 1;
    const lines = code.split('\n');

    for (const line of lines) {
        const t = line.trim();
        if (
            t.startsWith('if ') ||
            t.startsWith('if(') ||
            t.startsWith('else if ') ||
            t.startsWith('for ') ||
            t.startsWith('for(') ||
            t.startsWith('while ') ||
            t.startsWith('while(')
        ) {
            score++;
        }
    }

    return score;
}