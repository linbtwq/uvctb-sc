const richTags = new Set('A B BLOCKQUOTE BR DIV EM H2 H3 I LI OL P SPAN STRONG U UL'.split(' '));

function createButton(text, title, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'filter';
  button.textContent = text;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.addEventListener('pointerdown', event => event.preventDefault());
  button.addEventListener('click', action);
  return button;
}

export function richFragment(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const element of template.content.querySelectorAll('*')) {
    if (!richTags.has(element.tagName) || element.namespaceURI !== 'http://www.w3.org/1999/xhtml') { element.remove(); continue; }
    const href = element.tagName === 'A' ? element.getAttribute('href') : null;
    for (const name of element.getAttributeNames()) element.removeAttribute(name);
    if (href && /^(https?:\/\/|mailto:|tel:|#|(?:\.\/)?[a-z0-9_-]+\.html(?:[?#]|$))/i.test(href) && !/[\x00-\x1f]/.test(href)) {
      element.setAttribute('href', href);
      element.setAttribute('rel', 'noopener noreferrer');
    }
  }
  return template.content;
}

export function mountRichEditor(host, initial, onChange, { inlineOnly = false } = {}) {
  const area = document.createElement('div');
  area.contentEditable = 'true';
  area.className = 'studio-type-area';
  area.setAttribute('role', 'textbox');
  area.setAttribute('aria-multiline', 'true');
  area.setAttribute('aria-label', 'Форматований текст');
  area.append(richFragment(initial));
  const bar = document.createElement('div');
  bar.className = 'rich-toolbar';
  bar.setAttribute('aria-label', 'Форматування тексту');
  let savedRange;
  function remember() {
    const selection = getSelection();
    if (selection?.rangeCount && area.contains(selection.anchorNode) && area.contains(selection.focusNode)) {
      savedRange = selection.getRangeAt(0).cloneRange();
    }
  }
  function publish() {
    const clean = document.createElement('div');
    clean.append(richFragment(area.innerHTML));
    onChange(clean.innerHTML, clean.textContent.trim());
    remember();
  }
  function command(name, value) {
    area.focus();
    if (savedRange && area.contains(savedRange.commonAncestorContainer)) {
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    document.execCommand(name, false, value);
    publish();
  }
  const actions = [
    ['Ж', 'Жирний', 'bold'], ['К', 'Курсив', 'italic'], ['П', 'Підкреслити', 'underline'],
    ['H₂', 'Заголовок', 'formatBlock', 'h2'], ['•', 'Маркований список', 'insertUnorderedList'],
    ['1.', 'Нумерований список', 'insertOrderedList'],
    ['↶', 'Скасувати форматування', 'removeFormat']
  ];
  actions.filter(([, , name]) => !inlineOnly || !['formatBlock', 'insertUnorderedList', 'insertOrderedList'].includes(name)).forEach(([text, title, name, value]) => bar.append(createButton(text, title, () => command(name, value))));
  bar.append(createButton('↗', 'Додати посилання', () => {
    const address = prompt('Адреса посилання')?.trim();
    if (!address) return;
    const link = document.createElement('a');
    link.href = address;
    if (richFragment(link.outerHTML).querySelector('a[href]')) command('createLink', address);
  }));
  area.addEventListener('input', publish);
  area.addEventListener('keyup', remember);
  area.addEventListener('pointerup', remember);
  area.addEventListener('paste', event => {
    event.preventDefault();
    command('insertText', event.clipboardData.getData('text/plain'));
  });
  host.replaceChildren(bar, area);
  return area;
}
