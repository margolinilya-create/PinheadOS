import ScrollTable from './ScrollTable';
import { Icon } from '../../../ui/Icon';
import { Select } from '../../../ui/kit';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import SupplierName from './SupplierName';
import t from './skuTable.module.css';

/** Вкладка «Отделочная ткань»: рибана и кашкорсе — за метр, воротник — за штуку */
export default function SkuTrimsTab({ trimCatalog, changedTrims, updateTrim, addTrim, deleteTrim, readOnly = false }) {
  return (
    <div className={t.body}>
    <div className={`${kit.card} ${kit.block}`}>
      <div className={t.toolbar}>
        <span className={t.count}>Отделок: {trimCatalog.length}</span>
        <span className={t.spacer} />
        {!readOnly && (
          <button type="button" className={ui.btn} onClick={addTrim}><Icon name="plus" />Добавить отделку</button>
        )}
      </div>
        <ScrollTable label="Отделочные ткани" readOnly={readOnly}>
          <table className={`${kit.table} ${t.table}`}>
            <thead>
              <tr>
                <th scope="col">Название</th>
                <th scope="col">Поставщик</th>
                <th scope="col">Вид</th>
                <th scope="col">Цена, ₽</th>
                <th scope="col">Ед.</th>
                <th scope="col">м/кг</th>
                <th scope="col"><span className={kit.srOnly}>Удалить</span></th>
              </tr>
            </thead>
            <tbody>
              {trimCatalog.map((tr, i) => (
                <tr key={tr.code + i} className={changedTrims.has(i) ? t.changed : undefined}>
                  <td>{tr.name}</td>
                  <td><SupplierName name={tr.supplier} /></td>
                  <td>
                    <Select value={tr.kind || ''} aria-label={`Вид отделки: ${tr.name}`}
                      onChange={(e) => updateTrim(i, 'kind', e.target.value || null)}>
                      <option value="">по названию</option>
                      <option value="ribana">рибана</option>
                      <option value="kashkorse">кашкорсе</option>
                      <option value="collar">воротник</option>
                    </Select>
                  </td>
                  <td>
                    <input className={`${t.input} ${t.numInput}`} type="number" step="0.01" min="0" value={tr.priceRub ?? ''}
                      aria-label={`Цена: ${tr.name}`}
                      onChange={(e) => updateTrim(i, 'priceRub', Number(e.target.value) || 0)} />
                    {!(tr.priceRub > 0) && tr.priceUSD > 0 && (
                      <div className={t.legacy}>было {tr.priceUSD} $&nbsp;— проверить: цена за&nbsp;кг?</div>
                    )}
                  </td>
                  <td>
                    <Select value={tr.unit || 'm'} aria-label={`Единица: ${tr.name}`}
                      onChange={(e) => updateTrim(i, 'unit', e.target.value)}>
                      <option value="m">за метр</option>
                      <option value="pcs">за штуку</option>
                    </Select>
                  </td>
                  <td>
                    {tr.unit === 'pcs' ? <span className={t.dim}>—</span> : (
                      <input className={`${t.input} ${t.numInput}`} type="number" step="0.01" min="0" value={tr.mPerKg ?? ''}
                        aria-label={`Метров в килограмме: ${tr.name}`}
                        onChange={(e) => updateTrim(i, 'mPerKg', Number(e.target.value) || null)} />
                    )}
                  </td>
                  <td>
                    <button type="button" className={kit.iconBtn} aria-label={`Удалить отделку: ${tr.name}`}
                      onClick={() => deleteTrim(i)}><Icon name="trash" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollTable>
      <p className={t.hint}>Рибана&nbsp;— футболкам и&nbsp;лонгам, кашкорсе&nbsp;— худи и&nbsp;свитшотам, воротник&nbsp;— поло и&nbsp;регбийкам (в&nbsp;штуках). Отделка берётся у&nbsp;поставщика выбранной ткани.</p>
    </div>
    </div>
  );
}
