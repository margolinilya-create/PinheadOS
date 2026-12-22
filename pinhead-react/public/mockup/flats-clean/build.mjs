// Флэты для прототипа с обрезкой штриховки рибаны — та же функция, что в рабочем коде
// (pinhead-react/src/orderstudio/design/export/clipRibs.ts). Запуск: node flats-clean/build.mjs <путь к clipRibs.ts>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname);
const require = createRequire(path.join(here, '../../../pinhead-react/package.json'));
const { JSDOM } = require('jsdom');
const win = new JSDOM('').window;
Object.assign(globalThis, { DOMParser: win.DOMParser, XMLSerializer: win.XMLSerializer });
const { clipRibHatching } = await import(process.argv[2] ?? path.join(here, '../../../pinhead-react/src/orderstudio/design/export/clipRibs.ts'));
const src = path.join(here, '../flats');
for (const name of fs.readdirSync(src).filter((n) => n.endsWith('.svg'))) {
  fs.writeFileSync(path.join(here, name), clipRibHatching(fs.readFileSync(path.join(src, name), 'utf8')));
}
