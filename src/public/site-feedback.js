const originalForm = 'https://docs.google.com/forms/d/e/1FAIpQLSfxNAOgHSi-uI-S_qrKEQJCO50IjbT-zufMgjDSt1gOh6ZMoQ/viewform';

export function mountFeedback(root) {
  const host = root?.querySelector('.feedback-embed');
  if (!host || host.querySelector('iframe')) return;
  const agreedLink = host.querySelector('a');
  const address = new URL(agreedLink?.href || originalForm);
  if (address.origin !== 'https://docs.google.com' || !/^\/forms\/d\/e\/[A-Za-z0-9_-]+\/viewform$/.test(address.pathname)) return;
  address.search = 'embedded=true';
  address.hash = '';
  const status = document.createElement('p');
  status.className = 'feedback-loading';
  status.setAttribute('role', 'status');
  status.textContent = 'Завантажуємо форму Google…';
  const frame = document.createElement('iframe');
  frame.src = address.href;
  frame.title = 'Форма студентських ініціатив';
  frame.loading = 'lazy';
  frame.addEventListener('load', () => status.remove(), { once: true });
  host.prepend(status, frame);
}
