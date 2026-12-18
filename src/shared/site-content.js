import { addCollegeStories, addHomeCollegeStories } from './college-stories.js';

const tags = new Set('A ARTICLE ASIDE B BLOCKQUOTE BR BUTTON CAPTION DD DETAILS DIV DL DT EM FIGCAPTION FIGURE H1 H2 H3 H4 H5 H6 HEADER HR I IMG LI NAV OL P SECTION SMALL SPAN STRONG SUMMARY TABLE TBODY TD TH THEAD TR U UL'.split(' '));
const attrs = new Set('alt aria-hidden aria-label aria-haspopup class data-category data-doc-category data-doc-date data-doc-year data-filter data-limit data-cms-photo data-sr-color data-sr-bg height hidden href id loading rel role src target title type width'.split(' '));

export function safeSiteUrl(value, image = false) {
  const source = value.trim();
  if (!source || /[\u0000-\u001f\u007f]/.test(source)) return false;
  try {
    const parsed = new URL(source, location.href);
    return ['http:', 'https:'].includes(parsed.protocol)
      || (!image && ['mailto:', 'tel:'].includes(parsed.protocol))
      || (location.protocol === 'file:' && parsed.protocol === 'file:' && !/^[a-z][a-z0-9+.-]*:/i.test(source));
  } catch {
    return false;
  }
}

export function siteFragment(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html || '');
  for (const node of [...template.content.querySelectorAll('*')]) {
    if (!tags.has(node.tagName) || node.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      node.remove();
      continue;
    }
    for (const attribute of [...node.attributes]) {
      const { name, value } = attribute;
      if (!attrs.has(name)
        || ((name === 'src' || name === 'href') && !safeSiteUrl(value, name === 'src'))
        || (['data-sr-color','data-sr-bg'].includes(name) && !/^#[0-9a-f]{6}$/i.test(value))
        || (name === 'data-cms-photo' && !/^[a-z0-9-]{1,64}$/.test(value))) node.removeAttribute(name);
    }
    if (node.tagName === 'A' && node.target) node.rel = 'noopener noreferrer';
    if (node.tagName === 'BUTTON') node.type = 'button';
  }
  return template.content;
}

export function cleanSiteHtml(html) {
  const container = document.createElement('div');
  container.append(siteFragment(html));
  return container.innerHTML;
}

export function siteSlug() {
  const file = location.pathname.split('/').at(-1) || 'index.html';
  if (file === 'page.html') {
    const page = new URLSearchParams(location.search).get('id') || '';
    return /^[a-z0-9-]{1,50}$/.test(page) ? page : '';
  }
  return file.replace(/\.html$/, '');
}

export async function hydrateSitePhotos(container, readPhoto, drafts = new Map()) {
  await Promise.allSettled([...container.querySelectorAll('img[data-cms-photo]')].map(async image => {
    const id = image.dataset.cmsPhoto;
    const source = drafts.get(id) || await readPhoto(id);
    if (source && image.dataset.cmsPhoto === id) image.src = source;
  }));
}

// Відновлюємо лише два дозволені CSS-властивості з перевірених значень.
export function applyDesign(root) {
  const nodes = [...root.querySelectorAll('[data-sr-color],[data-sr-bg]')];
  if (root instanceof HTMLElement) nodes.unshift(root);
  for (const node of nodes) for (const [attr,prop] of [['data-sr-color','color'],['data-sr-bg','background-color']]) {
    const value=node.getAttribute(attr);
    if (/^#[0-9a-f]{6}$/i.test(value||'')) node.style.setProperty(prop,value);
    else node.style.removeProperty(prop);
  }
}

const quickLinks = '<section class="wrap section home-resources" id="quick-links"><h2>Корисні посилання</h2><div class="quick-links"><a href="life.html">Студентське життя ↗</a><a href="documents.html">Документи ↗</a><a href="contact.html">Зворотний зв’язок ↗</a><a href="https://svitlo.rixxieq.com/" target="_blank" rel="noopener noreferrer">Світло в Умані ↗</a></div></section>';

export function migrateSiteContent(root, slug, revision) {
  // Доповнюємо лише старі версії. Після публікації редактор може прибрати цей блок.
  if (slug === 'life' && Number(revision || 0) <= 1) addCollegeStories(root);
  if (slug !== 'index' || Number(revision || 0) > 11) return;
  const links = root.querySelector('.quick-links');
  if (!links) root.querySelector('.hero')?.after(siteFragment(quickLinks));
  else {
    links.closest('section')?.classList.add('home-resources');
    if (!links.querySelector('a[href="https://svitlo.rixxieq.com/"]')) {
      links.append(siteFragment('<a href="https://svitlo.rixxieq.com/" target="_blank" rel="noopener noreferrer">Світло в Умані ↗</a>'));
    }
  }
  addHomeCollegeStories(root);
}
