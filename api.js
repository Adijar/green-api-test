/* API transport and validation; no credentials are stored. */
(function (root) {
  'use strict';
  const methods = Object.freeze({getSettings:'GET', getStateInstance:'GET', sendMessage:'POST', sendFileByUrl:'POST'});
  class InputError extends Error {}
  function connection(idValue, tokenValue, baseValue = '') {
    const id = idValue.trim(), token = tokenValue.trim();
    if (!/^\d{4,20}$/.test(id)) throw new InputError('idInstance должен содержать от 4 до 20 цифр.');
    if (!token || /[\s/\\?#%]/.test(token)) throw new InputError('Введите корректный ApiTokenInstance без пробелов и разделителей URL.');
    let base;
    try { base = new URL(baseValue.trim() || `https://${id.slice(0,4)}.api.green-api.com`); }
    catch { throw new InputError('Некорректный apiUrl.'); }
    if (base.protocol !== 'https:' || !/^(?:\d+\.)?api\.green-?api\.com$/.test(base.hostname) || base.port || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
      throw new InputError('Используйте HTTPS-адрес API GREEN-API из личного кабинета без пути и параметров.');
    }
    return {id, token, base:base.origin};
  }
  function chatId(value) {
    const clean = value.trim().replace(/[\s()-]/g, '').replace(/^\+/, '');
    if (!/^[1-9]\d{6,14}$/.test(clean)) throw new InputError('Введите номер в международном формате: 7–15 цифр, например 77771234567.');
    return `${clean}@c.us`;
  }
  function messageBody(phone, message) {
    if (!message.trim()) throw new InputError('Введите текст сообщения.');
    return {chatId:chatId(phone), message};
  }
  function fileBody(phone, value, name = '') {
    let url;
    try { url = new URL(value.trim()); } catch { throw new InputError('Введите прямую HTTP(S)-ссылку на файл.'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new InputError('Допустима только HTTP(S)-ссылка без учётных данных.');
    let inferred = url.pathname.split('/').pop();
    try { inferred = decodeURIComponent(inferred); } catch { /* keep encoded name */ }
    const fileName = name.trim() || inferred;
    if (!fileName || fileName.length > 255 || /[\\/\x00-\x1f]/.test(fileName) || !/\.[a-zA-Z0-9]{1,16}$/.test(fileName)) throw new InputError('Укажите имя файла с правильным расширением в дополнительных параметрах.');
    return {chatId:chatId(phone), urlFile:value.trim(), fileName};
  }
  async function request(method, config, body, fetcher = globalThis.fetch) {
    if (!Object.hasOwn(methods, method)) throw new InputError('Неизвестный метод.');
    const httpMethod = methods[method];
    const url = `${config.base}/waInstance${config.id}/${method}/${encodeURIComponent(config.token)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const options = {method:httpMethod, signal:controller.signal, cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'};
      if (httpMethod === 'POST') { options.headers = {'Content-Type':'application/json'}; options.body = JSON.stringify(body); }
      const response = await fetcher(url, options);
      const raw = await response.text();
      let data;
      try { data = JSON.parse(raw); } catch { data = raw || '(пустой ответ)'; }
      return {ok:response.ok, status:response.status, data};
    } finally { clearTimeout(timeout); }
  }
  const api = {InputError, methods, connection, chatId, messageBody, fileBody, request};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GreenApi = api;
})(globalThis);
