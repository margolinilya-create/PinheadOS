import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpAccess } from '../../erp/store/useErpAccess';
import { useErpStore } from '../../erp/store/useErpStore';
import { BYPASS_KINDS, ERP_PERMISSION_LABELS } from '../../erp/types';
import { toast } from '../../store/useToastStore';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { typograph } from '../../utils/typograph';
import { CheckPanel } from './CheckPanel';
import styles from './Checks.module.css';

// Подписи свои: `BYPASS_KIND_LABELS` называют нарушение, а здесь названа сама проверка
const CHECKS = {
  material_gate: ['Материалы приняты', 'Цех не\u00a0берёт задание, пока склад не\u00a0принял материал.'],
  tz_gate: ['ТЗ приложено', 'Этап не\u00a0начать, если у\u00a0изделия нет ТЗ.'],
  ship_gate: ['Заказ готов к\u00a0отгрузке', 'Заказ не\u00a0отгрузить, пока не\u00a0закрыты все этапы.'],
};

const stamp = (at) => new Date(at)
  .toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
  .replace(' ', '\u00a0').replace(' в ', ' в\u00a0');

/** Три проверки производства: что снято, где и кем; снятие, возврат и журнал */
export function Checks() {
  const { bypasses, bypassesLoaded, bypassesError, loadBypasses, restoreBypass, orders, loaded, loadError, loadAll } = useErpStore(
    useShallow((s) => ({
      bypasses: s.bypasses, bypassesLoaded: s.bypassesLoaded, bypassesError: s.bypassesError,
      loadBypasses: s.loadBypasses, restoreBypass: s.restoreBypass,
      orders: s.orders, loaded: s.loaded, loadError: s.loadError, loadAll: s.loadAll,
    })),
  );
  const canManage = useErpAccess().can('bypass.manage');
  const [adding, setAdding] = useState(null);
  const [pending, setPending] = useState([]);
  const rootRef = useRef(null);
  const focusNext = useRef(null);

  useEffect(() => { void loadBypasses(); void loadAll(); }, [loadBypasses, loadAll]);
  // Кнопка, на которой стоял фокус, после действия исчезает: переносим его на соседнюю
  useEffect(() => {
    if (!focusNext.current || adding) return;
    const found = focusNext.current.map((key) => rootRef.current?.querySelector(`[data-focus^="${key}"]`)).find(Boolean);
    focusNext.current = null;
    found?.focus();
  });

  if (bypassesError) {
    return (
      <div className={kit.card}>
        <Empty alert title="Не удалось загрузить проверки" text={'Сейчас неизвестно, все\u00a0ли они работают.'}>
          <button type="button" className={ui.btn} onClick={() => { void loadBypasses(); }}><Icon name="refresh" />Повторить</button>
        </Empty>
      </div>
    );
  }
  if (!bypassesLoaded || (!loaded && !loadError)) {
    return <div className={`${kit.card} ${kit.block}`} role="status"><p className={kit.muted}>Проверяем, всё&nbsp;ли работает…</p></div>;
  }

  // Стор отмечает возврат до ответа сервера, а на экране проверка снята, пока он не пришёл
  const shown = bypasses.map((b) => (pending.includes(b.id) ? { ...b, restored_at: null } : b));
  const active = shown.filter((b) => b.restored_at === null);
  const past = shown.filter((b) => b.restored_at !== null);
  const where = (orderId) => {
    if (!orderId) return 'Все заказы';
    const order = orders.find((o) => o.id === orderId);
    return order ? typograph(order.title || order.bitrix_id || order.id.slice(0, 8)) : 'Заказ не\u00a0в\u00a0списке';
  };

  const restore = async (b) => {
    if (pending.includes(b.id)) return;
    setPending((ids) => [...ids, b.id]);
    const ok = await restoreBypass(b.id);
    if (ok) {
      const others = useErpStore.getState().bypasses.some((x) => x.kind === b.kind && x.restored_at === null);
      toast.success(others ? 'Проверка возвращена' : 'Проверка снова работает');
      focusNext.current = [`add:${b.kind}`, `back:${b.kind}`, 'back:'];
    }
    setPending((ids) => ids.filter((id) => id !== b.id));
  };

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={`${kit.card} ${kit.block}`}>
        <p className={kit.muted}>Снимайте проверку, только когда она мешает работать из-за ошибки в&nbsp;системе. Снятие видно всем и&nbsp;действует, пока его не&nbsp;вернут.</p>
        <div>
          {BYPASS_KINDS.map((kind) => {
            const [title, text] = CHECKS[kind];
            const off = active.filter((b) => b.kind === kind);
            const all = off.some((b) => !b.order_id);
            return (
              <section key={kind} className={styles.check} aria-labelledby={`check-${kind}`}>
                <div className={styles.top}>
                  <div className={styles.grow}>
                    <h2 id={`check-${kind}`}>{title}</h2>
                    <p className={kit.muted}>{text}</p>
                  </div>
                  <span className={`${ui.badge} ${off.length ? ui.warn : ui.ok}`}>
                    {!off.length ? 'Работает' : all ? 'Снята для\u00a0всех' : `Снята для\u00a0${off.length}\u00a0${pluralize(off.length, 'заказа', 'заказов', 'заказов')}`}
                  </span>
                  {canManage && !all && (
                    <button type="button" className={`${ui.btn} ${ui.sm}`} data-focus={`add:${kind}`} aria-label={`Снять проверку: ${title}`} onClick={() => setAdding(kind)}>Снять</button>
                  )}
                </div>
                {off.map((b) => (
                  <div key={b.id} className={styles.off}>
                    <div className={styles.grow}>
                      <b>{where(b.order_id)}</b>
                      <span>{typograph(b.reason)}</span>
                      <small>{b.created_by || 'неизвестно'}, {stamp(b.created_at)}</small>
                    </div>
                    {canManage && (
                      <button
                        type="button" className={`${ui.btn} ${ui.sm}`} data-focus={`back:${kind}:${b.id}`} aria-disabled={pending.includes(b.id) || undefined}
                        aria-label={`Вернуть проверку: ${title}, ${where(b.order_id)}`} onClick={() => { void restore(b); }}
                      >
                        <Icon name="undo" />Вернуть
                      </button>
                    )}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
        {!canManage && <p className={kit.muted}>Менять может тот, у&nbsp;кого есть право «{ERP_PERMISSION_LABELS['bypass.manage']}».</p>}
      </div>
      {past.length > 0 && (
        <section className={`${kit.card} ${kit.block}`} aria-labelledby="check-journal">
          <h2 id="check-journal">Журнал</h2>
          <div>
            <div className={`${styles.row} ${styles.cols}`} aria-hidden="true"><span>Проверка</span><span>Причина</span><span>Снял</span><span>Вернул</span></div>
            <ul className={styles.journal}>
              {past.map((b) => (
                <li key={b.id} className={styles.row}>
                  <span><b>{CHECKS[b.kind][0]}</b><small>{where(b.order_id)}</small></span>
                  <span>{typograph(b.reason)}</span>
                  <span><i>Снял </i>{b.created_by || 'неизвестно'}<small>{stamp(b.created_at)}</small></span>
                  <span><i>Вернул </i>{b.restored_by || 'неизвестно'}<small>{stamp(b.restored_at)}</small></span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {adding && (
        <CheckPanel
          kind={adding} title={CHECKS[adding][0]} active={active.filter((b) => b.kind === adding)}
          onDone={(id) => { focusNext.current = [`back:${adding}:${id}`]; }} onClose={() => setAdding(null)}
        />
      )}
    </div>
  );
}
