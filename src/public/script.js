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

const svitloUrl = 'https://svitlo.rixxieq.com/';
let svitloDialog;

function buildSvitloDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'svitlo-dialog';
  dialog.setAttribute('aria-labelledby', 'svitlo-title');
  dialog.innerHTML = `
    <header class="svitlo-dialog-header">
      <h2 id="svitlo-title">Світло в Умані</h2>
      <form method="dialog"><button type="submit" class="filter" aria-label="Закрити" autofocus>×</button></form>
    </header>
    <img src="assets/svitlo-uman.webp" width="2560" height="1440" alt="Умань: де світло? Ілюстрація інтерактивної мапи відключень">
    <div class="svitlo-dialog-actions"><a class="pill primary" href="${svitloUrl}" target="_blank" rel="noopener noreferrer">Перейти на сайт ↗</a></div>`;
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('.svitlo-dialog-actions a')) dialog.close();
  });
  document.body.append(dialog);
  return dialog;
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || link.href !== svitloUrl || link.closest('.svitlo-dialog')
    || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    || typeof HTMLDialogElement === 'undefined' || typeof HTMLDialogElement.prototype.showModal !== 'function') return;
  event.preventDefault();
  svitloDialog ??= buildSvitloDialog();
  if (!svitloDialog.open) svitloDialog.showModal();
});
