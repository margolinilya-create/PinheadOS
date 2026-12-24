import { useEffect, useRef, useState } from 'react';
import { useErpAccess } from '../../erp/store/useErpAccess';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import admin from '../Admin.module.css';
import { Analytics } from './Analytics';
import { Capacity } from './Capacity';
import { Checks } from './Checks';
import { Departments } from './Departments';
import { Dictionaries } from './Dictionaries';
import { LegacySubcontract } from './LegacySubcontract';
import { Models } from './Models';
import styles from './shared.module.css';

const PARTS = {
  depts: Departments,
  capacity: Capacity,
  dicts: Dictionaries,
  bypass: Checks,
  analytics: Analytics,
  sku: Models,
  legacy: LegacySubcontract,
};
const ADD = { depts: ['Добавить участок', 'catalog.edit'], sku: ['Добавить модель', 'sku.edit'] };

/** Настройки «Производства». Кнопка добавления стоит в строке вкладок, панель открывает сама часть */
export default function Production({ part, nav }) {
  const access = useErpAccess();
  const [adding, setAdding] = useState(false);
  const barRef = useRef(null);
  const Part = PARTS[part];
  const [addLabel, addNeeds] = ADD[part] ?? [];

  // На телефоне вкладки прокручиваются вбок: выбранная должна быть видна
  useEffect(() => {
    barRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [part]);

  return (
    <>
      <p className={`${kit.note} ${admin.closed}`}>Раздел «Производство» пока закрыт. Эти настройки начнут работать, когда он&nbsp;откроется.</p>
      <div ref={barRef} className={styles.bar}>
        {nav}
        {addLabel && access.can(addNeeds) && (
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => setAdding(true)}><Icon name="plus" />{addLabel}</button>
        )}
      </div>
      <Part adding={adding} onAddClose={() => setAdding(false)} />
    </>
  );
}
