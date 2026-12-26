import { useEffect, useRef, useState } from 'react';
import { handlePossibleUpdate } from '../../../lib/appUpdate';
import kit from '../../../ui/kit.module.css';
import styles from './pdf.module.css';

/** Четче двух точек на пиксель лист не рисуем: память телефона, а разницы не видно */
const MAX_DENSITY = 2;

/** Лист рисуется, когда до него долистали: в ТЗ бывает больше десяти страниц */
function PdfPage({ doc, n, ratio, zoom }) {
  const box = useRef(null);
  const [near, setNear] = useState(false);
  const [text, setText] = useState('');
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: '600px' });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return undefined;
    let alive = true;
    const el = box.current;
    const width = el.clientWidth * Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
    Promise.all([doc.render(n, width), doc.text(n)]).then(([canvas, words]) => {
      if (!alive) return;
      el.replaceChildren(canvas);
      setText(words);
    }).catch((e) => { if (alive) console.error('PdfPages: лист', e); });
    return () => { alive = false; };
  }, [near, doc, n, zoom]);
  return (
    <li>
      <span className={kit.srOnly}>Страница {n} из {doc.ratios.length}. {text}</span>
      <div ref={box} className={styles.page} style={{ aspectRatio: `1 / ${ratio}` }} aria-hidden="true" />
    </li>
  );
}

/** Листы PDF один под другим; `zoom` — крупно, с прокруткой вбок (телефон) */
export default function PdfPages({ blob, zoom }) {
  const [state, setState] = useState({ blob: null, doc: null, failed: false });
  useEffect(() => {
    let alive = true;
    let opened = null;
    import('./pdfPages').then((m) => m.openPdf(blob)).then((doc) => {
      if (!alive) { doc.close(); return; }
      opened = doc;
      setState({ blob, doc, failed: false });
    }).catch((e) => {
      if (!alive) return;
      console.error('PdfPages', e);
      handlePossibleUpdate(e);
      setState({ blob, doc: null, failed: true });
    });
    return () => { alive = false; opened?.close(); };
  }, [blob]);

  const { doc, failed } = state.blob === blob ? state : { doc: null, failed: false };
  if (failed) return <p role="alert" className={`${kit.note} ${kit.noteWarn}`}>Просмотр здесь не&nbsp;открылся, но&nbsp;файл готов: скачайте его или откройте в&nbsp;новой вкладке</p>;
  if (!doc) return <p role="status" className={styles.wait}>Открываем документ…</p>;
  return (
    <ol className={styles.pages} data-zoom={zoom || undefined}>
      {doc.ratios.map((ratio, i) => <PdfPage key={i} doc={doc} n={i + 1} ratio={ratio} zoom={zoom} />)}
    </ol>
  );
}
