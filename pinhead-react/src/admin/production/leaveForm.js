import { confirm, confirmThreeWay } from '../../store/useConfirmStore';

/** `guard` панели с правками: сохранить, бросить или вернуться */
export async function askSave(save) {
  const answer = await confirmThreeWay({
    title: 'Сохранить изменения?',
    message: 'Вы поменяли данные и не сохранили их.',
    cancelLabel: 'Вернуться',
    extraLabel: 'Не сохранять',
    confirmLabel: 'Сохранить',
  });
  if (answer === 'confirm') void save();
  return answer === 'extra';
}

/** `guard` панели добавления: сохранять ещё нечего */
export const askDrop = () => confirm({
  title: 'Закрыть форму?', message: 'Введённые данные не сохранятся.', cancelLabel: 'Продолжить', confirmLabel: 'Закрыть',
});
