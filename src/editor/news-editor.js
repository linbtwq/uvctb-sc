import { richFragment, mountRichEditor } from '../shared/rich-editor.js';

const marker = '<!--studrada-rich-->';
const richTarget = document.querySelector('#rich-body');
const textarea = document.querySelector('textarea[name="body"]');
let richMode = false;

function writeToEditor(source) {
  const container = document.createElement('div');
  if (source.startsWith(marker)) container.append(richFragment(source.slice(marker.length)));
  else for (const text of source.split(/\n\s*\n/)) {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    container.append(paragraph);
  }
  mountRichEditor(richTarget, container.innerHTML, (value, text) => {
    textarea.value = text ? marker + value : '';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export function syncRichBody() {
  if (!richTarget) return;
  writeToEditor(textarea.value);
}

export function startRichBody() {
  if (!richTarget) return;
  const toggle = document.querySelector('#toggle-rich');
  toggle.addEventListener('click', () => {
    richMode = !richMode;
    richTarget.hidden = !richMode;
    textarea.hidden = richMode;
    textarea.required = !richMode;
    toggle.setAttribute('aria-pressed', String(richMode));
    toggle.textContent = richMode ? 'Показати звичайне поле' : 'Форматувати текст';
    if (richMode) syncRichBody();
    else if (textarea.value.startsWith(marker)) {
      richMode = true;
      richTarget.hidden = false;
      textarea.hidden = true;
      textarea.required = false;
      toggle.setAttribute('aria-pressed', 'true');
      toggle.textContent = 'Форматування ввімкнено';
    }
  });
  syncRichBody();
}

export function revealRichBody() {
  const toggle = document.querySelector('#toggle-rich');
  if (textarea?.value.startsWith(marker) && !richMode) toggle.click();
  else if (richMode) syncRichBody();
}
