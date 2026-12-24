import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useErpStore } from '../../erp/store/useErpStore';
import { ERP_PERMISSION_LABELS } from '../../erp/types';
import { skuCardFieldLabel } from '../../erp/utils/skuCardFields';
import { SKU_CARD_FILE_ROLE_LABELS, SKU_CARD_STATUS_LABELS } from '../../erp/utils/skuCardLabels';
import { formatDateHuman } from '../../erp/utils/time';
import { confirm } from '../../store/useConfirmStore';
import { toast } from '../../store/useToastStore';
import { typograph } from '../../utils/typograph';
import { Drawer } from '../../ui/Drawer';
import { Icon } from '../../ui/Icon';
import { Empty, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { Field, MoreMenu } from '../parts';
import admin from '../Admin.module.css';
import { askSave } from './leaveForm';
import { cardErrors, cardPatch, CARD_FIELDS, CATEGORIES, toCardDraft } from './modelCard';
import styles from './Models.module.css';

const TABS = [['about', 'Описание'], ['files', 'Файлы'], ['orders', 'Заказы'], ['history', 'История']];

function Note({ icon, bad, title, text, children }) {
  return (
    <div className={`${styles.note} ${bad ? styles.bad : ''}`}>
      <Icon name={icon} />
      <span><b>{title}</b><small>{text}</small></span>
      {children}
    </div>
  );
}

/** Карточка модели. Открыта по адресу `?tab=sku&card=<id>`, поэтому ссылкой на неё можно поделиться */
export function ModelPanel({ card, noPrice, can, onClose }) {
  const canEdit = can('sku.edit');
  // Только своё: карточка перечитывается после открытия, и чужая свежая правка не должна стать «нашей»
  const [edits, setEdits] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('about');
  // undefined — ещё грузится, null — не загрузилось
  const [detail, setDetail] = useState();
  const [stats, setStats] = useState();
  const formRef = useRef(null);
  const cardId = card.id;

  const readDetail = useCallback(() => useErpStore.getState().loadSkuCardDetail(cardId).then(setDetail), [cardId]);
  const readStats = useCallback(() => useErpStore.getState().loadSkuCardStats(cardId).then(setStats), [cardId]);
  useEffect(() => { void readDetail(); void readStats(); }, [readDetail, readStats]);

  const draft = { ...toCardDraft(card), ...edits };
  const patch = cardPatch(card, draft);
  const dirty = Object.keys(patch).length > 0;
  const change = (key, value) => { setEdits({ ...edits, [key]: value }); setErrors({}); };

  const write = async (values, done) => {
    setBusy(true);
    const ok = await useErpStore.getState().saveSkuCard(cardId, values);
    setBusy(false);
    if (ok) toast.success(done);
    return ok;
  };
  const save = async (close) => {
    if (busy || !dirty) return;
    const found = cardErrors(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      setTab('about');
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    if (await write(patch, 'Сохранено')) close(true);
  };
  const setStatus = async (status, question, done) => {
    if (await confirm(question) && await write({ status }, `${card.name}: ${done}`)) void readDetail();
  };
  const publish = () => setStatus('active', {
    title: 'Выпустить в работу?',
    message: `${card.name}: модель можно будет выбрать в заказах.${noPrice ? ' Цены у неё пока нет.' : ''}`,
    confirmLabel: 'Выпустить',
  }, 'модель в работе');
  const archive = () => setStatus('archived', {
    title: 'Убрать в архив?',
    message: `${card.name}: в новых заказах модель не выбрать. Прежние заказы останутся, вернуть её можно в любой момент.`,
    confirmLabel: 'В архив',
    variant: 'danger',
  }, 'модель в архиве');

  const onTabKeys = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const tabs = [...e.currentTarget.querySelectorAll('[role="tab"]')];
    const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
    next.focus();
    next.click();
  };

  const about = () => (
    <>
      <Field label="Название" maxLength={120} disabled={!canEdit} value={draft.name} error={errors.name} onChange={(e) => change('name', e.target.value)} />
      <div className={kit.fields}>
        <label className={kit.field}>
          Категория
          <Select disabled={!canEdit} value={draft.category} onChange={(e) => change('category', e.target.value)}>
            <option value="">Не&nbsp;выбрана</option>
            {card.category && !CATEGORIES.some((c) => c.id === card.category) && <option value={card.category}>{card.category}</option>}
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </label>
        {CARD_FIELDS.map(({ key, label, number }) => (
          <Field
            key={key} label={label} disabled={!canEdit} value={draft[key]} error={errors[key]} onChange={(e) => change(key, e.target.value)}
            {...(number && { type: 'number', min: 0, inputMode: 'numeric' })}
          />
        ))}
      </div>
      <label className={kit.field}>
        Описание
        <textarea className={kit.input} rows={4} disabled={!canEdit} value={draft.description} onChange={(e) => change('description', e.target.value)} />
      </label>
      {!canEdit && <p className={kit.hint}>Менять может тот, у&nbsp;кого есть право «{typograph(ERP_PERMISSION_LABELS['sku.edit'])}».</p>}
    </>
  );

  const files = (detail?.files ?? []).filter((f) => !f.superseded_at);
  const loading = <p className={kit.muted} role="status">Загружаем…</p>;
  const failed = (title, retry) => <Empty alert title={title} text="Проверьте связь и попробуйте ещё раз."><button type="button" className={ui.btn} onClick={retry}><Icon name="refresh" />Повторить</button></Empty>;
  const views = {
    about,
    files: () => {
      if (!detail) return loading;
      if (!files.length) return <Empty title="Файлов пока нет" text="Лекала, техпаспорт и фото образца приходят из разработки." />;
      return files.map((f) => (
        <div key={f.id} className={admin.invite}>
          <span className={admin.who}><b>{f.file_name || f.file_path}</b><small>{SKU_CARD_FILE_ROLE_LABELS[f.role] ?? f.role}</small></span>
          <span className={kit.muted}>Версия {f.version}</span>
        </div>
      ));
    },
    orders: () => {
      if (stats === undefined) return loading;
      if (!stats) return failed('Не удалось загрузить заказы модели', () => { setStats(undefined); void readStats(); });
      if (!stats.orders) return <Empty title="Заказов ещё не было" text="Здесь будет видно, сколько заказов и изделий по модели и когда был последний." />;
      return (
        <dl className={styles.stats}>
          <div><dt>Заказов</dt><dd>{stats.orders.toLocaleString('ru-RU')}</dd></div>
          <div><dt>Изделий</dt><dd>{stats.qty.toLocaleString('ru-RU')}</dd></div>
          <div><dt>Последний заказ</dt><dd>{stats.lastOrderAt ? formatDateHuman(stats.lastOrderAt) : 'Нет даты'}</dd></div>
        </dl>
      );
    },
    history: () => {
      if (!detail) return loading;
      // Стор отдаёт сбой истории пустым списком, но версия выше первой без записей не бывает
      if (!detail.versions.length && card.card_version > 1) return failed('Не удалось загрузить историю', () => { setDetail(undefined); void readDetail(); });
      if (!detail.versions.length) return <Empty title="Правок ещё не было" text="Здесь будет видно, что и когда поменяли." />;
      return detail.versions.map((v) => (
        <div key={v.id} className={admin.invite}>
          <span className={admin.who}><b>Версия {v.version}</b><small>{v.changed_fields.map((f) => skuCardFieldLabel(f).toLowerCase()).join(', ')}</small></span>
          <span className={kit.muted}>{formatDateHuman(v.created_at)}</span>
        </div>
      ));
    },
  };

  return (
    <Drawer
      narrow form title={card.name} sub={`Артикул ${card.code}, версия ${card.card_version}`} locked={busy} onClose={onClose}
      guard={(close) => !dirty || askSave(() => save(close))}
      actions={(close) => can('sku.archive') && card.status !== 'archived' && <MoreMenu close={close} items={[{ icon: 'archive', label: 'В архив', run: archive }]} />}
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={close}>Закрыть</button>
          {canEdit && <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} aria-disabled={!dirty || undefined} onClick={() => save(close)}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>}
        </>
      )}
    >
      {card.status !== 'active' && (
        <Note
          icon={card.status === 'draft' ? 'alert' : 'archive'} title={SKU_CARD_STATUS_LABELS[card.status]}
          text={card.status === 'draft' ? 'Заполните описание и\u00a0выпустите модель, тогда её можно будет выбрать в\u00a0заказе.' : 'В\u00a0новых заказах её не\u00a0выбрать, прежние остались.'}
        >
          {can('sku.publish') && (
            <button type="button" className={`${ui.btn} ${ui.sm}`} disabled={busy} aria-disabled={dirty || undefined} title={dirty ? 'Сначала сохраните изменения' : undefined} onClick={() => (dirty ? toast.warning('Сначала сохраните изменения') : publish())}>
              Выпустить в&nbsp;работу
            </button>
          )}
        </Note>
      )}
      {noPrice && (
        <Note bad icon="alert" title="Нет цены" text={'Заказ по\u00a0этой модели не\u00a0посчитать, пока артикула нет в\u00a0каталоге цен.'}>
          <Link className={`${ui.btn} ${ui.sm}`} to="/sku">Каталог моделей и&nbsp;цен</Link>
        </Note>
      )}
      <div className={`${kit.seg} ${styles.tabs}`} role="tablist" tabIndex={-1} aria-label="Карточка модели" onKeyDown={onTabKeys}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`model-${id}`} aria-controls="model-panel" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <section ref={formRef} id="model-panel" role="tabpanel" aria-labelledby={`model-${tab}`} className={admin.sect}>{views[tab]()}</section>
    </Drawer>
  );
}
