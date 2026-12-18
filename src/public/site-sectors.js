import { cleanSiteHtml } from '../shared/site-content.js';
import { configured, readSitePage } from '../firebase/firebase-news.js';

const roles = {
  study: /навчальн/iu,
  culture: /культурн/iu,
  sports: /спортивн/iu,
  information: /інформаційн/iu,
  social: /волонтерськ|соціальн/iu
};

async function loadTeam() {
  if (configured()) {
    try {
      const page = await readSitePage('index');
      if (page?.html) return cleanSiteHtml(page.html);
    } catch {
      // Якщо база тимчасово недоступна, використовуємо склад зі статичної сторінки.
    }
  }
  const response = await fetch('index.html');
  if (!response.ok) return '';
  const source = new DOMParser().parseFromString(await response.text(), 'text/html');
  return cleanSiteHtml(source.querySelector('[data-site-page]')?.innerHTML);
}

export function mountSectorCards(root) {
  if (!root) return;
  const sectors = [...root.querySelectorAll('.sector-nav a[href^="#"]')]
    .map(link => document.getElementById(link.hash.slice(1)))
    .filter(section => section && root.contains(section));
  if (!sectors.length) return;

  for (const sector of sectors) {
    if (!sector.querySelector('.sector-empty') && !sector.querySelector('.card')) {
      const empty = document.createElement('p');
      empty.className = 'sector-empty';
      empty.textContent = 'Публікацій у цьому секторі ще немає.';
      sector.append(empty);
    }
  }

  return loadTeam().catch(() => '').then(html => {
    const team = new DOMParser().parseFromString(html, 'text/html');
    const members = [...team.querySelectorAll('.person')].map(card => ({
      name: card.querySelector('h3')?.textContent.trim(),
      role: card.querySelector('strong')?.textContent.trim()
    }));
    for (const sector of sectors) {
      if (sector.querySelector('.sector-contact')) continue;
      const match = roles[sector.id];
      const member = match && members.find(person => person.name && match.test(person.role || ''));
      const panel = document.createElement('div');
      panel.className = 'sector-contact';
      if (member) {
        const name = document.createElement('p');
        name.append('Відповідає за сектор: ');
        const link = document.createElement('a');
        link.href = 'index.html#team';
        link.textContent = member.name;
        name.append(link);
        panel.append(name);
      }
      const idea = document.createElement('a');
      idea.href = 'contact.html';
      idea.className = 'filter';
      idea.textContent = 'Запропонувати ідею ↗';
      panel.append(idea);
      const anchor = sector.querySelector(':scope > .sector-description') || sector.querySelector(':scope > .heading');
      if (anchor) anchor.after(panel);
      else sector.prepend(panel);
    }
  }).catch(() => {});
}
