import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Hosts } from './Hosts';
import { useToastStore } from '../store/useToastStore';

/** Сообщение с действием: 15 секунд, отсчёт стоит, пока на нём мышь или фокус */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  useToastStore.setState({ toasts: [] });
});
afterEach(() => { vi.useRealTimers(); });

const offer = (run = vi.fn()) => {
  render(<Hosts />);
  act(() => { useToastStore.getState().offer('Изделие «Худи» удалено', { label: 'Вернуть', run }); });
  return run;
};
const pass = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const alive = () => useToastStore.getState().toasts.length === 1;

describe('сообщение с «Вернуть»', () => {
  it('живёт 15 секунд', () => {
    offer();
    pass(14500);
    expect(alive()).toBe(true);
    pass(1000);
    expect(alive()).toBe(false);
  });

  it('фокус останавливает отсчёт, уход продолжает с остатка', () => {
    offer();
    pass(10000);
    const button = screen.getByRole('button', { name: 'Вернуть' });
    act(() => button.focus());
    pass(60000);
    expect(alive()).toBe(true);
    act(() => button.blur());
    pass(0);
    pass(4000);
    expect(alive()).toBe(true);
    pass(2000);
    expect(alive()).toBe(false);
  });

  it('нажатие выполняет действие один раз и убирает сообщение', () => {
    const run = offer();
    fireEvent.click(screen.getByRole('button', { name: 'Вернуть' }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(alive()).toBe(false);
  });
});
