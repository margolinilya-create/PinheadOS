import { useScrollHints } from '../hooks/useScrollHints';
import kit from './kit.module.css';

/**
 * Область, которую прокручивают вбок: край тает там, где содержимое не поместилось.
 * С клавиатуры достижима, только когда есть что прокручивать (WCAG 2.1.1).
 */
export function ScrollBox({ label, children }) {
  const { ref, hints } = useScrollHints();
  return (
    <div
      ref={ref}
      className={kit.tableScroll}
      role="region"
      aria-label={label}
      tabIndex={hints.left || hints.right ? 0 : undefined}
      data-left={hints.left || undefined}
      data-right={hints.right || undefined}
    >
      {children}
    </div>
  );
}
