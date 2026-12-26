import { describe, it, expect } from 'vitest';
import { orderMoves } from './orderMoves';
import type { SalesOrderStatus } from '../../model/types';

const who = (patch: object) => ({ id: 'me', role: 'manager', active: true, approved: true, is_sales: false, ...patch });
const seller = who({ is_sales: true });
const ms = who({ is_ms: true });
const rop = who({ role: 'rop' });
const director = who({ role: 'director' });
const to = (user: object, status: SalesOrderStatus, created_by = 'me') => orderMoves(user, { id: 'o', status, created_by }).map((m) => m.to);

describe('orderMoves — только разрешённые переходы', () => {
  it('черновик отправляет автор и руководство', () => {
    expect(to(seller, 'draft')).toEqual(['ready_to_launch']);
    expect(to(seller, 'draft', 'other')).toEqual([]);
    expect(to(rop, 'draft', 'other')).toEqual(['ready_to_launch']);
    expect(to(ms, 'draft', 'other')).toEqual([]);
  });

  it('возвращает, запускает и сдаёт МС или директор', () => {
    for (const user of [ms, director]) {
      expect(to(user, 'ready_to_launch')).toEqual(['draft', 'production']);
      expect(to(user, 'production')).toEqual(['done']);
    }
    for (const user of [seller, rop]) {
      expect(to(user, 'ready_to_launch')).toEqual([]);
      expect(to(user, 'production')).toEqual([]);
    }
  });

  it('из сданного и согласования переходов нет', () => {
    for (const status of ['done', 'archived', 'price_review', 'quoted', 'cancel_requested'] as const) expect(to(director, status)).toEqual([]);
  });

  it('отправка и запуск идут через свои экраны, без действия с доски', () => {
    expect(orderMoves(director, { id: 'o', status: 'draft', created_by: null })[0]).toMatchObject({ path: '/sales/o?tab=summary#send' });
    expect(orderMoves(director, { id: 'o', status: 'draft', created_by: null })[0].run).toBeUndefined();
    expect(orderMoves(director, { id: 'o', status: 'ready_to_launch', created_by: null })[1]).toMatchObject({ path: '/sales/o/launch' });
  });
});
