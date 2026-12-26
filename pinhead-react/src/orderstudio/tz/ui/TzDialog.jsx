import { useMemo, useState } from 'react';
import { useVisiblePart } from '../../../hooks/useVisiblePart';
import { toast } from '../../../store/useToastStore';
import { Icon } from '../../../ui/Icon';
import { ScrollBox } from '../../../ui/ScrollBox';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { saveBlob } from '../../../utils/saveBlob';
import { typograph } from '../../../utils/typograph';
import { downloadArtwork } from '../../api/artworks';
import { ddmm } from '../../payment/paymentText';
import { tzGroups } from '../model/tzGroups';
import { groupColors, groupModel, groupNote } from './tzUiText';
import PdfDialog from './PdfDialog';
import styles from './pdf.module.css';

const MSG_SENT_FAILED = 'ТЗ не\u00a0открылось. Проверьте связь и\u00a0повторите';
const MSG_ENGINE = 'Сборка ТЗ не\u00a0загрузилась. Обновите страницу и\u00a0повторите';

/** Имя файла: номер заказа и номер ТЗ, ASCII */
const fileNameOf = (order, suffix) => `${(order.number || 'PH-draft').replace(/[^\w-]+/g, '_')}-${suffix}.pdf`;

const buildError = (e) => {
  if (e?.name === 'TzPdfError') return `ТЗ не\u00a0собрано: ${e.message}`;
  if (e?.shown) return e.message;
  console.error('ТЗ', e);
  return 'ТЗ не\u00a0собрано: ошибка сборки PDF. Сообщите администратору';
};

/** Понятный отказ: его текст и показываем */
const refuse = (message) => { throw Object.assign(new Error(message), { shown: true }); };

/** Изделия заказа рядом: у каждого ТЗ своя кнопка, выбранная всегда на виду */
function TzList({ groups, current, onPick }) {
  const row = useVisiblePart(current.key);
  return (
    <div className={styles.docs}>
      <ScrollBox label="ТЗ заказа">
        <div ref={row} role="group" aria-label="ТЗ изделий заказа">
          {groups.map((g) => (
            <button key={g.key} type="button" className={kit.group} aria-pressed={g === current} onClick={() => onPick(g.key)}>
              {g.index}. {groupModel(g)}{groupColors(g) && <small>{groupColors(g)}</small>}
            </button>
          ))}
        </div>
      </ScrollBox>
    </div>
  );
}

/**
 * ТЗ заказа: сразу документ выбранного изделия, остальные — кнопками над ним.
 * В черновике PDF собирается в память и никуда не грузится. После отправки показываем
 * только записанный файл: справочники могли смениться, и новая сборка была бы другим ТЗ.
 *
 * @param {{
 *   order: import('../../model/types').SalesOrder, itemKey: string,
 *   catalogs: import('../model/tzDocTypes').TzCatalogs | null, catalogsFailed?: boolean,
 *   today: string, appOrigin: string,
 *   loadEngine: () => Promise<object | null>, onClose: () => void,
 * }} props
 */
export default function TzDialog({ order, itemKey, catalogs, catalogsFailed = false, today, appOrigin, loadEngine, onClose }) {
  const groups = useMemo(() => tzGroups(order), [order]);
  const [picked, setPicked] = useState(null);
  const [allBusy, setAllBusy] = useState(false);
  const current = groups.find((g) => g.key === picked) ?? groups.find((g) => g.items.some((it) => it.key === itemKey)) ?? groups[0];
  const draft = order.status === 'draft';
  const path = current.items[0].tz_pdf_path;
  const input = (gs) => ({ order, groups: gs, catalogs, issuedOn: today, appOrigin });

  const buildDraft = async () => {
    const engine = (await loadEngine()) ?? refuse(MSG_ENGINE);
    return (await engine.buildTzPdf(input([current]))).blob;
  };
  const loadSent = async () => (await downloadArtwork(order.id, path)) ?? refuse(MSG_SENT_FAILED);

  const saveAll = async () => {
    setAllBusy(true);
    try {
      const engine = await loadEngine();
      if (engine) saveBlob(await engine.buildAllTzPdf(input(groups)), fileNameOf(order, 'TZ-all-draft'));
    } catch (e) {
      toast.error(buildError(e));
    } finally {
      setAllBusy(false);
    }
  };

  let build = null;
  if (draft ? catalogs : path) build = draft ? buildDraft : loadSent;
  let empty = <p className={styles.wait}>PDF этого ТЗ не&nbsp;записан</p>;
  if (draft) {
    empty = catalogsFailed
      ? <p role="alert" className={`${kit.note} ${kit.noteErr}`}>Справочники ТЗ не&nbsp;загрузились. Обновите страницу</p>
      : <p role="status" className={styles.wait}>Загружаем справочники ТЗ…</p>;
  }

  return (
    <PdfDialog
      title={typograph(`ТЗ: ${groupModel(current)}`)}
      sub={typograph(`${order.number ? `${order.number}, ` : ''}ТЗ ${current.index} из ${current.total}: ${groupNote(current, catalogs)}`)}
      bar={groups.length > 1 ? <TzList groups={groups} current={current} onPick={setPicked} /> : undefined}
      note={draft
        ? <>Черновик: в&nbsp;цеха ТЗ уйдет, когда заказ отправят в&nbsp;работу</>
        : path && order.sent_at && <>Отправлено {ddmm(order.sent_at)}</>}
      docKey={current.key}
      build={build}
      empty={empty}
      errorText={buildError}
      busyText={draft ? 'Собираем ТЗ…' : 'Открываем ТЗ…'}
      fileName={fileNameOf(order, draft ? `TZ-${current.index}-preview` : `TZ-${current.index}`)}
      extra={draft && catalogs && groups.length > 1 ? (
        <button type="button" className={`${ui.btn} ${styles.all}`} disabled={allBusy} onClick={saveAll}>
          <Icon name="download" />{allBusy ? 'Собираем все ТЗ…' : 'Все ТЗ одним файлом'}
        </button>
      ) : undefined}
      onClose={onClose}
    />
  );
}
