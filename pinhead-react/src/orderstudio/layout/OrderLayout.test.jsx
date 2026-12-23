import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Переход перезагружает страницу — в jsdom навигации нет; что пишется, проверяет switchToProduction.test
const switchToProduction = vi.fn();
vi.mock('../switchToProduction', () => ({ switchToProduction: (...a) => switchToProduction(...a) }));
// Подтверждение — императивный диалог; ответ задаёт тест
const confirm = vi.fn();
vi.mock('../../store/useConfirmStore', () => ({ confirm: (...a) => confirm(...a) }));

// Скрыто ли «Производство», решает тест: на сайте сейчас скрыто
const sections = vi.hoisted(() => ({ open: false }));
vi.mock('../../config/sections', () => ({ get PRODUCTION_OPEN() { return sections.open; } }));

// Сам виджет — чужой пакет и отдельный чанк; здесь важно, когда он появляется
vi.mock('../../components/shared/DevAnnotations', () => ({ default: () => <div data-testid="notes-widget" /> }));

import OrderLayout from './OrderLayout';
import { useAuthStore } from '../../store/useAuthStore';

function renderLayout(user, path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <OrderLayout user={user}><div>содержимое</div></OrderLayout>
    </MemoryRouter>,
  );
}

const ADMIN = { id: 'u-1', role: 'admin', name: 'Илья', active: true, approved: true, is_sales: false };
const SELLER = { id: 'u-2', role: 'manager', name: 'Анна', active: true, approved: true, is_sales: true };

describe('OrderLayout', () => {
  beforeEach(() => {
    switchToProduction.mockClear();
    confirm.mockReset();
    localStorage.clear();
    sections.open = false;
  });

  it('показывает разделы ссылками; скрытых пунктов нет', () => {
    renderLayout(ADMIN);
    const nav = within(screen.getByRole('navigation', { name: 'Разделы' }));
    expect(nav.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Оформление заказа', '/sales'], ['Задачи разработки', '/dev-board'], ['Сотрудники и доступ', '/admin'],
    ]);
  });

  it.each([
    ['/sales', 'Оформление заказа'],
    ['/sales?status=ready_to_launch&sort=due', 'Оформление заказа'],
    ['/sales/o-1/launch', 'Оформление заказа'],
    ['/admin?tab=users', 'Сотрудники и доступ'],
  ])('активен ровно один пункт: %s → «%s»', (path, active) => {
    renderLayout(ADMIN, path);
    const current = screen.getAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent)).toEqual([active]);
  });

  it.each([
    [SELLER, 'Менеджер продаж'],
    [{ ...SELLER, is_sales: false, is_ms: true }, 'Менеджер сопровождения'],
    [{ ...SELLER, role: 'rop', is_sales: false }, 'РОП'],
    [ADMIN, 'Админ'],
    [{ ...SELLER, role: 'rop', is_sales: true }, 'РОП'],
    [{ ...ADMIN, is_sales: true, is_ms: true }, 'Админ'],
  ])('роль в шапке — русской подписью, не кодом (обход, M-2): %#', (user, caption) => {
    renderLayout(user);
    expect(screen.getByText(caption)).toBeTruthy();
    expect(screen.queryByText(user.role)).toBeNull();
  });

  it('продавец не видит доску задач и сотрудников', () => {
    renderLayout(SELLER);
    expect(screen.getByRole('link', { name: 'Оформление заказа' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Задачи разработки' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Сотрудники и доступ' })).toBeNull();
  });

  it('навигация раздела подписана', () => {
    renderLayout(ADMIN);
    expect(screen.getByRole('navigation', { name: 'Разделы' })).toBeTruthy();
  });

  it.each([
    ['admin', ADMIN],
    ['продавец', SELLER],
    ['МС', { id: 'u-3', role: 'manager', active: true, approved: true, is_ms: true }],
    ['rop', { id: 'u-4', role: 'rop', active: true, approved: true }],
  ])('%s: «Производство» уводит в раздел Производство своим профилем, когда он открыт', (_n, user) => {
    sections.open = true;
    renderLayout(user);
    const btn = screen.getByRole('button', { name: 'Перейти в раздел Производство' });
    expect(btn.getAttribute('title')).toBe('Перейти в раздел Производство');
    expect(btn.textContent).toBe('Производство');
    fireEvent.click(btn);
    expect(switchToProduction).toHaveBeenCalledWith('/', user);
  });

  it('пока «Производство» скрыто, кнопки перехода нет ни у кого', () => {
    renderLayout(ADMIN);
    expect(screen.queryByRole('button', { name: 'Перейти в раздел Производство' })).toBeNull();
  });

  it('без доступа к разделу кнопки перехода нет', () => {
    sections.open = true;
    renderLayout({ id: 'u-5', role: 'designer', active: true, approved: true });
    expect(screen.queryByRole('button', { name: 'Перейти в раздел Производство' })).toBeNull();
  });

  it('меню сворачивается, помнит это после перезагрузки, а пункты остаются названными', () => {
    const { unmount } = renderLayout(ADMIN);
    fireEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));
    expect(screen.getByRole('button', { name: 'Развернуть меню' })).toHaveAttribute('aria-expanded', 'false');
    unmount();
    renderLayout(ADMIN);
    expect(screen.getByRole('link', { name: 'Оформление заказа' })).toHaveAttribute('title', 'Оформление заказа');
    expect(screen.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Развернуть меню' }));
    expect(screen.getByRole('link', { name: 'Оформление заказа' })).not.toHaveAttribute('title');
  });

  it('«Меню» открывает сайдбар, переход по ссылке закрывает', () => {
    renderLayout(ADMIN);
    const toggle = screen.getByRole('button', { name: 'Меню' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('link', { name: 'Оформление заказа' }));
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('кнопка замечаний скрыта, пока её не включат в меню; повторное нажатие убирает', () => {
    renderLayout(ADMIN);
    expect(screen.queryByTestId('notes-widget')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Меню' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Замечания' }));
    expect(screen.getByTestId('notes-widget')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Замечания' })).toHaveAttribute('aria-checked', 'true');
    // На телефоне меню уходит: иначе кнопка замечаний легла бы на «Выйти»
    expect(screen.getByRole('button', { name: 'Меню' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('switch', { name: 'Замечания' }));
    expect(screen.queryByTestId('notes-widget')).toBeNull();
  });

  it.each([
    ['admin', true], ['director', true], ['rop', false], ['manager', false],
  ])('на сайте «Замечания» в меню: %s — %s', (role, shown) => {
    vi.stubEnv('DEV', false);
    renderLayout({ ...ADMIN, role, is_sales: true });
    expect(screen.queryAllByRole('switch', { name: 'Замечания' })).toHaveLength(shown ? 1 : 0);
    vi.unstubAllEnvs();
  });

  it('индикатора черновика визарда больше нет — ни на /express, ни на /sales', () => {
    for (const path of ['/express', '/sales']) {
      const { unmount } = renderLayout(ADMIN, path);
      expect(screen.queryByRole('button', { name: 'Сбросить черновик' })).toBeNull();
      unmount();
    }
  });

  it('«Выйти»: подтверждение → logout', async () => {
    const logout = vi.fn();
    const prev = useAuthStore.getState().logout;
    useAuthStore.setState({ logout });
    confirm.mockResolvedValue(true);
    renderLayout(ADMIN);
    fireEvent.click(screen.getByRole('button', { name: 'Выйти' }));
    await waitFor(() => expect(logout).toHaveBeenCalled());
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Выйти из системы?' }));
    useAuthStore.setState({ logout: prev });
  });

  it('«Выйти»: отмена → сессия остаётся', async () => {
    const logout = vi.fn();
    const prev = useAuthStore.getState().logout;
    useAuthStore.setState({ logout });
    confirm.mockResolvedValue(false);
    renderLayout(ADMIN);
    fireEvent.click(screen.getByRole('button', { name: 'Выйти' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    await Promise.resolve();
    expect(logout).not.toHaveBeenCalled();
    useAuthStore.setState({ logout: prev });
  });
});
