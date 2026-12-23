import { useMemo } from 'react';
import { sendChecklist } from '../tz/model/sendChecklist';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import styles from './Launch.module.css';

/** Пункты, которые экран показывает отдельно: маржа — строкой сводки, мост — в маршруте */
const SHOWN_ELSEWHERE = /^(margin|bridge:)/;

/**
 * Чек-лист «К запуску» в форме факта для МС. Только для чтения и запуск не
 * блокирует: блокирующих у отправленного заказа быть не должно (сервер проверил
 * при отправке), но справочники могли смениться — МС видит это и возвращает
 * менеджеру.
 *
 * @param {{
 *   order: import('../model/types').SalesOrder,
 *   catalogs: import('../tz/model/tzDocTypes').TzCatalogs | null,
 * }} props
 */
export default function LaunchCheck({ order, catalogs }) {
  const items = useMemo(() => {
    if (!catalogs) return null;
    return sendChecklist(order, catalogs, { audience: 'ms', marginPct: null, minMarginPct: null })
      .filter((i) => !SHOWN_ELSEWHERE.test(i.id));
  }, [order, catalogs]);

  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="launch-check">
      <h2 id="launch-check">Проверка заказа</h2>
      {items === null && <p className={kit.muted}>Справочники загружаются…</p>}
      {items?.length === 0 && <p className={`${kit.note} ${kit.noteOk}`}>Замечаний нет</p>}
      {items && items.length > 0 && (
        <ul className={styles.checklist}>
          {items.map((i) => (
            <li key={i.id} className={i.blocking ? styles.blocking : undefined}>
              <Icon name="alert" />
              <span>
                {i.blocking && <span className={kit.srOnly}>Блокирует: </span>}
                {i.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
