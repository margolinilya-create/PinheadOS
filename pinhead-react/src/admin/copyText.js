/** Буфер обмена может быть закрыт браузером: тогда экран говорит, как скопировать вручную */
export async function copyText(text, onDone, onFail) {
  try {
    await navigator.clipboard.writeText(text);
    onDone();
  } catch {
    onFail();
  }
}
