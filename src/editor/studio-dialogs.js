function create(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function showStudioDialog(title) {
  const dialog = document.querySelector('#studio-dialog');
  const content = document.querySelector('#studio-dialog-content');
  document.querySelector('#studio-dialog-title').textContent = title;
  content.className = 'studio-dialog-list';
  content.replaceChildren();
  if (!dialog.open) dialog.showModal();
  return content;
}

export function commandPalette(commands) {
  const content = showStudioDialog('Команди редактора');
  const input = create('input');
  input.type = 'search';
  input.placeholder = 'Пошук команди';
  input.setAttribute('aria-label', 'Пошук команди');
  const list = create('div', '', 'studio-dialog-list');
  content.append(input, list);
  const render = () => {
    list.replaceChildren();
    for (const [label, action] of commands) {
      if (!label.toLowerCase().includes(input.value.toLowerCase().trim())) continue;
      const button = create('button', label, 'pill');
      button.type = 'button';
      button.addEventListener('click', () => {
        document.querySelector('#studio-dialog').close();
        action();
      });
      list.append(button);
    }
    if (!list.children.length) list.append(create('p', 'Команду не знайдено.'));
  };
  input.addEventListener('input', render);
  render();
  input.focus();
}
