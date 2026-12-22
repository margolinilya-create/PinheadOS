import { keepShortWords, splitLinks } from './boardModel';
import styles from './TaskDialog.module.css';

export function LinkedText({ text }) {
  return (
    <p className={styles.text}>
      {splitLinks(text).map((part, i) => (
        part.link
          ? <a key={i} href={part.text} target="_blank" rel="noopener noreferrer">{part.text}</a>
          : keepShortWords(part.text)
      ))}
    </p>
  );
}
