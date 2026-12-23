import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../../../../ui/Drawer';
import styles from './PdfPagesDialog.module.css';

/** Миниатюра рисуется, когда клетка подошла к экрану */
function Thumb({ pages, n, background }) {
  const box = useRef(null);
  const [url, setUrl] = useState(undefined);

  useEffect(() => {
    let alive = true;
    const load = () => pages.thumb(n).then((next) => { if (alive) setUrl(next); });
    if (typeof IntersectionObserver !== 'function') {
      load();
      return () => { alive = false; };
    }
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      load();
    }, { rootMargin: '200px' });
    seen.observe(box.current);
    return () => { alive = false; seen.disconnect(); };
  }, [pages, n]);

  return (
    <span ref={box} className={styles.thumb} style={background ? { background } : undefined} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <small>{url === null ? 'Не открылась' : 'Рисую…'}</small>}
    </span>
  );
}

/**
 * «Выберите макет»: в PDF несколько страниц. `pick.answer(n)` — после закрытия,
 * `null` — отмена. `background` — цвет изделия: белый макет виден на тёмном
 */
export default function PdfPagesDialog({ pick, background }) {
  const chosen = useRef(null);
  const box = useRef(null);
  const { pages } = pick;

  // Окно стоит внутри панели «Нанесения»: без этого Escape закрыл бы и её,
  // а клавиши холста (удаление, отмена) работали бы под окном
  useEffect(() => {
    const node = box.current;
    const stop = (e) => e.stopPropagation();
    node.addEventListener('keydown', stop);
    return () => node.removeEventListener('keydown', stop);
  }, []);

  return (
    <div ref={box}>
      <Dialog wide title="Выберите макет" onClose={() => pick.answer(chosen.current)}>
        {(close) => (
          <ul className={styles.grid}>
            {Array.from({ length: pages.total }, (_, i) => i + 1).map((n) => (
              <li key={n}>
                <button
                  type="button"
                  className={styles.page}
                  aria-label={`Страница ${n} из ${pages.total}`}
                  onClick={() => { chosen.current ??= n; close(); }}
                >
                  <Thumb pages={pages} n={n} background={background} />
                  <span>{n}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </div>
  );
}
