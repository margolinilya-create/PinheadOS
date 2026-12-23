import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { clearCatalogsCache } from '../../lib/catalogs';
import { useStore } from '../../store/useStore';
import { Icon } from '../../ui/Icon';
import { Empty, PageHead, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { sanitizeHex } from '../../utils/sanitizeHex';
import { typograph } from '../../utils/typograph';
import { supplierForFabric } from '../catalog/suppliers';
import { categoryNames, fabricCategories, fabricsView, paletteGroups } from './refsModel';
import styles from './FabricsRefs.module.css';

/**
 * «Ткани и поставщики» — только просмотр для всех с продажами. Поставщик, поиск и вид изделия живут
 * в адресе. Цены закупки сюда не выводятся. Каталоги уже в сторе: их ждёт оболочка раздела
 */
export default function FabricsRefs() {
  const [params, setParams] = useSearchParams();
  const { fabrics, skus, suppliers, source, loadCatalogs } = useStore(useShallow((s) => ({
    fabrics: s.fabricsCatalog,
    skus: s.skuCatalog,
    suppliers: s.suppliers,
    source: s.catalogSource,
    loadCatalogs: s.loadCatalogs,
  })));
  const [retrying, setRetrying] = useState(false);

  const query = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const view = fabricsView({ fabrics, skus, supplier: params.get('supplier') ?? '', query, cat });

  const patch = (next, replace = false) => {
    const to = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) to.set(key, value); else to.delete(key);
    }
    setParams(to, { replace });
  };

  const retry = async () => {
    setRetrying(true);
    clearCatalogsCache();
    await loadCatalogs();
    setRetrying(false);
  };

  return (
    <>
      <PageHead
        title="Ткани и поставщики"
        text={typograph('Ткани и цвета из справочника. Только для просмотра.')}
        back={<Link to="/sales" className={kit.back}><Icon name="arrowLeft" />К&nbsp;заказам</Link>}
      />

      {source === 'fallback' && (
        <div className={styles.warn} role="alert">
          <p>{typograph('Справочник не загрузился из базы целиком. Данные ниже могут быть неполными или устаревшими.')}</p>
          <button type="button" className={ui.btn} onClick={retry} disabled={retrying}>
            <Icon name="refresh" />{retrying ? 'Загружаем…' : 'Повторить'}
          </button>
        </div>
      )}

      {fabrics.length === 0 ? (
        <div className={kit.card}>
          <Empty title="Тканей в справочнике нет" text="Они появятся после того, как руководитель заполнит каталог." />
        </div>
      ) : (
        <>
          <div className={`${kit.card} ${kit.block}`}>
            <div className={kit.fields}>
              <label className={kit.field}>
                Поиск по&nbsp;ткани и&nbsp;поставщику
                <input type="search" className={kit.input} value={query} onChange={(e) => patch({ q: e.target.value }, true)} />
              </label>
              <label className={kit.field}>
                Вид изделия
                <Select value={cat} onChange={(e) => patch({ cat: e.target.value })}>
                  <option value="">Все изделия</option>
                  {fabricCategories(fabrics).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </label>
            </div>
            {view.suppliers.length > 0 && (
              <div className={kit.groups} role="group" aria-label="Поставщик">
                {view.suppliers.map((s) => (
                  <button key={s.name} type="button" className={kit.group} aria-pressed={s.name === view.current} onClick={() => patch({ supplier: s.name })}>
                    {typograph(s.name)} <small>{s.count}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          {view.current ? (
            <>
              <Fabrics name={view.current} list={view.list} />
              <Palette name={view.current} palette={supplierForFabric({ supplier: view.current }, suppliers)} />
            </>
          ) : (
            <div className={kit.card}>
              <Empty title="Ничего не нашлось" text="Измените запрос или вид изделия.">
                <button type="button" className={ui.btn} onClick={() => patch({ q: '', cat: '' })}>Сбросить поиск</button>
              </Empty>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Fabrics({ name, list }) {
  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="refs-fabrics-title">
      <h2 id="refs-fabrics-title">{typograph(name)}</h2>
      <p className={kit.label} role="status">{list.length}&nbsp;{pluralize(list.length, 'ткань', 'ткани', 'тканей')}</p>
      <ul className={styles.fabrics} aria-label="Ткани поставщика">
        {list.map((f) => (
          <li key={f.code}>
            <b>{typograph(f.name)}</b>
            <dl>
              <div><dt>Состав</dt><dd>{f.composition ? typograph(f.composition) : 'не\u00a0указан'}</dd></div>
              <div><dt>Плотность</dt><dd>{f.density ? `${f.density}\u00a0г/м²` : 'не\u00a0указана'}</dd></div>
              <div><dt>Изделия</dt><dd>{typograph(categoryNames(f.forCategories).join(', ')) || 'не\u00a0указаны'}</dd></div>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Palette({ name, palette }) {
  if (!palette) return null;
  const groups = paletteGroups(palette);
  const count = groups.reduce((n, g) => n + g.colors.length, 0);
  // Палитра по умолчанию достаётся тканям поставщика, которого ни к одной не привязали
  const own = palette.fabricSupplierNames.some((n) => n.trim() === name);
  const note = own
    ? `Палитра поставщика ${palette.name}.`
    : `Своей палитры у ${name} в справочнике нет, в заказе берётся палитра ${palette.name}.`;
  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="refs-palette-title">
      <h2 id="refs-palette-title">{typograph(`Цвета: палитра ${palette.name}`)}</h2>
      <p className={kit.label}>{count}&nbsp;{pluralize(count, 'цвет', 'цвета', 'цветов')}. {typograph(note)}</p>
      {groups.map((g) => (
        <div key={g.id} className={styles.group}>
          {g.label && <h3>{typograph(g.label)}</h3>}
          <ul className={styles.colors}>
            {g.colors.map((c) => (
              <li key={c.code}>
                <span className={styles.swatch} style={{ background: sanitizeHex(c.hex) }} aria-hidden="true" />
                <span>
                  {typograph(c.name)}
                  <small>{c.code}{c.densities?.length ? `, только ${c.densities.join(' и\u00a0')}\u00a0г/м²` : ''}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
