import { configured, fetchNews, fetchArticle } from './firebase-news.js';

async function renderFirebaseNews() {
  if (!configured()) return;
  const list = document.querySelector('#publication-list');
  if (list) {
    const limit = list.dataset.limit === '3' ? 3 : 60;
    const cloud = await fetchNews(limit);
    const combined = listedNews([...cloud, ...published]).slice(0, limit);
    if (!combined.length) return;
    list.replaceChildren(...combined.map(newsCard));
    list.closest('section').hidden = false;
  }
  if (articleRoot) {
    const id = new URLSearchParams(location.search).get('id');
    if (!id) return;
    const record = await fetchArticle(id);
    if (!validNewsRecord(record)) return;
    document.title = record.title + ' · Студентська рада УФКТБ УНУ';
    articleRoot.replaceChildren(newsArticle(record));
  }
}
renderFirebaseNews().catch(() => {
  if (articleRoot && !articleRoot.querySelector('article')) {
    articleRoot.querySelector('p').textContent = 'Не вдалося завантажити публікацію. Оновіть сторінку.';
  }
});
