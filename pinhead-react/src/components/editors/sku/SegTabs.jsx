import { useEffect, useRef } from 'react';
import kit from '../../../ui/kit.module.css';
import t from './skuTable.module.css';

const STEP = { ArrowLeft: -1, ArrowRight: 1 };

/** Вкладки каталога переключателем: стрелки, Home и End переносят выбор вместе с фокусом */
export function SegTabs({ idPrefix, label, tabs, active, onSelect }) {
  const listRef = useRef(null);
  // Ряд на телефоне прокручивается: открытая по адресу вкладка должна быть видна
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  const onKeyDown = (e) => {
    const items = [...e.currentTarget.querySelectorAll('[role="tab"]')];
    const current = items.indexOf(document.activeElement);
    const next = e.key === 'Home' ? items[0]
      : e.key === 'End' ? items.at(-1)
        : STEP[e.key] && current >= 0 ? items.at((current + STEP[e.key]) % items.length) : null;
    if (!next) return;
    e.preventDefault();
    next.focus();
    next.click();
  };

  return (
    <div ref={listRef} className={`${kit.seg} ${t.tabs}`} role="tablist" tabIndex={-1} aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" role="tab" id={`${idPrefix}-tab-${tab.id}`}
          aria-controls={`${idPrefix}-tabpanel`} aria-selected={active === tab.id}
          tabIndex={active === tab.id ? 0 : -1} onClick={() => onSelect(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** Панель открытой вкладки; фокусируемая, потому что внутри бывает одна таблица без управления */
export function SegPanel({ idPrefix, active, className, children }) {
  return (
    <div className={className} id={`${idPrefix}-tabpanel`} role="tabpanel"
      aria-labelledby={`${idPrefix}-tab-${active}`} tabIndex={-1}>
      {children}
    </div>
  );
}
