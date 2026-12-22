import t from './skuTable.module.css';

/** Флажки зон нанесения модели (окно «Зоны нанесения» и карточка модели) */
export default function ZoneChecks({ zones, selected, onToggle, label }) {
  return (
    <div className={t.checks} role="group" aria-label={label}>
      {zones.map((z) => (
        <label key={z.id} className={t.check}>
          <input type="checkbox" checked={selected.includes(z.id)} onChange={() => onToggle(z.id)} />
          <span>{z.name}</span>
        </label>
      ))}
    </div>
  );
}
