// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { readSource, sourceFiles, SRC_DIR } from '../testutil/sourceFiles';

/**
 * Раздел «Оформление заказа» не берёт из ERP ничего: ни кода, ни примитивов, ни стилей.
 * Свои детали раздела — в `src/ui/`. Типы (`import type`) стираются при сборке и разрешены.
 *
 * Причина — вес: модуль, который импортируют и оболочка ERP, и ленивый чанк Order, сборщик
 * выносит в отдельный чанк критического пути ERP. Замеры: `SIZE_PRESETS` из формы ERP +250 Б
 * gzip к оболочке (28.09); примитивы ERP на экранах заказа +347 Б к её CSS (23.12).
 *
 * Исключения — места, где связь с ERP и есть назначение модуля: мост (`bridge/tzToErpDraft.ts`),
 * оболочка с единой админкой (`OrderStudioApp.jsx`) и шлюз запуска (`bridge/erpGateway.ts`): ровно
 * пять модулей ERP списком, грузится только `import('./erpGateway')` из `bridge/launch.ts`.
 * Почему шлюз, а не три `import()` прямо в `launch.ts`, — шапка шлюза.
 *
 * Редакторы и панели изделия лежат вне `orderstudio/`, но грузятся тем же чанком — сторож смотрит и их.
 * Цель импорта разрешается `path.resolve` от каталога модуля, а не регэкспом префикса: `../../../erp/…`
 * и `/src/erp/…` — та же цель.
 */
const ROOTS: ReadonlyArray<{ dir: string; label: string }> = [
  { dir: join(SRC_DIR, 'orderstudio'), label: 'Order v4' },
  { dir: join(SRC_DIR, 'ui'), label: 'общие детали нового дизайна' },
  { dir: join(SRC_DIR, 'components', 'editors'), label: 'редакторы (SkuEditor, экспресс)' },
  { dir: join(SRC_DIR, 'components', 'steps', 'garment'), label: 'панели изделия' },
];
const ALLOWED_FILES = new Set(['orderstudio/bridge/tzToErpDraft.ts', 'orderstudio/OrderStudioApp.jsx']);

/** Шлюз запуска: единственный модуль Order со стором ERP — и только эти модули ERP */
const GATEWAY = 'orderstudio/bridge/erpGateway.ts';
const GATEWAY_MODULES: ReadonlySet<string> = new Set([
  'erp/lazyScreen',
  'erp/store/useErpStore',
  'erp/screens/orders/create/orderPayload',
  'erp/utils/garmentSource',
  'erp/utils/statusUi',
]);
/** Кто и как грузит шлюз: только `launch.ts`, только `import()` */
const GATEWAY_IMPORTERS: Record<string, string> = { 'orderstudio/bridge/launch.ts': './erpGateway' };

/**
 * Рантайм-импорты, все три формы:
 * - `import X from '…'`, `import {…} from …`, side-effect `import '…css'`;
 * - реэкспорт `export {…} from '…'` / `export * from …`;
 * - динамический `import('…')`.
 * `import type` и `export type` стираются при сборке и не попадают в список.
 */
// Кавычки любые, но парные (`(['"])…\1`): класс только с `'` пропускал
// `import … from "…/erp/…"` — сторож обходился сменой кавычек.
const STATIC_IMPORT = /^import\s+(?!type\b)(?:[^;]*?from\s+)?(['"])([^'"]+)\1/gm;
const REEXPORT = /^export\s+(?!type\b)[^;]*?from\s+(['"])([^'"]+)\1/gm;
const DYNAMIC_IMPORT = /\bimport\(\s*(['"])([^'"]+)\1\s*\)/g;

/** Путь с `/` от src */
function fromSrc(abs: string): string {
  return relative(SRC_DIR, abs).split(sep).join('/');
}

/**
 * Цель импорта `spec` из модуля `rel` — путь от src, если она внутри `src/erp`,
 * иначе `null` (пакеты, свои модули Order). Относительный путь — от каталога
 * модуля, `/…` — от корня проекта (так его разрешает Vite).
 */
function erpTarget(rel: string, spec: string): string | null {
  let abs: string;
  if (spec.startsWith('.')) abs = resolve(SRC_DIR, dirname(rel), spec);
  else if (spec.startsWith('/')) abs = resolve(process.cwd(), `.${spec}`);
  else return null;
  const target = fromSrc(abs);
  return target === 'erp' || target.startsWith('erp/') ? target : null;
}

/** Рантайм-импорты ERP модуля `rel` — цели путями от src */
function runtimeErpImports(rel: string, text: string): string[] {
  return [STATIC_IMPORT, REEXPORT, DYNAMIC_IMPORT]
    .flatMap((re) => [...text.matchAll(re)].map((m) => erpTarget(rel, m[2])))
    .filter((t): t is string => t !== null);
}

/** Недопустимые рантайм-импорты ERP модуля `rel`; шлюзу — ровно его список */
function violations(rel: string, text: string): string[] {
  if (ALLOWED_FILES.has(rel)) return [];
  return runtimeErpImports(rel, text).filter((target) => rel !== GATEWAY || !GATEWAY_MODULES.has(target));
}

/** Импорты шлюза модулем `rel`: статические (запрещены всем) и динамические */
const GATEWAY_STATIC = /^(?:import|export)\s+(?!type\b)[^;]*?from\s+(['"])([^'"]*erpGateway)\1/gm;
const GATEWAY_DYNAMIC = /\bimport\(\s*(['"])([^'"]*erpGateway)\1\s*\)/g;
function gatewayImports(text: string): { static: string[]; dynamic: string[] } {
  return {
    static: [...text.matchAll(GATEWAY_STATIC)].map((m) => m[2]),
    dynamic: [...text.matchAll(GATEWAY_DYNAMIC)].map((m) => m[2]),
  };
}

/** Модули всех корней: путь от src и текст */
function scanned(): { rel: string; text: string; label: string }[] {
  return ROOTS.flatMap(({ dir, label }) => sourceFiles(dir).map((f) => ({ rel: fromSrc(f), text: readSource(f), label })));
}

const EXPRESS = 'components/editors/ExpressCalc.jsx';
const COLOR_PICKER = 'components/steps/garment/ColorPicker.jsx';

describe('Order v4 не импортирует рантайм ERP', () => {
  it('сторож видит и тип, и рантайм-импорт, и реэкспорт, и динамический импорт', () => {
    const r = 'orderstudio/screens/PrintRow.jsx';
    expect(runtimeErpImports(r, "import type { X } from '../../erp/types';")).toEqual([]);
    expect(runtimeErpImports(r, "import { SIZE_PRESETS } from '../../erp/utils/orderForm';")).toEqual(['erp/utils/orderForm']);
    expect(runtimeErpImports(r, "import '../../erp/erp.module.css';")).toEqual(['erp/erp.module.css']);
    expect(runtimeErpImports(r, "export { SIZE_PRESETS } from '../../erp/utils/orderForm';")).toEqual(['erp/utils/orderForm']);
    expect(runtimeErpImports(r, "export * from '../../erp/utils/orderForm';")).toEqual(['erp/utils/orderForm']);
    expect(runtimeErpImports(r, "export type { X } from '../../erp/types';")).toEqual([]);
    expect(runtimeErpImports('orderstudio/OrderStudioApp.jsx', "const S = lazy(() => import('../erp/screens/AdminScreen'));"))
      .toEqual(['erp/screens/AdminScreen']);
    // Двойные кавычки — та же форма: иначе сторож обходится сменой кавычек
    expect(runtimeErpImports(r, 'import { useErpStore } from "../../erp/store/useErpStore";')).toEqual(['erp/store/useErpStore']);
    expect(runtimeErpImports(r, 'export * from "../../erp/utils/orderForm";')).toEqual(['erp/utils/orderForm']);
    expect(runtimeErpImports('orderstudio/OrderStudioApp.jsx', 'const S = lazy(() => import("../erp/screens/AdminScreen"));'))
      .toEqual(['erp/screens/AdminScreen']);
    // пакеты и свои модули — не ERP; путь от корня проекта — ERP
    expect(runtimeErpImports(r, "import { create } from 'zustand';\nimport { x } from '../model/types';")).toEqual([]);
    expect(runtimeErpImports(r, "import { useErpStore } from '/src/erp/store/useErpStore';")).toEqual(['erp/store/useErpStore']);
  });

  it('цель разрешается от каталога модуля, а не по префиксу', () => {
    expect(erpTarget(EXPRESS, '../../erp/store/useErpStore')).toBe('erp/store/useErpStore');
    expect(erpTarget(COLOR_PICKER, '../../../erp/store/useErpStore')).toBe('erp/store/useErpStore');
    // `../../erp/…` из steps/garment уводит в `src/components/erp` — это не ERP
    expect(erpTarget(COLOR_PICKER, '../../erp/store/useErpStore')).toBeNull();
    // окольный путь в ERP — всё равно ERP
    expect(erpTarget(EXPRESS, './sku/../../../erp/utils/orderForm')).toBe('erp/utils/orderForm');
    expect(erpTarget(EXPRESS, '../../erp')).toBe('erp');
  });

  it('стор, примитивы и стили ERP запрещены во всех трёх формах; оболочке и мосту можно', () => {
    const cases: [string, string][] = [
      ['orderstudio/screens/SalesList.jsx', '../../erp'], ['ui/kit.jsx', '../erp'], [EXPRESS, '../../erp'], [COLOR_PICKER, '../../../erp'],
    ];
    for (const [rel, erp] of cases) {
      expect(violations(rel, `import { useErpStore } from '${erp}/store/useErpStore';`), rel).toEqual(['erp/store/useErpStore']);
      expect(violations(rel, `export { useErpStore } from '${erp}/store/useErpStore';`), rel).toEqual(['erp/store/useErpStore']);
      expect(violations(rel, `const m = await import('${erp}/store/useErpStore');`), rel).toEqual(['erp/store/useErpStore']);
      expect(violations(rel, `import { Button } from '${erp}/components/Button';\nimport s from '${erp}/erp.module.css';`), rel)
        .toEqual(['erp/components/Button', 'erp/erp.module.css']);
    }
    expect(violations('orderstudio/OrderStudioApp.jsx', "const S = lazy(() => import('../erp/screens/AdminScreen'));")).toEqual([]);
    // разрешение оболочки — по полному пути: одноимённый файл в другом корне его не получает
    expect(violations('components/editors/OrderStudioApp.jsx', "const S = lazy(() => import('../../erp/screens/AdminScreen'));"))
      .toEqual(['erp/screens/AdminScreen']);
  });

  it('корни сканирования не пусты и видят редакторы и панели', () => {
    const rels = new Set(scanned().map((m) => m.rel));
    for (const { dir, label } of ROOTS) expect(sourceFiles(dir).length, label).toBeGreaterThan(3);
    for (const rel of [EXPRESS, COLOR_PICKER, 'components/editors/SkuEditor.jsx', 'orderstudio/bridge/launch.ts']) {
      expect(rels.has(rel), rel).toBe(true);
    }
  });

  it('запуск в производство: стор ERP — только шлюз, ровно его пять модулей', () => {
    const imp = (target: string) => `import { x } from '${target}';`;
    for (const m of GATEWAY_MODULES) expect(violations(GATEWAY, imp(`../../${m}`))).toEqual([]);
    // шестой модуль ERP — нарушение и для шлюза
    expect(violations(GATEWAY, imp('../../erp/store/domainSlices'))).toEqual(['erp/store/domainSlices']);
    // типы стираются при сборке и разрешены
    expect(violations(GATEWAY, "import type { NewOrderInput } from '../../erp/store/types';")).toEqual([]);
    // разрешение личное: launch.ts и прочим стор ERP запрещён, и динамически тоже
    expect(violations('orderstudio/bridge/launch.ts', "const m = await import('../../erp/store/useErpStore');"))
      .toEqual(['erp/store/useErpStore']);
    expect(violations('orderstudio/screens/SalesCard.jsx', imp('../../erp/store/useErpStore'))).toEqual(['erp/store/useErpStore']);
  });

  it('список модулей шлюза не устарел: erpGateway.ts берёт ровно их', () => {
    const got = runtimeErpImports(GATEWAY, readSource(join(SRC_DIR, GATEWAY))).sort();
    expect(got).toEqual([...GATEWAY_MODULES].sort());
  });

  it('шлюз грузит только launch.ts и только import(): статических импортёров нет', () => {
    expect(gatewayImports("import { loadErpForLaunch } from './erpGateway';").static).toEqual(['./erpGateway']);
    expect(gatewayImports("export * from './erpGateway';").static).toEqual(['./erpGateway']);
    expect(gatewayImports("import type { ErpLaunchModules } from './erpGateway';").static).toEqual([]);
    expect(gatewayImports("const g = await import('./erpGateway');").dynamic).toEqual(['./erpGateway']);

    const found: Record<string, string> = {};
    const bad: string[] = [];
    for (const { rel, text } of scanned()) {
      const g = gatewayImports(text);
      bad.push(...g.static.map((t) => `${rel}: статический ${t}`));
      for (const t of g.dynamic) {
        if (GATEWAY_IMPORTERS[rel] === t) found[rel] = t;
        else bad.push(`${rel}: import(${t})`);
      }
    }
    expect(bad).toEqual([]);
    expect(found).toEqual(GATEWAY_IMPORTERS);
  });

  it('ни один модуль раздела, кроме моста, шлюза и оболочки', () => {
    const bad = scanned()
      .map(({ rel, text, label }) => ({ rel, label, imports: violations(rel, text) }))
      .filter((f) => f.imports.length > 0);
    expect(bad).toEqual([]);
  });
});
