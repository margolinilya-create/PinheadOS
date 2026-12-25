import { Component } from 'react';
import { reportError } from '../../lib/errorReport';
import { isChunkLoadError, UPDATE_TITLE, UPDATE_MESSAGE, UPDATE_PART_MESSAGE, UPDATE_SECTION_MESSAGE } from '../../lib/appUpdate';
import { Empty } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { typograph } from '../../utils/typograph';
import { AuthLayout, AuthMessage } from '../auth/AuthLayout';
import styles from './ErrorBoundary.module.css';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
    // Консоль остаётся для разработки, но о белом экране в цеху по ней
    // не узнать: отчёт уходит наружу, если приёмник настроен (C7 аудита).
    // Устаревшая вкладка после выкатки в отчёт не идёт: наблюдаемость должна
    // показывать поломки, а не наши же деплои.
    if (!isChunkLoadError(error)) reportError(error, 'render', info?.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  /**
   * Аварийный блок: полноэкранный сам по себе и КОМПАКТНЫЙ внутри оболочки.
   *
   * `compact` поднимается, когда владелец дал свой фолбэк: занять весь экран
   * внутри уже нарисованного меню значило бы разорвать раскладку. Тексты и
   * кнопка общие, вид берётся готовый: экран-сообщение входа и `Empty` раздела.
   *
   * `section` — целый экран внутри оболочки. `onLater` — куда вернуться без обновления:
   * человек закончит работу и обновит сам. `wrap` — во что положить блок (окно, панель);
   * по умолчанию карточка.
   */
  renderNotice(isUpdate, compact) {
    const title = isUpdate ? UPDATE_TITLE : 'Что-то пошло не так';
    const { section, onLater, wrap = (notice) => <div className={kit.card}>{notice}</div> } = this.props;
    const partText = section && onLater ? UPDATE_SECTION_MESSAGE : UPDATE_PART_MESSAGE;
    const updateText = compact ? partText : UPDATE_MESSAGE;
    const text = isUpdate ? updateText : (this.state.error?.message || 'Произошла непредвиденная ошибка');
    const button = (
      <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={this.handleReload}>
        {isUpdate ? 'Обновить' : 'Перезагрузить'}
      </button>
    );

    if (compact) {
      return (
        <div className={`${ui.theme} ${styles.inline}`}>
          {wrap(
            <Empty title={title} text={text} alert>
              <div className={styles.actions}>
                {button}
                {isUpdate && onLater && <button type="button" className={ui.btn} onClick={onLater}>Позже</button>}
              </div>
            </Empty>,
          )}
        </div>
      );
    }
    return (
      <AuthLayout>
        <AuthMessage icon={isUpdate ? 'refresh' : 'alert'} title={title} actions={button}>
          <p role="alert">{typograph(text)}</p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  render() {
    if (this.state.hasError) {
      /**
       * Ленивый экран, чей чанк исчез после выкатки, — не поломка приложения,
       * а устаревшая вкладка (планшет в цеху держат открытым сутками).
       * Общий текст «Что-то пошло не так» читается там как «программа
       * сломалась», хотя лечится одной кнопкой. Перезагружаем только
       * по нажатию: в соседней форме может быть набранное.
       */
      const isUpdate = isChunkLoadError(this.state.error);
      // Локальный фолбэк (напр. один экран внутри оболочки ERP): полноэкранный
      // блок ниже разорвал бы layout, поэтому владелец даёт свой.
      const { fallback, section } = this.props;
      /**
       * УСТАРЕВШАЯ ВКЛАДКА РЕШАЕТСЯ ЗДЕСЬ И ВЛАДЕЛЬЦУ ФОЛБЭКА НЕ ДЕЛЕГИРУЕТСЯ.
       *
       * `isUpdate` вычислялся строкой выше и не доживал до применения: ветка
       * пользовательского фолбэка стоит раньше и возвращает управление
       * владельцу, который про обновление не знает. А фолбэк передаёт ВЕСЬ
       * раздел «Производство» (`ErpApp`), то есть ровно тот, которым
       * пользуются, — и на планшете в цеху выкатка показывала «Не удалось
       * загрузить экран (Importing a module script failed.) / Проверьте связь»
       * с кнопкой «Повторить». Совет неверный (связь ни при чём), а кнопка
       * не может сработать НИКОГДА: `reset` перемонтирует тот же ленивый
       * импорт, а файла по этому адресу больше нет.
       *
       * Отсюда и место починки: распознавание живёт у ПИСАТЕЛЯ, а не
       * у вызывающего. Прокинуть признак в сигнатуру фолбэка значило бы
       * править каждого вызывающего — все они `.jsx`, где аргументы
       * тайпчеком не проверяются, то есть забытый вызывающий молча вернул бы
       * прежнее поведение.
       */
      if (isUpdate) return this.renderNotice(true, Boolean(fallback || section));
      if (fallback) {
        return typeof fallback === 'function'
          ? fallback(this.state.error, this.handleReset)
          : fallback;
      }
      /*
       * ФОЛБЭКОВ ЗДЕСЬ НЕТ (снято 06.09), хотя экран аварийный.
       *
       * Их было восемь, и один уже разошёлся с правдой: `var(--text-dim, #999)`
       * при настоящем #666666 — то есть на экране, который человек видит вместо
       * приложения, текст красился бы значением, забракованным аудитом контраста.
       * Ещё один называл `Barlow Condensed`, которого в проекте больше нет.
       *
       * Довод «а вдруг токенов не будет» не работает: `index.css` импортируется
       * в `main.jsx` до React, а в сборке это <link> в <head>. Если токенов нет,
       * значит не загрузился CSS — и тогда фолбэк спасёт цвет заголовка,
       * но не вёрстку вокруг.
       *
       * Сторож не видел этого блока по построению: `tokens.test.ts` читал только
       * CSS. С 06.09 он читает и разметку — правило «обход по CSS не видит
       * инлайн-стилей» записано 04.09, но применено было к одному сторожу.
       */
      return this.renderNotice(false, Boolean(section));
    }
    return this.props.children;
  }
}
