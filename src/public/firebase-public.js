import { mountSectorCards } from './site-sectors.js';
import { mountDirectory } from './site-directory.js';
import { siteReady } from './site-public.js';
import { configured, fetchNews, fetchArticle } from '../firebase/firebase-news.js';

function renderSectorFeed(list, records) {
  const sectorLinks = [...document.querySelectorAll('.sector-nav a[href^="#"]')];
  const bySector = new Map();
  for (const link of sectorLinks) {
    const target = document.getElementById(link.hash.slice(1));
    const label = target?.querySelector('h2')?.textContent.trim();
    if (label) bySector.set(label.toLocaleLowerCase('uk'), target);
  }
  const grouped = new Map();
  const general = [];
  for (const record of records) {
    const sector = bySector.get(record.sector?.trim().toLocaleLowerCase('uk'));
    if (!sector) general.push(record);
    else {
      if (!grouped.has(sector)) grouped.set(sector, []);
      grouped.get(sector).push(record);
    }
  }
  for (const [sector, sectorRecords] of grouped) {
    let grid = [...sector.querySelectorAll(':scope > .grid')].find(item => item.querySelector('a.card'));
    if (!grid) {
      grid = document.createElement('div');
      grid.className = 'grid';
      sector.append(grid);
    }
    grid.prepend(...sectorRecords.map(newsCard));
    sector.querySelector('.sector-empty')?.setAttribute('hidden', '');
  }
  list.replaceChildren(...general.map(newsCard));
  list.closest('section').hidden = !general.length;
}

async function renderFirebaseNews() {
  await siteReady;
  if (!configured()) return;
  const articleRoot = document.querySelector('#article-content');
  const list = document.querySelector('#publication-list');
  if (list) {
    const home = list.dataset.limit === '3';
    const limit = home ? 3 : 60;
    const cloud = await fetchNews(limit);
    const combined = listedNews([...cloud, ...published]).slice(0, limit);
    if (home) {
      list.replaceChildren(...combined.map(newsCard));
      list.closest('section').hidden = !combined.length;
    } else renderSectorFeed(list, combined);
  }
  if (!articleRoot) return;
  const id = new URLSearchParams(location.search).get('id');
  if (!id) return;
  const record = await fetchArticle(id);
  if (!validNewsRecord(record)) return;
  document.title = record.title + ' · Студентська рада УФКТБ УНУ';
  articleRoot.replaceChildren(newsArticle(record));
}

renderFirebaseNews().catch(() => {
  const root = document.querySelector('#article-content');
  if (root && !root.querySelector('article')) {
    const notice = root.querySelector('p');
    if (notice) notice.textContent = 'Не вдалося завантажити публікацію. Оновіть сторінку.';
  }
}).finally(() => {
  if (!location.pathname.endsWith('/life.html')) return;
  const root = document.querySelector('[data-site-page]');
  mountDirectory(root, 'life');
  mountSectorCards(root);
});
