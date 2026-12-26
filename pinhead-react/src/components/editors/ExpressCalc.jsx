import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHead, PageSkeleton, Seg } from '../../ui/kit';
import PrintMode from './express/PrintMode';
import { INITIAL_ITEM, INITIAL_PRINT } from './express/expressModel';

const ItemMode = lazy(() => import('./express/ItemMode'));
const WorksMode = lazy(() => import('./express/WorksMode'));
const FabricMode = lazy(() => import('./express/FabricMode'));

const MODES = [
  { value: 'print', label: 'Нанесение' },
  { value: 'works', label: 'Обработки' },
  { value: 'fabric', label: 'Ткань на тираж' },
  { value: 'item', label: 'Изделие' },
];
/** С него открывается экран: цена видна сразу, без выбора модели */
const FIRST = MODES[0].value;
const INITIAL = {
  item: INITIAL_ITEM,
  print: INITIAL_PRINT,
  works: { skuCode: '', qty: 100, selected: [] },
  fabric: { skuCode: '', supplier: '', fabricCode: '', qty: 100, big: {} },
};
const SCREENS = { item: ItemMode, print: PrintMode, works: WorksMode, fabric: FabricMode };

/**
 * Экспресс-расчёт `/express` — прикидка цены за минуту, без заказа. Режим — в адресе `?t=`,
 * ввод всех режимов держит экран. Слева параметры, справа липкий итог; детали — `ui/kit`.
 * Бирок здесь нет и не добавляется (К9): цена бирок v4 — по библиотеке.
 */
export default function ExpressCalc() {
  const [search, setSearch] = useSearchParams();
  const [forms, setForms] = useState(INITIAL);
  const asked = search.get('t');
  const mode = MODES.some((m) => m.value === asked) ? asked : FIRST;
  const Screen = SCREENS[mode];

  const changeMode = (next) => setSearch((prev) => {
    const params = new URLSearchParams(prev);
    if (next === FIRST) params.delete('t');
    else params.set('t', next);
    return params;
  });

  return (
    <>
      <PageHead title="Экспресс-расчёт" text={'Цена без заказа: нанесение, обработки, ткань на\u00a0тираж'}>
        <Seg label="Что считаем" value={mode} options={MODES} onChange={changeMode} />
      </PageHead>
      <Suspense fallback={<PageSkeleton />}>
        <Screen form={forms[mode]} onChange={(form) => setForms((prev) => ({ ...prev, [mode]: form }))} />
      </Suspense>
    </>
  );
}
