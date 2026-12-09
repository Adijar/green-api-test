'use strict';
const $ = id => document.getElementById(id);
const api = globalThis.GreenApi;
const buttons = [...document.querySelectorAll('button[data-method]')];
let busy = false;
function display(kind, status, data, diagnostic = '', ms = null) {
  $('status').dataset.kind = kind;
  $('status').textContent = status;
  $('response').value = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  $('response').scrollTop = 0;
  $('diagnostic').textContent = diagnostic;
  $('duration').textContent = ms === null ? '' : `${ms} мс`;
}
function httpHint(status) {
  if (status === 400) return 'Проверьте параметры запроса, номер получателя и формат данных.';
  if (status === 401 || status === 403) return 'Проверьте токен, idInstance, apiUrl и права доступа.';
  if (status === 404) return 'Проверьте адрес API и существование инстанса.';
  if (status === 429) return 'Превышен лимит запросов. Повторите позже.';
  if (status >= 500) return 'Ошибка сервера. Проверьте статус сервиса и ответ API.';
  return 'Запрос завершился ошибкой HTTP. Подробности в ответе.';
}
async function run(method) {
  if (busy) return;
  let config, body;
  try {
    config = api.connection($('instance').value, $('token').value, $('api-url').value);
    if (method === 'sendMessage') body = api.messageBody($('message-phone').value, $('message').value);
    if (method === 'sendFileByUrl') body = api.fileBody($('file-phone').value, $('file-url').value, $('file-name').value);
  } catch (error) {
    display('error', 'Ошибка ввода', { error: error.message }, 'Запрос не отправлен.'); return;
  }
  busy = true;
  buttons.forEach(button => button.disabled = true); $('clear').disabled = true;
  display('idle', `${method} · Выполняется`, '', 'Ожидаем ответ API…');
  const start = performance.now();
  try {
    const result = await api.request(method, config, body);
    const sending = method === 'sendMessage' || method === 'sendFileByUrl';
    let hint = result.ok ? 'Ответ успешно получен.' : httpHint(result.status);
    if (result.ok && sending) hint = 'API принял запрос. Наличие idMessage не гарантирует доставку: проверьте WhatsApp получателя.';
    if (result.ok && method === 'getStateInstance' && result.data?.stateInstance !== 'authorized') hint = 'Инстанс не в состоянии authorized. Проверьте подключение в личном кабинете.';
    // Do not expose the API access token if it is echoed by an error response.
    const serialized = typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2);
    const safe = serialized.split(config.token).join('[скрыто]');
    display(result.ok ? 'success' : 'error', `${method} · HTTP ${result.status}`, safe, hint, Math.round(performance.now() - start));
  } catch (error) {
    const timeout = error.name === 'AbortError';
    display('error', `${method} · ${timeout ? 'Тайм-аут' : 'Ошибка сети'}`, { error: timeout ? 'Время ожидания ответа превышено.' : 'Не удалось получить HTTP-ответ.' }, timeout ? 'Проверьте состояние операции перед повторной отправкой.' : 'Проверьте интернет, apiUrl, CORS и доступность API. Перед повтором отправки проверьте WhatsApp.', Math.round(performance.now() - start));
  } finally {
    busy = false; buttons.forEach(button => button.disabled = false); $('clear').disabled = false;
  }
}
$('credentials').addEventListener('submit', event => event.preventDefault());
buttons.filter(b => b.type === 'button').forEach(button => button.addEventListener('click', () => run(button.dataset.method)));
$('message-form').addEventListener('submit', event => { event.preventDefault(); run('sendMessage'); });
$('file-form').addEventListener('submit', event => { event.preventDefault(); run('sendFileByUrl'); });
$('clear').addEventListener('click', () => display('idle', 'Ожидание запроса', '', 'Выберите метод после ввода параметров подключения.'));
