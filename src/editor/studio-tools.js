import { cleanSiteHtml, safeSiteUrl, siteFragment } from '../shared/site-content.js';
const imagePattern = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const mediaId = /^[a-z0-9-]{1,64}$/;
const keys = ['html', 'brand', 'nav', 'footer'];

export function backupContent(page) {
  const result = { title: String(page.title || '').trim().slice(0, 160), revision: Number(page.revision) || 0 };
  for (const key of keys) if (typeof page[key] === 'string') result[key] = cleanSiteHtml(page[key]);
  result.html ??= '';
  return result;
}

export async function exportPage(id, page, pending, loadPhoto) {
  const content = backupContent(page);
  const images = new Map(pending);
  const references = new Set();
  for (const key of keys) {
    const fragment = siteFragment(content[key]);
    for (const node of fragment.querySelectorAll('[data-cms-photo]')) references.add(node.dataset.cmsPhoto);
  }
  const entries = await Promise.all([...references].map(async photoId => [photoId, images.get(photoId) || await loadPhoto(photoId)]));
  if (entries.some(([, source]) => !source)) throw new Error('Не всі фото завантажено. Повторіть експорт після перевірки медіа.');
  const resource = new Blob([JSON.stringify({ version: 1, id, page: content, photos: entries })], { type: 'application/json' });
  const url = URL.createObjectURL(resource);
  const link = document.createElement('a');
  link.href = url;
  link.download = id + '-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function importPage(file, expectedId, revision, loadPhoto) {
  if (file.size > 18 * 1024 * 1024) throw new Error('Резервна копія перевищує 18 МБ.');
  const backup = JSON.parse(await file.text());
  if (backup.version !== 1 && backup.version !== undefined
    || backup.id !== expectedId || typeof backup.page?.title !== 'string' || !Array.isArray(backup.photos)) {
    throw new Error('Виберіть резервну копію поточної сторінки.');
  }
  const page = backupContent({ ...backup.page, revision });
  if (!page.title || JSON.stringify(page).length > 235000) throw new Error('Копія містить порожній заголовок або завелику розмітку.');
  const photos = new Map();
  const remap = new Map();
  for (const entry of backup.photos) {
    if (!Array.isArray(entry) || !mediaId.test(entry[0]) || typeof entry[1] !== 'string'
      || entry[1].length > 680000 || !imagePattern.test(entry[1])) throw new Error('Копія містить пошкоджене фото.');
    const current = await loadPhoto?.(entry[0]);
    if (current === entry[1]) continue;
    const id = crypto.randomUUID();
    remap.set(entry[0], id);
    photos.set(id, entry[1]);
  }
  for (const key of keys) {
    if (typeof page[key] === 'string') page[key] = page[key].replace(/data-cms-photo="([a-z0-9-]+)"/g, (tag, id) =>
      remap.has(id) ? 'data-cms-photo="' + remap.get(id) + '"' : tag);
  }
  return { page, photos };
}

export function diagnose(root) {
  const result = [];
  for (const img of root.querySelectorAll('img')) {
    if (!img.getAttribute('src') && !img.dataset.cmsPhoto) result.push(['Увага', img.alt || 'Фото', 'Зображення ще не вибрано.']);
    if (img.getAttribute('src') && img.complete && !img.naturalWidth) result.push(['Помилка', img.alt || 'Фото', 'Зображення не вдалося завантажити.']);
    if (!img.hasAttribute('alt') || !img.alt.trim() && img.closest('.person,.gallery-item')) result.push(['Увага', 'Фото', 'Перевірте альтернативний опис.']);
  }
  for (const link of root.querySelectorAll('a')) {
    const href = link.getAttribute('href') || '';
    if (!safeSiteUrl(href) || href === '#') result.push(['Помилка', link.textContent.trim() || 'Посилання', 'Немає адреси призначення.']);
  }
  for (const heading of root.querySelectorAll('h1,h2,h3')) {
    if (!heading.textContent.trim()) result.push(['Помилка', 'Заголовок', 'Відсутній текст заголовка.']);
  }
  for (const node of root.querySelectorAll('.person,.doc,.card:not(.gallery-item)')) {
    if (!node.querySelector('h3,strong')?.textContent.trim()) result.push(['Увага', 'Картка', 'Перевірте назву та заповненість.']);
  }
  return result;
}
