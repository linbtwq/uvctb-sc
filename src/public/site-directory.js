const normalize = value => String(value || '').toLocaleLowerCase('uk').trim();

function field(labelText, control) {
  const label = document.createElement('label');
  label.append(labelText, control);
  return label;
}

function options(values, title) {
  const select = document.createElement('select');
  select.add(new Option(title, ''));
  [...new Set(values.filter(Boolean))].sort().forEach(value => select.add(new Option(value, value)));
  return select;
}

export function mountDirectory(root, kind) {
  if (!root) return;
  root.querySelector('[data-directory-controls]')?.remove();
  root.querySelector('[data-directory-status]')?.remove();
  const selector = kind === 'documents' ? 'a.doc' : 'a.card';
  const rows = [...root.querySelectorAll(selector)].map(card => {
    const section = card.closest('section');
    const category = card.dataset.docCategory || card.dataset.category || section?.querySelector('h2')?.textContent?.trim() || '';
    const date = card.dataset.docYear || card.dataset.docDate?.slice(0, 4) || card.textContent.match(/\b(?:19|20)\d{2}\b/)?.[0] || section?.textContent.match(/\b(?:19|20)\d{2}\b/)?.[0] || '';
    return { card, category, date, text: normalize(card.textContent) };
  });
  if (!rows.length) return;
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = kind === 'documents' ? 'Назва або опис документа' : 'Назва, опис або категорія';
  const category = options(rows.map(row => row.category), 'Усі категорії');
  const year = options(rows.map(row => row.date), 'Усі роки');
  const controls = document.createElement('div');
  controls.className = 'wrap directory-controls';
  controls.dataset.directoryControls = '';
  controls.append(field('Пошук', input), field('Категорія', category), field('Рік', year));
  const status = document.createElement('p');
  status.className = 'wrap directory-status';
  status.setAttribute('role', 'status');
  status.dataset.directoryStatus = '';
  const filter = () => {
    let count = 0;
    const query = normalize(input.value);
    for (const row of rows) {
      const match = (!query || row.text.includes(query))
        && (!category.value || row.category === category.value) && (!year.value || row.date === year.value);
      row.card.hidden = !match;
      if (match) count++;
    }
    status.hidden = count > 0;
    status.textContent = count ? '' : 'За цими умовами нічого не знайдено. Змініть запит або фільтр.';
  };
  controls.addEventListener('input', filter);
  const hero = root.querySelector('.page-hero');
  if (hero) hero.after(controls, status);
  else root.prepend(controls, status);
  filter();
}
