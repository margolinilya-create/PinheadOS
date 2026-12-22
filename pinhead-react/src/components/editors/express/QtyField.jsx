import ExpressField from './ExpressField';

/** Целое от нуля; пустое поле — ноль, чтобы число можно было стереть и набрать заново */
export default function QtyField({ label, value, onChange, ...rest }) {
  return (
    <ExpressField
      type="number"
      inputMode="numeric"
      min="0"
      label={label}
      value={value || ''}
      onChange={(e) => onChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
      {...rest}
    />
  );
}
