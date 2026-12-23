// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { readSource, sourceFiles, SRC_DIR } from '../../testutil/sourceFiles';

/**
 * Сторож стилей оболочки «ТЗ».
 *  1. `.main` обязан обнулять `--header-h`: липкие панели визарда и каталога
 *     считают отступ от шапки в 52 px, а в оболочке шапка не липкая — без нуля
 *     под ней остаётся щель.
 *  2. `--preview-bar-h` (превью роли убрано) не встречается ни в одном CSS.
 *  3. Примитивы ERP внутри раздела (подтверждения, скелеты) живут на именах токенов
 *     ERP; каждое имя обязано быть у `.bridge` или в `src/ui/theme.module.css`,
 *     иначе примитив молча возьмёт значение из `:root`.
 */
const ORDER_CSS = readSource(join(SRC_DIR, 'orderstudio', 'layout', 'OrderLayout.module.css'));
const THEME_CSS = readSource(join(SRC_DIR, 'ui', 'theme.module.css'));
const ERP_CSS = readSource(join(SRC_DIR, 'erp', 'erp.module.css'));

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Тело первого блока с данным селектором */
function block(css: string, selector: string): string {
  const clean = stripComments(css);
  const start = clean.indexOf(`${selector} {`);
  if (start < 0) return '';
  const open = clean.indexOf('{', start);
  return clean.slice(open + 1, clean.indexOf('}', open));
}

/** Пользовательские свойства блока: имя -> значение без лишних пробелов */
function customProps(body: string): Record<string, string> {
  const props: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    props[m[1]] = m[2].replace(/\s+/g, ' ').trim();
  }
  return props;
}

describe('OrderLayout.module.css', () => {
  it('.main обнуляет --header-h', () => {
    expect(block(ORDER_CSS, '.main')).toMatch(/--header-h:\s*0px;/);
  });

  it('--preview-bar-h не встречается ни в одном CSS', () => {
    const offenders = sourceFiles(SRC_DIR, { ext: /\.css$/ })
      .filter((p) => readSource(p).includes('--preview-bar-h'));
    expect(offenders).toEqual([]);
  });

  it('у примитивов ERP внутри раздела есть каждый токен их палитры — старым именем в .bridge или в теме', () => {
    const erp = Object.keys(customProps(block(ERP_CSS, ':global(html) .shell')));
    const mine = { ...customProps(block(ORDER_CSS, '.bridge')), ...customProps(stripComments(THEME_CSS)) };
    expect(erp.length).toBeGreaterThan(30);
    // Меню ERP сюда не попадает, голубой и «опасная» кнопка одинаковы в обоих разделах — берутся из `index.css`
    const common = /^--(nav-|bg-cyan$|color-cyan-ink$|btn-danger-)/;
    expect(erp.filter((name) => !(name in mine) && !common.test(name))).toEqual([]);
  });

  /**
   * Доступ к разделу читает входной чанк (`config/shellChoice.ts`, веха 8, К1)
   * из `salesAccess.ts`, а не из `orderNav.ts`: модуль попадает в чанк целиком,
   * и меню с гейтами раздела уехали бы во вход (замер задачи 5: +3428 Б).
   * В `salesAccess.ts` нет рантайм-импортов (`import type` стирается при сборке)
   */
  const runtimeImports = (src: string) => [
    ...[...src.matchAll(/^\s*import\s+(?!type\b)[^;]*;?/gm)].map((m) => m[0].trim()),
    ...[...src.matchAll(/^\s*export\s+(?!type\b)[^;]*\bfrom\s[^;]*;?/gm)].map((m) => m[0].trim()),
    ...(/\bimport\s*\(/.test(src) ? ['import()'] : []),
  ];

  it('salesAccess.ts без рантайм-импортов — его читает входной чанк', () => {
    const access = readSource(join(SRC_DIR, 'orderstudio', 'layout', 'salesAccess.ts'));
    expect(runtimeImports(access)).toEqual([]);
    // Сторож видит импорт (мутация)
    expect(runtimeImports("import { x } from './orderNav';")).toHaveLength(1);
    expect(runtimeImports("import type { x } from './orderNav';")).toEqual([]);
  });

  it('выбор оболочки берёт доступ из salesAccess, а не из orderNav', () => {
    const shell = readSource(join(SRC_DIR, 'config', 'shellChoice.ts'));
    expect(shell).toMatch(/from '\.\.\/orderstudio\/layout\/salesAccess'/);
    expect(shell).not.toMatch(/layout\/orderNav/);
  });
});
