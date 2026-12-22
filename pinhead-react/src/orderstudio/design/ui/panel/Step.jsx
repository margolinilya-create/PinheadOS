import { Icon } from '../../../../ui/Icon';
import styles from '../DesignTab.module.css';

/** Карточка-шаг панели нанесения: номер в круге, после заполнения — галочка */
export default function Step({ n, title, done = false, children }) {
  return (
    <div className={styles.step}>
      <h3 className={styles.stepHead}>
        <span className={`${styles.stepNum}${done ? ` ${styles.stepDone}` : ''}`} aria-hidden="true">{done ? <Icon name="check" /> : n}</span>
        {title}
      </h3>
      <div className={styles.stepBody}>{children}</div>
    </div>
  );
}
