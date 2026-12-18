import { mountFeedback } from './site-feedback.js';
import { mountDirectory } from './site-directory.js';
import { configured, readSitePage, readSitePhoto } from '../firebase/firebase-news.js';
import { siteFragment, siteSlug, hydrateSitePhotos, applyDesign, migrateSiteContent } from '../shared/site-content.js';

async function renderSite() {
  if (!configured()) { mountFeedback(document.querySelector('[data-site-page]')); return; }
  const slug = siteSlug();
  const root = document.querySelector('[data-site-page]');
  const [shellResult, pageResult] = await Promise.allSettled([
    readSitePage('shell'),
    root && slug ? readSitePage(slug) : Promise.resolve(null)
  ]);
  const shell = shellResult.value;
  const page = pageResult.value;
  if (shell) {
    [['[data-site-brand]', shell.brand], ['[data-site-nav]', shell.nav], ['[data-site-footer]', shell.footer]].forEach(([selector, html]) => {
      const container = document.querySelector(selector);
      if (container && typeof html === 'string') container.replaceChildren(siteFragment(html));
    });
  }
  if (shell) {
    const brand = document.querySelector('[data-site-brand]');
    const settings = brand?.querySelector('.sr-global-settings');
    for (const name of settings?.classList || []) {
      if (/^sr-(theme|global-font)-(lavender|ocean|sage|mono|serif|sans)$/.test(name)) document.documentElement.classList.add(name);
    }
  }
  if (page && root) {
    root.replaceChildren(siteFragment(page.html));
    if (page.title) document.title = page.title;
  }
  for (const a of document.querySelectorAll('[data-site-nav] a')) {
    const target = new URL(a.href, location.href);
    const here = new URL(location.href);
    if (target.pathname === here.pathname && target.search === here.search
      || slug === 'index' && target.pathname === here.pathname + 'index.html') a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  // Опис сектора має бути перед новинами, зокрема у старих публікаціях CMS.
  if(slug==='life') for(const section of root.querySelectorAll('#study,#culture,#sports,#information,#social,#dorm')){const grid=section.querySelector(':scope > .grid');if(grid)for(const lead of section.querySelectorAll(':scope > p.lead'))grid.before(lead);}
  if (root) migrateSiteContent(root, slug, page?.revision);
  if (slug === 'contact') mountFeedback(root);
  if (slug === 'documents') mountDirectory(root, slug);
  applyDesign(document);
  hydrateSitePhotos(document, readSitePhoto);
}

export const siteReady = renderSite().catch(console.error);
