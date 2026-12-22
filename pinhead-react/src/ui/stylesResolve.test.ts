// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { SRC_DIR, sourceFiles } from '../testutil/sourceFiles';

/**
 * Каждый `styles.X` нового дизайна объявлен в своём CSS-модуле: у забытого класса
 * нет ни ошибки, ни падения — кнопки просто слипаются. Раздел ERP сторожит
 * `erp/stylesResolve.test.ts`
 */
const DIRS = ['ui', 'orderstudio', 'components'].map((d) => join(SRC_DIR, d));
const code = (path: string) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
const declared = (path: string) => new Set([...code(path).matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));

/** `файл: имя.класс` для классов, которых в модуле нет. Имя, занятое в файле ещё и переменной, не судим */
function missing(file: string): string[] {
  const src = code(file);
  return [...src.matchAll(/import\s+(\w+)\s+from\s+'([^']+\.module\.css)';?/g)].flatMap(([line, name, path]) => {
    const body = src.replace(line, '');
    if (new RegExp(`[({,]\\s*${name}\\s*[,)}]|\\b${name}\\s*=>|const ${name}\\b`).test(body)) return [];
    const known = declared(resolve(dirname(file), path));
    return [...new Set([...body.matchAll(new RegExp(`\\b${name}\\.([a-zA-Z]\\w*)`, 'g'))].map((m) => m[1]))]
      .filter((cls) => !known.has(cls))
      .map((cls) => `${relative(SRC_DIR, file)}: ${name}.${cls}`);
  });
}

describe('классы CSS-модулей', () => {
  it('объявлены все, к которым обращается разметка', () => {
    const files = DIRS.flatMap((d) => sourceFiles(d));
    expect(files.length).toBeGreaterThan(200);
    expect(files.flatMap(missing)).toEqual([]);
  }, 20_000);
});
