import { useState } from 'react';
import { Icon } from './Icon';
import kit from './kit.module.css';

/** Поиск, который живёт в адресе. Переход роутера отложен, поэтому набранное держим у себя: иначе буквы терялись бы */
export function SearchField({ label, placeholder, value, onChange }) {
  const [text, setText] = useState(value);
  const [known, setKnown] = useState(value);
  // Набранное, которое ещё не вернулось из адреса
  const [sent, setSent] = useState([]);
  if (value !== known) {
    const at = sent.indexOf(value);
    setKnown(value);
    setSent(at < 0 ? [] : sent.slice(at + 1));
    if (at < 0) setText(value);
  }
  const type = (e) => {
    setText(e.target.value);
    setSent([...sent, e.target.value]);
    onChange(e.target.value);
  };
  return (
    <label className={kit.search}>
      <Icon name="search" />
      <input type="search" placeholder={placeholder} aria-label={label} value={text} onChange={type} />
    </label>
  );
}
