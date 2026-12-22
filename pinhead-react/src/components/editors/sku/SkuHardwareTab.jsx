import { HARDWARE_GROUPS } from '../../../data/extras';
import ScrollTable from './ScrollTable';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import t from './skuTable.module.css';

/** Вкладка «Фурнитура»: комплектующие по группам, цена за штуку */
export default function SkuHardwareTab({ hardwareCatalog, updateHardware, addHardware, deleteHardware, readOnly = false }) {
  return (
    <div className={t.body}>
      {HARDWARE_GROUPS.map((g) => {
        const items = hardwareCatalog.filter((h) => h.group === g.id);
        return (
          <section key={g.id} className={`${kit.card} ${kit.block}`} aria-labelledby={`sku-hw-${g.id}`}>
            <div className={t.toolbar}>
              <h2 id={`sku-hw-${g.id}`} className={t.groupHead}>
                {g.name}
                <span className={t.groupCount}>{items.length}</span>
              </h2>
              <span className={t.spacer} />
              {!readOnly && (
                <button type="button" className={ui.btn} onClick={() => addHardware(g.id)} aria-label={`Добавить: ${g.name}`}>
                  <Icon name="plus" />Добавить
                </button>
              )}
            </div>
            <ScrollTable label={`Фурнитура: ${g.name}`} readOnly={readOnly}>
              <table className={`${kit.table} ${t.table}`}>
                <thead>
                  <tr>
                    <th scope="col">№</th>
                    <th scope="col">Код</th>
                    <th scope="col">Название</th>
                    <th scope="col">Цена, ₽</th>
                    <th scope="col"><span className={kit.srOnly}>Удалить</span></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((h) => {
                    const realIdx = hardwareCatalog.indexOf(h);
                    return (
                      <tr key={h.code + realIdx}>
                        <td className={`${t.num} ${t.dim}`}>{realIdx + 1}</td>
                        <td className={t.code}>{h.code}</td>
                        <td>
                          <input type="text" className={`${t.input} ${t.name}`} value={h.name} aria-label={`Название: ${h.code}`}
                            onChange={(e) => updateHardware(realIdx, 'name', e.target.value)} />
                        </td>
                        <td>
                          <input className={`${t.input} ${t.numInput}`} type="number" value={h.price} aria-label={`Цена, ₽: ${h.name}`}
                            onChange={(e) => updateHardware(realIdx, 'price', Number(e.target.value) || 0)} />
                        </td>
                        <td>
                          <button type="button" className={kit.iconBtn} aria-label={`Удалить: ${h.name}`}
                            onClick={() => deleteHardware(realIdx)}><Icon name="trash" /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollTable>
          </section>
        );
      })}
    </div>
  );
}
