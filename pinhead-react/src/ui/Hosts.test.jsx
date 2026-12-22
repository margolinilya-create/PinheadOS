import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Hosts } from './Hosts';
import { Question } from './Question';
import { useAppUpdateStore } from '../store/useAppUpdateStore';
import { confirm, confirmThreeWay, confirmWithInput } from '../store/useConfirmStore';
import { toast, useToastStore } from '../store/useToastStore';

const ask = async (start) => {
  let answer;
  await act(async () => { answer = start(); });
  return { answer, dialog: await screen.findByRole('dialog') };
};
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  useAppUpdateStore.setState({ available: false, snoozedUntil: 0 });
});

describe('Hosts — вопрос', () => {
  it('подтвердили — true, окно закрылось; пояснение связано с окном', async () => {
    render(<Hosts />);
    const { answer, dialog } = await ask(() => confirm({ title: 'Удалить раскладку?', message: 'Заказы не изменятся', confirmLabel: 'Удалить' }));
    expect(dialog).toHaveAccessibleName('Удалить раскладку?');
    expect(dialog).toHaveAccessibleDescription(/^Заказы не\sизменятся$/);
    press('Удалить');
    await expect(answer).resolves.toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it.each([['Отмена'], ['Закрыть']])('«%s» — false', async (name) => {
    render(<Hosts />);
    const { answer } = await ask(() => confirm('Выйти?'));
    press(name);
    await expect(answer).resolves.toBe(false);
  });

  it('Escape — false', async () => {
    render(<Hosts />);
    const { answer, dialog } = await ask(() => confirm('Выйти?'));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await expect(answer).resolves.toBe(false);
  });

  it('двойной щелчок по ответу срабатывает один раз', async () => {
    const remove = vi.fn();
    const close = vi.fn();
    render(<Question title="Удалить?" onClose={close} answers={[{ label: 'Отмена', onClick: close }, { label: 'Удалить', onClick: remove, kind: 'danger' }]} />);
    const button = screen.getByRole('button', { name: 'Удалить' });
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    await waitFor(() => expect(remove).toHaveBeenCalled());
    expect(remove).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });

  it('третий ответ и поле ввода: пустое обязательное не отправить, следующий вопрос — с чистым полем', async () => {
    render(<Hosts />);
    const first = await ask(() => confirmThreeWay({ title: 'Черновик', extraLabel: 'Не сохранять' }));
    press('Не сохранять');
    await expect(first.answer).resolves.toBe('extra');

    const input = { title: 'Перенос', confirmLabel: 'Перенести', prompt: { label: 'Причина', required: true } };
    const second = await ask(() => confirmWithInput(input));
    const field = within(second.dialog).getByLabelText('Причина');
    expect(field).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Перенести' })).toBeDisabled();
    fireEvent.change(field, { target: { value: ' нет ткани ' } });
    // Enter в поле — это отправка формы
    fireEvent.submit(field.form);
    await expect(second.answer).resolves.toEqual({ ok: true, value: 'нет ткани' });

    const third = await ask(() => confirmWithInput(input));
    expect(within(third.dialog).getByLabelText('Причина')).toHaveValue('');
  });
});

describe('Hosts — сообщения и обновление', () => {
  it('область есть до первого сообщения; повтор считается; ошибку закрывают крестиком', async () => {
    render(<Hosts />);
    const region = screen.getByRole('status', { name: 'Оповещения' });
    expect(region).toBeEmptyDOMElement();
    act(() => { toast.error('Нет связи'); toast.error('Нет связи'); toast.success('Сохранено'); });
    expect(region).toHaveTextContent('Нет связи');
    expect(region).toHaveTextContent('×2');
    expect(region).toHaveTextContent('Сохранено');
    fireEvent.click(within(region).getByRole('button', { name: 'Закрыть сообщение' }));
    await waitFor(() => expect(region).not.toHaveTextContent('Нет связи'));
    expect(region).toHaveTextContent('Сохранено');
  });

  it('вышло обновление: «Обновить» перезагружает, «Позже» прячет', async () => {
    const reload = vi.fn();
    render(<Hosts onReload={reload} />);
    const region = screen.getByRole('status', { name: 'Обновление приложения' });
    expect(region).toBeEmptyDOMElement();
    act(() => useAppUpdateStore.setState({ available: true }));
    press('Обновить');
    expect(reload).toHaveBeenCalledTimes(1);
    press('Позже');
    await waitFor(() => expect(region).toBeEmptyDOMElement());
  });
});
