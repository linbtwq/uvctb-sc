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

const filters = document.querySelectorAll('.filter');
const stories = document.querySelectorAll('[data-category]');
filters.forEach(button => {
  button.addEventListener('click', () => {
    filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
    stories.forEach(story => {
      story.hidden = button.dataset.filter !== 'all' && story.dataset.category !== button.dataset.filter;
    });
  });
});

const viewer = document.querySelector('.viewer');
document.querySelectorAll('.gallery-item').forEach(button => {
  button.addEventListener('click', () => {
    const thumbnail = button.querySelector('img');
    const fullImage = viewer.querySelector('img');
    fullImage.src = thumbnail.src;
    fullImage.alt = thumbnail.alt;
    viewer.querySelector('p').textContent = thumbnail.alt;
    viewer.showModal();
  });
});
