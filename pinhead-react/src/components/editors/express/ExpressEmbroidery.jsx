import kit from '../../../ui/kit.module.css';
import QtyField from './QtyField';

/** Параметры вышивки: размер — от площади считаются стежки и цена */
export default function ExpressEmbroidery({ entry, onParam }) {
  return (
    <div className={kit.fields}>
      <QtyField label="Ширина, мм" value={entry.width_mm} onChange={(v) => onParam('width_mm', v)} />
      <QtyField label="Высота, мм" value={entry.height_mm} onChange={(v) => onParam('height_mm', v)} />
    </div>
  );
}
