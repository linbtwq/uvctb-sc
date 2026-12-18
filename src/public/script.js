const menu = document.querySelector('.menu');
const nav = document.querySelector('.nav');
function closeMenu() {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
});
nav.addEventListener('click', closeMenu);

document.addEventListener('click', event => {
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    document.querySelectorAll('[data-filter]').forEach(button => {
      button.setAttribute('aria-pressed', String(button === filter));
    });
    document.querySelectorAll('[data-category]').forEach(story => {
      story.hidden = filter.dataset.filter !== 'all' && story.dataset.category !== filter.dataset.filter;
    });
  }
  const gallery = event.target.closest('.gallery-item');
  const viewer = document.querySelector('.viewer');
  if (!gallery || !viewer) return;
  const thumbnail = gallery.querySelector('img[src]');
  if (!thumbnail) return;
  const full = viewer.querySelector('img');
  full.src = thumbnail.src;
  full.alt = thumbnail.alt;
  viewer.querySelector('p').textContent = thumbnail.alt;
  viewer.showModal();
});
