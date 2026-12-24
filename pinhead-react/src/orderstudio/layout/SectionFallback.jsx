import { useLocation } from 'react-router-dom';
import { BoardSkeleton, HeadSkeleton, PageSkeleton } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import { readSalesView } from '../screens/salesView';
import { ordersLabel } from './orderNav';

const TITLES = {
  '/overview': 'Обзор',
  '/dev-board': 'Задачи разработки',
  '/admin': 'Сотрудники и\u00a0доступ',
  '/express': 'Экспресс-расчёт',
  '/fabrics': 'Ткани и\u00a0поставщики',
  '/sku': 'Каталог моделей и\u00a0цен',
  '/order-settings': 'Справочники заказа',
  '/sales-staff': 'Сотрудники продаж',
};

/**
 * Раздел, пока грузится его код: шапка стоит сразу и того же размера, под ней — скелет.
 * Новый раздел — новая строка в `TITLES`; у экрана без общей шапки (заказ) — только скелет.
 */
export function SectionFallback({ user }) {
  const path = useLocation().pathname.replace(/\/+$/, '');
  const title = path === '/sales' ? ordersLabel(user) : TITLES[path];
  if (!title) return <PageSkeleton />;
  const board = path === '/dev-board' || (path === '/sales' && readSalesView() === 'board');
  return (
    <>
      <HeadSkeleton title={title} />
      {board ? <><p className={kit.srOnly} role="status">Загрузка</p><BoardSkeleton /></> : <PageSkeleton />}
    </>
  );
}
