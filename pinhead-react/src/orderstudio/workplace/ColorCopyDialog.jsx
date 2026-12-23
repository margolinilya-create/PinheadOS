import { useId, useState } from 'react';
import { Dialog } from '../../ui/Drawer';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './Order.module.css';

/**
 * Окно «Копия в другом цвете»: один вопрос — цвет нового изделия.
 * Форма ввода не закрывается промахом мимо окна (правило 01.10, п. 3) —
 * только «Отмена», крестик или Escape. Пустой цвет не даёт создать изделие.
 *
 * @param {{ itemName: string, onSubmit: (color: string) => void, onClose: () => void }} props
 */
export default function ColorCopyDialog({ itemName, onSubmit, onClose }) {
  const [color, setColor] = useState('');
  const inputId = useId();
  const trimmed = color.trim();

  const submit = (e) => {
    e.preventDefault();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <Dialog title="Копия в другом цвете" onClose={onClose} form>
      {(close) => (
        <form className={styles.copyForm} onSubmit={submit}>
          <p className={kit.muted}>
            Новое изделие повторит «{itemName}»: модель, ткань, нанесения и&nbsp;бирки. Количество&nbsp;— с&nbsp;нуля.
          </p>
          <label className={kit.label} htmlFor={inputId}>Цвет нового изделия</label>
          <input
            id={inputId}
            className={kit.input}
            value={color}
            onChange={(e) => setColor(e.target.value)}
            autoComplete="off"
            // Первое поле формы получает фокус (правило проекта)
            autoFocus
          />
          <div className={styles.copyActions}>
            <button type="button" className={ui.btn} onClick={close}>Отмена</button>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={!trimmed}>Создать изделие</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
