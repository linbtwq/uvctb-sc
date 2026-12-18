import { drafts, versions } from './studio-storage.js';
import { exportPage, importPage, diagnose } from './studio-tools.js';
import { showStudioDialog, commandPalette } from './studio-dialogs.js';
import { mountRichEditor } from '../shared/rich-editor.js';
import { groupControl } from './studio-groups.js';
import { listSiteRevisions } from '../firebase/firebase-news.js';
import { configured, editorAuth, allowed, listSitePages, readSitePage, publishSitePage, deleteSitePage, readSitePhoto } from '../firebase/firebase-news.js';
import { cleanSiteHtml, siteFragment, safeSiteUrl, hydrateSitePhotos, applyDesign, migrateSiteContent } from '../shared/site-content.js';

const by = id => document.getElementById(id);
const canvas = by('cms-canvas');
const status = by('cms-status');
const workspace = by('cms-workspace');
const pageSelect = by('page-select');
const itemSelect = by('item-select');
const shellPart = by('shell-part');
const pageTitle = by('page-title');
const sources = {
  shell: ['Оформлення та меню', 'index.html'],
  index: ['Головна', 'index.html'],
  life: ['Студентське життя', 'life.html'],
  documents: ['Документи', 'documents.html'],
  contact: ['Зворотний зв’язок', 'contact.html'],
  article: ['Шаблон публікації', 'article.html']
};
const templates = {
  section: '<section class="wrap section"><div class="heading"><h2>Новий розділ</h2></div><p>Додайте опис.</p></section>',
  heading: '<h2>Новий заголовок</h2>',
  text: '<p>Новий текст</p>',
  person: '<article class="card person"><div class="photo"><img alt="Фотографія учасника" loading="lazy"></div><div class="card-body"><h3>Ім’я та прізвище</h3><div class="meta">Група</div><strong>Роль</strong><p>Коротка інформація</p></div></article>',
  document: '<a class="doc" href="#"><i aria-hidden="true">≡</i><span><strong>Назва документа</strong><small>Опис</small></span><span aria-hidden="true">↗</span></a>',
  link: '<a href="#">Нове посилання</a>',
  photo: '<img alt="Нове фото" loading="lazy">'
};
Object.assign(templates, {
 gallery: '<section class="wrap section"><h2>Фотогалерея</h2><div class="grid"><div class="photo"><img alt="Фото 1"></div><div class="photo"><img alt="Фото 2"></div><div class="photo"><img alt="Фото 3"></div></div></section>',
 columns: '<section class="wrap section"><h2>Новий розділ</h2><div class="grid"><article class="card card-body"><h3>Заголовок</h3><p>Опис</p></article><article class="card card-body"><h3>Заголовок</h3><p>Опис</p></article><article class="card card-body"><h3>Заголовок</h3><p>Опис</p></article></div></section>',
 button: '<a class="pill primary" href="#">Нова кнопка</a>'
});
const editable = 'section,article,nav,header,aside,div,figure,h1,h2,h3,h4,p,small,strong,span,a,img,button,li,summary';
let page = null;
let currentId = '';
let activePart = 'brand';
let selected = null;
let items = [];
let modified = false;
let busy = false;
let authorized = false;
let training = false;
let previousPage = 'index';
const photos = new Map();

function pageUrl(id) {
  return sources[id]?.[1] || 'page.html?id=' + encodeURIComponent(id);
}

function report(text) {
  status.textContent = text;
}

function errorText(error) {
  return error.code === 'permission-denied' ? 'Доступ до редагування відхилено.' : error.message || 'Дію не виконано.';
}

function snapshotHtml() {
  const copy = canvas.cloneNode(true);
  // Службові ручки редактора не потрапляють на публічний сайт.
  copy.querySelectorAll('.studio-grip,.studio-photo-action,.studio-insert').forEach(node => node.remove());
  copy.querySelectorAll('[data-studio-sort]').forEach(node=>node.removeAttribute('data-studio-sort'));
  copy.querySelectorAll('[data-cms-photo]').forEach(image => image.removeAttribute('src'));
  return cleanSiteHtml(copy.innerHTML);
}

// Відновлюємо порядок опису сектора навіть у раніше опублікованій версії.
function normalizeLife(root){for(const section of root.querySelectorAll('#study,#culture,#sports,#information,#social,#dorm')){const grid=section.querySelector(':scope > .grid');if(grid)for(const lead of section.querySelectorAll(':scope > p.lead'))grid.before(lead);}}
function collect() {
  if (!page) return;
  if (currentId === 'shell') page[activePart] = snapshotHtml();
  else {
    page.html = snapshotHtml();
    page.title = pageTitle.value.trim();
  }
}

function renderEditor() {
  const isShell = currentId === 'shell';
  by('shell-label').hidden = !isShell;
  by('title-label').hidden = isShell;
  by('delete-page').hidden = Boolean(sources[currentId]);
  by('open-page').href = pageUrl(currentId);
  pageTitle.value = page.title;
  shellPart.value = activePart;
  canvas.replaceChildren(siteFragment(isShell ? page[activePart] : page.html));
  applyDesign(canvas);
  if(currentId==='life') normalizeLife(canvas);
  refreshItems(null);
  updateCatalog();
  hydrateSitePhotos(canvas, readSitePhoto, photos);
  markDraggable();
}

async function sourcePage(id) {
  const response = await fetch(pageUrl(id));
  if (!response.ok) throw new Error('Не вдалося завантажити сторінку.');
  const documentCopy = new DOMParser().parseFromString(await response.text(), 'text/html');
  if (id === 'shell') {
    return { title: sources.shell[0], revision: 0, html: '',
      brand: documentCopy.querySelector('[data-site-brand]').innerHTML,
      nav: documentCopy.querySelector('[data-site-nav]').innerHTML,
      footer: documentCopy.querySelector('[data-site-footer]').innerHTML };
  }
  return { title: documentCopy.title, revision: 0, html: documentCopy.querySelector('[data-site-page]').innerHTML };
}

async function openPage(id) {
  busy = true;
  try {
    const updated = await readSitePage(id) || await sourcePage(id);
    if (!authorized) return;
    currentId = id;
    page = updated;
    if (id !== 'shell') {
      const draft = document.createElement('div');
      draft.append(siteFragment(page.html));
      migrateSiteContent(draft, id, page.revision);
      page.html = draft.innerHTML;
    }
    activePart = 'brand';
    pageSelect.value = id;
    photos.clear();
    modified = false;
    renderEditor();
    resetHistory();
    await restoreDraft();
    report('Відкрито: ' + page.title);
  } catch (error) {
    report(errorText(error));
    pageSelect.value = currentId;
  } finally {
    busy = false;
  }
}

async function refreshPages() {
  const published = await listSitePages();
  pageSelect.replaceChildren();
  for (const [id, [title]] of Object.entries(sources)) pageSelect.add(new Option(title, id));
  for (const item of published) {
    if (!sources[item.id]) pageSelect.add(new Option(item.title, item.id));
  }
  if (currentId) pageSelect.value = currentId;
}

function labelFor(node) {
  const caption = node.tagName === 'IMG' ? node.alt || 'Фото' : node.textContent.trim().replace(/\s+/g, ' ');
  return ({IMG:'Фото',A:'Посилання',H1:'Заголовок',H2:'Заголовок',H3:'Заголовок',P:'Текст',ARTICLE:'Картка',SECTION:'Розділ',DIV:'Блок',SPAN:'Текст',STRONG:'Виділений текст',NAV:'Меню',SMALL:'Підпис'}[node.tagName] || 'Елемент') + ' · ' + (caption || node.className || node.id || 'блок').slice(0, 58);
}

function refreshItems(target = selected) {
  items = [...canvas.querySelectorAll(editable)].filter(node => !node.closest('.studio-grip'));
  itemSelect.replaceChildren(new Option('Виберіть на сторінці', ''));
  items.forEach((node, index) => itemSelect.add(new Option(labelFor(node), String(index))));
  selectItem(items.includes(target) ? target : null);
}

function selectItem(node) {
  selected?.removeAttribute('data-cms-selected');
  selected = node;
  if (node) node.setAttribute('data-cms-selected', '');
  itemSelect.value = node ? String(items.indexOf(node)) : '';
  const photo = node?.tagName === 'IMG';
  const specialized = Boolean(node?.closest('.person,.doc,a.card'));
  const movable = moveUnit(node);
  const link = node?.tagName === 'A';
  const text = node && !photo && node.matches('h1,h2,h3,h4,p,small,strong,span,a') && ![...node.children].some(child=>!child.matches('span,strong,em,b,i,u,br,.studio-grip'));
  by('item-text-label').hidden = !text || specialized;
  by('item-link-label').hidden = !link || specialized;
  by('item-alt-label').hidden = !photo || specialized;
  by('item-photo-label').hidden = true;
  by('item-text').value = text ? node.textContent : '';
  by('item-link').value = link ? node.getAttribute('href') || '' : '';
  by('item-alt').value = photo ? node.alt : '';
  ['delete-item', 'duplicate-item', 'move-up', 'move-down'].forEach(id => { by(id).disabled = !movable; });
  const copy=node?.cloneNode(true); copy?.querySelectorAll('.studio-grip').forEach(n=>n.remove()); by('source-html').value = copy ? cleanSiteHtml(copy.outerHTML) : snapshotHtml();
  by('source-html').closest('details').removeAttribute('open');
  photoFields(node);
  personFields(node);
  documentFields(node);
  newsFields(node);
  updateCatalog();
  renderInspector(node);
  mountSelectionText(node, text && !specialized);
  mountGroupControls(node);
  const editableSelection = Boolean(text || photo || link || specialized);
  by('selection-help').textContent = editableSelection ? labelFor(node)
    : node ? 'Виберіть текст, фото або картку всередині цього блока.'
      : 'Виберіть, що хочете змінити на сторінці.';
  by('selection-empty').hidden = editableSelection;
  const operations = by('cms-inspector').querySelector('.inspector-operations');
  operations.hidden = !movable;
  operations.open = !isMobileEditor();
}

function changed(target = selected) {
  modified = true;
  refreshItems(target);
  if (target && isMobileEditor()) showInspectorPanel('edit');
  markDraggable();
  record();
}

function canLeave() {
  return !busy && (!modified || confirm('Відкинути неопубліковані зміни?'));
}

pageSelect.addEventListener('change', () => {
  if (!training && canLeave()) { record(); openPage(pageSelect.value); }
  else pageSelect.value = currentId;
});
pageTitle.addEventListener('input', () => { modified = true; queueRecord(); });
shellPart.addEventListener('change', () => {
  collect();
  activePart = shellPart.value;
  renderEditor();
});
itemSelect.addEventListener('change', () => selectItem(items[Number(itemSelect.value)] && itemSelect.value !== '' ? items[Number(itemSelect.value)] : null));
canvas.addEventListener('click', event => {
  event.preventDefault();
  if (workspace.classList.contains('studio-preview-only') || event.target.closest('.studio-grip,.studio-insert')) return;
  if (event.target.closest('[contenteditable=true]')) return;
  const node = event.target.closest('.doc,.person,a.card') || event.target.closest('img') || event.target.closest('.photo')?.querySelector('img') || event.target.closest(editable);
  selectItem(canvas.contains(node) ? node : null);
  if (selected && isMobileEditor()) openMobileInspector('edit');
});
by('item-text').addEventListener('input', event => {
  selected.textContent = event.target.value;
  modified = true;
  queueRecord();
});
by('item-link').addEventListener('input', event => {
  const value = event.target.value;
  selected.setAttribute('href', safeSiteUrl(value) ? value : '#');
  modified = true;
  queueRecord();
});
by('item-alt').addEventListener('input', event => {
  selected.alt = event.target.value;
  modified = true;
  queueRecord();
});
by('add-item').addEventListener('click', () => {
  const kind = by('add-kind').value;
  if(kind==='photo'){openPhotoDialog(null);return;}
  if (kind === 'document') { addDocument(); return; }
  if (kind === 'news') { addNews(); return; }
  const fragment = siteFragment(templates[kind]);
  const inserted = fragment.firstElementChild;
  const inside = kind === 'person' ? (selected?.closest('.person')?.parentElement || canvas.querySelector('.person')?.parentElement)
    : kind === 'document' ? selected?.closest('.docs') : null;
  if (inside) inside.append(fragment);
  else if (['section','gallery','columns'].includes(kind)) {
    const section = selected?.closest('section');
    if (section?.parentNode === canvas) section.after(fragment);
    else canvas.append(fragment);
  } else if (selected) { const unit=moveUnit(selected); if(unit?.parentElement===canvas)unit.after(fragment);else canvas.append(fragment); }
  else canvas.append(fragment);
  changed(inserted);
});
by('duplicate-item').addEventListener('click', () => {
  const unit = moveUnit(selected); if (!unit) return;
  const duplicate = unit.cloneNode(true);
  duplicate.querySelectorAll('.studio-grip').forEach(n=>n.remove());
  duplicate.removeAttribute('data-cms-selected');
  [duplicate, ...duplicate.querySelectorAll('[id]')].forEach(node => node.removeAttribute('id'));
  unit.after(duplicate);
  changed(duplicate);
});
by('move-up').addEventListener('click', () => {
  moveBy(-1);
});
by('move-down').addEventListener('click', () => {
  moveBy(1);
});
by('delete-item').addEventListener('click', () => {
  if (!confirm('Видалити вибраний елемент зі сторінки?')) return;
  const unit = moveUnit(selected); if (!unit) return;
  unit.remove();
  changed(null);
});
by('apply-source').addEventListener('click', () => {
  const fragment = siteFragment(by('source-html').value);
  if (selected) selected.replaceWith(fragment);
  else canvas.replaceChildren(fragment);
  changed(null);
  hydrateSitePhotos(canvas, readSitePhoto, photos);
});

async function compressPhoto(file, angle = 0) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
    const photo = document.createElement('canvas');
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const vertical = angle % 180 !== 0;
    photo.width = vertical ? height : width;
    photo.height = vertical ? width : height;
    const ctx = photo.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, photo.width, photo.height);
    ctx.translate(photo.width / 2, photo.height / 2);
    ctx.rotate(angle * Math.PI / 180);
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    const jpeg = photo.toDataURL('image/jpeg', 0.74);
    if (jpeg.length > 680000) throw new Error('Фото завелике. Зменште його роздільність.');
    return jpeg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

by('item-photo').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || busy || selected?.tagName !== 'IMG') return;
  const image = selected;
  busy = true;
  try {
    const source = await compressPhoto(file);
    if (!canvas.contains(image)) return;
    const id = crypto.randomUUID();
    photos.set(id, source);
    image.dataset.cmsPhoto = id;
    image.src = source;
    changed(image);
    report('Фото готове. Опублікуйте зміни, щоб воно з’явилося на сайті.');
  } catch (error) {
    report(errorText(error));
  } finally {
    busy = false;
  }
});

by('publish-page').addEventListener('click', async () => {
  if (!authorized || !page || busy || training) return;
  collect();
  if (!page.title) { report('Введіть заголовок сторінки.'); return; }
  if (JSON.stringify(page).length > 235000) { report('Розмітка завелика. Розділіть матеріал на кілька сторінок.'); return; }
  const html = currentId === 'shell' ? [page.brand, page.nav, page.footer].join('') : page.html;
  const referencedPhotos = [...photos].filter(([id]) => html.includes('data-cms-photo="' + id + '"'));
  if (referencedPhotos.length > 12) { report('За раз можна опублікувати до 12 нових фото.'); return; }
  const payload = { ...page };
  busy = true;
  workspace.inert = true;
  by('publish-page').disabled = true;
  try {
    if (canvas.querySelector('.doc[href="#"]')) throw new Error('Додайте посилання до нового документа.');
    const previous = await readSitePage(currentId) || (sources[currentId] ? await sourcePage(currentId) : null);
    await publishSitePage(currentId, payload, referencedPhotos);
    // Локальна копія попередньої публікації для швидкого відновлення.
    try { if(previous) localStorage.setItem('studio-previous:'+currentId, JSON.stringify(previous)); } catch {}
    page.revision += 1;
    photos.clear();
    modified = false;
    clearDraft();
    resetHistory();
    report('Зміни опубліковано.');
    await versions.add(currentId, payload).catch(() => {});
    await refreshPages();
  } catch (error) {
    report(errorText(error));
  } finally {
    busy = false;
    workspace.inert = false;
    by('publish-page').disabled = false;
  }
});

by('add-page').addEventListener('click', () => {
  if (training || !canLeave()) return;
  record();
  const title = prompt('Назва нової сторінки')?.trim();
  if (!title || title.length > 160) return;
  currentId = 'custom-' + crypto.randomUUID().slice(0, 12);
  pageSelect.add(new Option(title, currentId));
  pageSelect.value = currentId;
  const headline = document.createElement('h1');
  headline.textContent = title;
  page = { title, revision: 0, html: '<section class="wrap section">' + headline.outerHTML + '</section>' };
  photos.clear();
  modified = true;
  renderEditor();
  resetHistory();
  record();
  report('Опублікуйте сторінку, а потім додайте посилання на неї в меню.');
});

by('delete-page').addEventListener('click', async () => {
  if (!authorized || busy || sources[currentId] || !confirm('Видалити сторінку із сайту?')) return;
  busy = true;
  try {
    if (page.revision) {
      await versions.add(currentId, page, 'deleted');
      await deleteSitePage(currentId, page.revision);
    }
    currentId = '';
    await refreshPages();
    await openPage('index');
    report('Сторінку видалено. Якщо вона була в меню, видаліть її посилання.');
  } catch (error) {
    report(errorText(error));
  } finally {
    busy = false;
  }
});

window.addEventListener('beforeunload', event => {
  if (!modified) return;
  event.preventDefault();
  event.returnValue = '';
});

async function init() {
  if (!configured()) { report('Firebase не підключено.'); return; }
  const api = await editorAuth();
  // Вхід без переходу до окремого кабінету новин.
  by('google-login').onclick = async () => { try { await api.signInWithPopup(api.auth, new api.GoogleAuthProvider()); } catch(e) { report(errorText(e)); } };
  by('logout').onclick = async () => { if(canLeave()) { record(); await api.signOut(api.auth); } };
  let check = 0;
  api.onAuthStateChanged(api.auth, async user => {
    const attempt = ++check;
    authorized = false;
    workspace.hidden = true;
    by('cms-mobile-actions').hidden = true;
    by('studio-login').hidden = !!user;
    by('logout').hidden = !user;
    by('account-name').textContent = user?.displayName || user?.email || '';
    if (!user) { report('Увійдіть, щоб почати редагування.'); return; }
    try {
      const permitted = await allowed(user);
      if (attempt !== check) return;
      if (!permitted) { report('Цьому обліковому запису доступ не надано.'); return; }
      authorized = true;
      await refreshPages();
      if (attempt !== check) return;
      workspace.hidden = false;
      by('cms-mobile-actions').hidden = false;
      const requested = new URLSearchParams(location.search).get('page');
      await openPage([...pageSelect.options].some(o=>o.value===requested) ? requested : 'index');
    } catch (error) {
      report(errorText(error));
    }
  });
}
// Локальні чернетки та історія дій. Формат опублікованих даних не змінюємо.
let history = [], cursor = -1, timer;
function state() { collect(); return JSON.stringify(page); }
function resetHistory() { clearTimeout(timer); history = [state()]; cursor = 0; updateHistory(); }
function updateHistory() { by('undo').disabled = cursor <= 0; by('redo').disabled = cursor >= history.length - 1; }
function clearDraft() {
  clearTimeout(timer);
  const id = currentId;
  localStorage.removeItem('studio-draft:' + id);
  drafts.remove(id).catch(() => {});
  by('draft-status').textContent = 'Опубліковано';
}
function saveDraft() {
  if (!modified || !page || training) return;
  const id = currentId;
  const entry = { page: structuredClone(page), photos: [...photos], savedAt: Date.now() };
  drafts.put(id, entry).then(() => {
    if (id === currentId && modified) by('draft-status').textContent = 'Чернетку збережено на цьому пристрої';
  }).catch(() => {
    if (id === currentId) by('draft-status').textContent = 'Чернетка не збереглася. Зробіть резервну копію.';
  });
}
async function restoreDraft() {
  const id = currentId;
  if (training) return;
  try {
    const draft = await drafts.get(id) || JSON.parse(localStorage.getItem('studio-draft:' + id));
    if (!draft?.page || id !== currentId || !authorized) return;
    if (draft.page.revision !== page.revision) {
      by('draft-status').textContent = 'Є старіша чернетка. Експортуйте її з меню історії перед новими змінами.';
      return;
    }
    if (!confirm('Є локальна чернетка. Відновити зміни?')) return;
    page = draft.page;
    for (const [photoId, source] of draft.photos || []) photos.set(photoId, source);
    modified = true;
    renderEditor();
    record();
  } catch {
    by('draft-status').textContent = 'Не вдалося відновити локальну чернетку.';
  }
}
function record() { clearTimeout(timer); if (!page) return; const value = state(); if (value !== history[cursor]) { history.splice(cursor+1); history.push(value); if(history.length>40) history.shift(); cursor=history.length-1; } updateHistory(); saveDraft(); }
function queueRecord() { clearTimeout(timer); timer=setTimeout(record,350); }
function travel(delta) { if (busy || !page) return; if(delta<0) record(); const next=cursor+delta; if(next<0 || next>=history.length)return; cursor=next; page=JSON.parse(history[cursor]); modified=true; renderEditor(); updateHistory(); saveDraft(); }
by('undo').onclick=()=>travel(-1); by('redo').onclick=()=>travel(1);
by('mobile-preview').onclick=()=>{ const on=canvas.classList.toggle('studio-mobile'); by('mobile-preview').textContent=on?'Комп’ютер':'Телефон'; };
by('preview-only').onclick=()=>{ const on=workspace.classList.toggle('studio-preview-only'); by('preview-only').textContent=on?'Редагувати':'Перегляд'; sorters.forEach(s=>s.option('disabled',on)); };
by('team-shortcut').onclick=async()=>{ if(currentId!=='index'){if(!canLeave())return; await openPage('index');} canvas.querySelector('#team')?.scrollIntoView({behavior:'smooth'}); };
// Фотографію можна замінити без пошуку технічних параметрів.
function photoFields(node) {
  const box=by('photo-fields'); box.hidden=node?.tagName!=='IMG' || Boolean(node.closest('.person'));
  if(box.hidden)return;
  by('photo-replace').onclick=()=>openPhotoDialog(node);
  by('photo-current').textContent=node.alt||'Фотографія';
}
canvas.addEventListener('dblclick',e=>{
  if(workspace.classList.contains('studio-preview-only'))return;
  const img=e.target.closest('img');if(img){selectItem(img);openPhotoDialog(img);}
});
function personFields(node) {
 const box=by('person-fields'); box.replaceChildren(); const card=node?.closest('.person'); box.hidden=!card; if(!card)return;
 const title=document.createElement('h3'); title.textContent='Картка учасника'; box.append(title);
 for(const [caption,selector,tag,cls] of [['Ім’я та прізвище','h3','h3',''],['Група','.meta','div','meta'],['Посада','strong','strong',''],['Про учасника','p','p','']]) {
   const label=document.createElement('label'); label.textContent=caption; const input=document.createElement(tag==='p'?'textarea':'input'); input.value=card.querySelector(selector)?.textContent||''; label.append(input); box.append(label);
   input.oninput=()=>{ let field=card.querySelector(selector); if(!field){field=document.createElement(tag);field.className=cls;card.querySelector('.card-body').append(field);} field.textContent=input.value; modified=true;queueRecord(); };
 }
 const photo=document.createElement('button');photo.type='button';photo.textContent='Змінити фотографію';photo.onclick=()=>{const img=card.querySelector('img');if(img){selectItem(img);openPhotoDialog(img);}};box.append(photo);
 const img=card.querySelector('img'); if(img){const preview=document.createElement('img');preview.className='studio-person-preview';preview.alt=img.alt; if(img.getAttribute('src'))preview.src=img.src;box.prepend(preview);}
}
canvas.addEventListener('dblclick',e=>{ if(workspace.classList.contains('studio-preview-only'))return; const node=e.target.closest('h1,h2,h3,h4,p,small,strong,span,div.meta');if(!node||[...node.children].some(n=>!n.classList.contains('studio-grip')))return;node.contentEditable='true';node.draggable=false;node.focus();node.addEventListener('blur',()=>{node.removeAttribute('contenteditable');modified=true;changed(node);},{once:true}); });
canvas.addEventListener('input',e=>{if(e.target.isContentEditable){modified=true;queueRecord();}});
// Сортування лише за окрему ручку: текст і фото залишаються доступними для редагування.
// Переміщуємо цілі картки, а не їхні заголовки чи службові обгортки.
function isMovable(node,parent=node?.parentElement){
 if(!node || !parent || node.hidden || node.id==='publication-list') return false;
 if(parent===canvas) return node.matches('section,article,nav,div,a,p,h1,h2,h3,img,figure,span');
 if(parent.matches('.docs')) return node.matches('.doc');
 if(parent.matches('.grid:not(#publication-list)')) return node.matches('.card,.photo');
 return false;
}
function moveUnit(node){for(let n=node;n && n!==canvas;n=n.parentElement){if(isMovable(n))return n;}return null;}
function moveBy(direction){const unit=moveUnit(selected);if(!unit)return;let next=direction<0?unit.previousElementSibling:unit.nextElementSibling;while(next&&!isMovable(next))next=direction<0?next.previousElementSibling:next.nextElementSibling;if(!next)return;direction<0?next.before(unit):next.after(unit);changed(unit);}
let sorters = [];
function markDraggable() {
  sorters.forEach(instance => instance.destroy()); sorters = [];
  canvas.querySelectorAll('.studio-grip,.studio-insert').forEach(node => node.remove());
  canvas.querySelectorAll('[data-studio-sort]').forEach(node => node.removeAttribute('data-studio-sort'));
  if (!window.Sortable) report('Модуль перетягування недоступний. Скористайтеся стрілками.');
  // Окремі ручки для розділів, документів і карток не конфліктують між собою.
  const groups = [canvas, ...canvas.querySelectorAll('.grid:not(#publication-list),.docs')];
  for (const group of groups) {
    const kind = group === canvas ? 'section' : group.matches('.docs') ? 'document' : 'card';
    const handle = '.studio-grip-' + kind;
    for (const node of group.children) {
      if (!isMovable(node,group)) continue;
      node.dataset.studioSort = kind;
      const grip = document.createElement('span');
      grip.className = 'studio-grip studio-grip-' + kind;
      grip.textContent = '⠿'; grip.title = 'Утримуйте та перетягніть';
      grip.setAttribute('aria-hidden','true'); node.prepend(grip);
    }
    const options = {handle, draggable: '[data-studio-sort="'+kind+'"]', animation:150,
      forceFallback:true, fallbackOnBody:true, fallbackTolerance:5, swapThreshold:0.65,
      scroll:true, scrollSensitivity:80, scrollSpeed:15, ghostClass:'studio-ghost',
      fallbackClass:'studio-drag-copy', disabled:workspace.classList.contains('studio-preview-only'),
      onMove:e=>e.to===e.from || e.dragged.matches('.doc,.person'),
      onStart:()=>{document.body.classList.add('studio-dragging');},
      onEnd:e=>{document.body.classList.remove('studio-dragging');
        // Не знищуємо Sortable, доки бібліотека не завершила обробку події.
        if(e.from!==e.to || e.oldIndex!==e.newIndex) setTimeout(()=>{if(canvas.contains(e.item)) changed(e.item);},0);
      }};
    if(kind==='document') Object.assign(options,{group:'studio-documents',direction:'vertical',emptyInsertThreshold:25});
    if(kind==='card' && group.querySelector(':scope > .person')) options.group={name:'studio-people',put:(to,from,item)=>item.matches('.person')};
    if(window.Sortable) sorters.push(new window.Sortable(group,options));
  }
  insertButtons();
}
// Документи зберігаються як звичайні картки; PDF залишається на Google Диску.
function driveLink(value) {
  try { const u=new URL(value); return u.protocol==='https:' && u.hostname==='drive.google.com' && (/^\/file\/d\/[A-Za-z0-9_-]+(?:\/|$)/.test(u.pathname) || (u.pathname==='/open' && /^[A-Za-z0-9_-]+$/.test(u.searchParams.get('id')||''))); } catch { return false; }
}
function documentFields(node) {
  const box=by('document-fields'); box.replaceChildren(); const doc=node?.closest('.doc'); box.hidden=!doc; if(!doc)return;
  const heading=document.createElement('h3'); heading.textContent='Документ'; box.append(heading);
  const hint=document.createElement('p'); hint.textContent='Завантажте PDF на Google Диск, відкрийте доступ усім, хто має посилання, та вставте посилання нижче.'; box.append(hint);
  const title=doc.querySelector('strong'), desc=doc.querySelector('small') || document.createElement('small');
  // Не змінюємо документ лише через його вибір.
  const updateDescription=v=>{if(!desc.parentNode)(title?.parentNode||doc).append(desc);desc.textContent=v;};
  for(const [label,value,apply] of [['Назва',title?.textContent||'',v=>{if(title)title.textContent=v;}],['Опис',desc.textContent,updateDescription],['Посилання Google Диск',doc.getAttribute('href')||'',v=>{if(!driveLink(v)){report('Вставте посилання на файл Google Диска.');return;}doc.href=v;doc.target='_blank';doc.rel='noopener noreferrer';}]]) {
    const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.value=value;l.append(input);box.append(l);input.onchange=()=>{apply(input.value.trim());modified=true;record();};
  }
  const open=document.createElement('button');open.type='button';open.textContent='Відкрити PDF для перевірки';open.onclick=()=>{const href=doc.getAttribute('href');if(safeSiteUrl(href||'')&&href!=='#')window.open(href,'_blank','noopener,noreferrer');};box.append(open);
}
function addDocument(){
  const group=selected?.closest('.docs') || canvas.querySelector('.docs');
  if(!group){report('Спочатку відкрийте сторінку «Документи».');return;}
  const node=siteFragment(templates.document).firstElementChild;group.append(node);changed(node);by('document-fields').querySelector('input')?.focus();
}
async function shortcut(id,part){if(currentId!==id){if(!canLeave())return;record();await openPage(id);}if(part&&currentId===id){collect();activePart=part;renderEditor();}}
by('docs-shortcut').onclick=()=>shortcut('documents');
by('menu-shortcut').onclick=()=>shortcut('shell','nav');

window.addEventListener('keydown',e=>{if(!authorized||e.target.closest('input,textarea,[contenteditable=true]'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(e.shiftKey?1:-1);}});
// Покрокова довідка: не змінює вміст і не публікує навчальні дії.
const lessons=[
 ['page-select','Оберіть сторінку','У списку є головна, документи, студентське життя та інші сторінки.'],
 ['cms-canvas','Змініть текст','Натисніть на текст і введіть новий у панелі редагування. Подвійне натискання дозволяє редагувати на сторінці.'],
 ['cms-canvas','Замініть фотографію','Натисніть на фото, потім «Замінити фото». Або двічі натисніть на саме фото.'],
 ['cms-canvas','Перемістіть блок','Утримуйте синю ручку ⠿ та перемістіть блок. Документи можна переносити між списками. Стрілки в панелі — запасний спосіб.'],
 ['add-kind','Додайте учасника','Виберіть картку учасника, натисніть «Додати» та заповніть поля.'],
 ['docs-shortcut','Додайте PDF','Завантажте файл на Google Диск, дозвольте перегляд усім за посиланням. У документах додайте назву та вставте посилання.'],
 ['undo','Виправте помилку','Скасувати — Ctrl+Z. Повторити — Ctrl+Shift+Z.'],
 ['mobile-preview','Перевірте вигляд','Перегляньте сторінку на вузькому екрані перед публікацією.'],
 ['publish-page','Опублікуйте зміни','Натискайте цю кнопку лише після перевірки. Навчання нічого не публікує.']
];
let lessonIndex=0;const lessonDialog=by('studio-tutorial');
function showLesson(){const [id,title,body]=lessons[lessonIndex];document.querySelectorAll('.studio-highlight').forEach(n=>n.classList.remove('studio-highlight'));const target=by(id);target.classList.add('studio-highlight');target.scrollIntoView({block:'center',behavior:'smooth'});by('lesson-count').textContent=`Крок ${lessonIndex+1} із ${lessons.length}`;by('lesson-title').textContent=title;by('lesson-body').textContent=body;by('lesson-back').disabled=lessonIndex===0;by('lesson-next').textContent=lessonIndex===lessons.length-1?'Завершити':'Далі →';}
function closeLesson(){lessonDialog.close();document.querySelectorAll('.studio-highlight').forEach(n=>n.classList.remove('studio-highlight'));}
by('tutorial-open').onclick=()=>{lessonIndex=0;if(!lessonDialog.open)lessonDialog.show();showLesson();};
by('lesson-next').onclick=()=>{if(lessonIndex===lessons.length-1)closeLesson();else{lessonIndex++;showLesson();}};
by('lesson-back').onclick=()=>{if(lessonIndex>0){lessonIndex--;showLesson();}};
by('lesson-close').onclick=closeLesson;
// Шаблони залежать від призначення сторінки, а не від HTML-тегів.
const catalog = {news:['Новина','▤'],person:['Учасник','◉'],document:['PDF-документ','▧'],section:['Розділ','▭'],heading:['Заголовок','H'],text:['Текст','≡'],link:['Посилання','↗'],photo:['Фото','▨'],gallery:['Галерея','▦'],columns:['Три колонки','▥'],button:['Кнопка','▰']};
const sectors = '#study,#culture,#sports,#information,#social,#dorm';
function updateCatalog(){
 const kinds = currentId==='life'?['news','gallery','section','text','link','photo']:currentId==='documents'?['document','section','link','text']:currentId==='index'?['person','news','section','gallery','button','photo','text','link']:Object.keys(catalog).filter(k=>k!=='news');
 const box=by('studio-catalog');box.replaceChildren();
 for(const k of kinds){const b=document.createElement('button');b.type='button';b.className='template-tile';const icon=document.createElement('span');icon.textContent=catalog[k][1];b.append(icon,document.createTextNode(catalog[k][0]));b.onclick=()=>{by('add-kind').value=k;by('add-item').click();};box.append(b);}
}
function addNews(section=selected?.closest(sectors)){
 if(currentId==='life'&&!section){chooseSector();return;}
 const root=section||selected?.closest('section')||canvas.querySelector('section:has(.grid)');if(!root){report('Спочатку оберіть розділ.');return;}
 let grid=[...root.querySelectorAll(':scope > .grid')].find(g=>g.querySelector('a.card')||!g.children.length);
 if(!grid){grid=document.createElement('div');grid.className='grid';root.append(grid);}
 const card=siteFragment('<a class="card news-standard" href="#"><div class="photo"><img alt="Фото новини"></div><div class="card-body"><div class="meta">Дата · Категорія</div><h3>Назва новини</h3><p>Короткий опис</p></div></a>').firstElementChild;
 grid.append(card);changed(card);by('news-fields').querySelector('input')?.focus();
}
function insertButtons(){
 if(currentId!=='life')return;
 for(const section of canvas.querySelectorAll(sectors)){const b=document.createElement('button');b.type='button';b.className='studio-insert';b.textContent='+ Додати новину';b.onclick=e=>{e.stopPropagation();addNews(section);};section.append(b);}
}
function newsFields(node){
 const box=by('news-fields');box.replaceChildren();const card=node?.closest('a.card:not(.person)');box.hidden=!card;if(!card)return;
 const h=document.createElement('h3');h.textContent='Новина';box.append(h);
 const body=card.querySelector('.card-body');if(!body)return;
 for(const [caption,selector,tag] of [['Назва','h3','h3'],['Дата та категорія','.meta','div'],['Короткий опис','p','p']]){
  const label=document.createElement('label');label.textContent=caption;const input=document.createElement(tag==='p'?'textarea':'input');input.value=body.querySelector(selector)?.textContent.replace(/^↗\s*/,'')||'';label.append(input);box.append(label);input.oninput=()=>{let field=body.querySelector(selector);if(!field){field=document.createElement(tag);if(selector==='.meta')field.className='meta';body.append(field);}field.textContent=input.value;modified=true;queueRecord();};
 }
 const label=document.createElement('label');label.textContent='Посилання на публікацію';const input=document.createElement('input');input.value=card.getAttribute('href')||'';label.append(input);box.append(label);input.onchange=()=>{if(!safeSiteUrl(input.value)){report('Некоректне посилання.');return;}card.setAttribute('href',input.value);modified=true;record();};
 const size=document.createElement('select');for(const [v,t] of [['compact','Компактна'],['standard','Стандартна'],['wide','Широка']])size.add(new Option(t,v));size.value=['compact','standard','wide'].find(v=>card.classList.contains('news-'+v))||'standard';const sl=document.createElement('label');sl.textContent='Розмір картки';sl.append(size);box.append(sl);size.onchange=()=>{card.classList.remove('news-compact','news-standard','news-wide');card.classList.add('news-'+size.value);modified=true;record();};
 const photo=document.createElement('button');photo.type='button';photo.textContent='Замінити фото';photo.onclick=()=>{const img=card.querySelector('img');if(img){selectItem(img);openPhotoDialog(img);}};box.append(photo);
}
// Резервна копія поточної сторінки не змінює дані на сервері.



// Контекстні налаштування: зберігаємо лише дозволені класи, без довільного CSS.
function renderInspector(node){
 const box=by('studio-inspector');box.replaceChildren();if(!node)return;
 const field=(caption,values,prefix,target=node)=>{const label=document.createElement('label');label.textContent=caption;const input=document.createElement('select');for(const [v,t] of values)input.add(new Option(t,v));input.value=values.find(([v])=>target.classList.contains(prefix+v))?.[0]||'';input.onchange=()=>{for(const c of [...target.classList])if(c.startsWith(prefix))target.classList.remove(c);if(input.value)target.classList.add(prefix+input.value);modified=true;record();};label.append(input);box.append(label);};
 if(node.matches('h1,h2,h3,h4,p,span,strong,small,a')&&!node.matches('.card,.doc')){
  field('Розмір тексту',[['','Автоматично'],['sm','Малий'],['md','Звичайний'],['lg','Великий'],['xl','Дуже великий']],'sr-size-');
  field('Шрифт',[['','Як на сайті'],['sans','Без зарубок'],['serif','Із зарубками'],['mono','Моноширинний']],'sr-font-');
  field('Накреслення',[['','Як на сайті'],['bold','Жирний'],['normal','Звичайний'],['italic','Курсив']],'sr-weight-');
  field('Вирівнювання',[['','Як на сайті'],['left','Ліворуч'],['center','По центру'],['right','Праворуч']],'sr-align-');
 }
 // Кольори зберігаємо у перевірених атрибутах, а не у довільному CSS.
 const colorField=(caption,attr,property)=>{const label=document.createElement('label');label.textContent=caption;const row=document.createElement('div');row.className='color-row';const input=document.createElement('input');input.type='color';const rgb=getComputedStyle(node)[property].match(/\d+/g);input.value=node.getAttribute(attr)|| (rgb? '#'+rgb.slice(0,3).map(x=>Number(x).toString(16).padStart(2,'0')).join(''):'#ffffff');input.onchange=()=>{node.setAttribute(attr,input.value);applyDesign(node);modified=true;record();};const reset=document.createElement('button');reset.type='button';reset.textContent='Скинути';reset.onclick=()=>{node.removeAttribute(attr);applyDesign(node);changed(node);};row.append(input,reset);label.append(row);box.append(label);};
 if(!node.matches('img')){colorField('Колір тексту','data-sr-color','color');colorField('Колір фону','data-sr-bg','backgroundColor');}
 if(node.matches('section,article,.card,.doc,.pill,figure')){
   field('Внутрішні відступи',[['','За замовчуванням'],['small','Малі'],['medium','Середні'],['large','Великі']],'sr-pad-');
   field('Тінь',[['','За замовчуванням'],['none','Без тіні'],['light','Легка'],['deep','Виразна']],'sr-shadow-');
   field('Скруглення',[['','Як на сайті'],['none','Без скруглення'],['soft','М’яке'],['round','Велике']],'sr-radius-'); }
 const img=node.matches('img')?node:node.closest('.collage')?.querySelector('img');
 if(img){const b=document.createElement('button');b.type='button';b.textContent='Налаштувати фотографію';b.onclick=()=>openPhotoDialog(img);box.append(b);field('Кадрування',[['','Як на сайті'],['contain','Усе фото'],['cover','Заповнити рамку']],'sr-fit-',img);field('Фокус фото',[['','По центру'],['top','Вгорі'],['bottom','Внизу'],['left','Ліворуч'],['right','Праворуч']],'sr-focus-',img);const frame=img.closest('.collage')||img;field('Ширина фото',[['','Автоматично'],['small','Мала'],['medium','Середня'],['full','Повна']],'sr-width-',frame);field('Положення фото',[['','Автоматично'],['left','Ліворуч'],['center','По центру'],['right','Праворуч']],'sr-place-',frame);}
}
// Нове фото створюється тільки після підтвердження коректного джерела.
let photoTarget=null;
function openPhotoDialog(target){photoTarget=target; populatePhotoLibrary(target);by('photo-url').value='';by('photo-file').value='';by('photo-description').value=target?.alt||'';by('photo-error').textContent='';by('photo-dialog').showModal();}
by('photo-confirm').onclick=async()=>{if(busy)return;const file=by('photo-file').files[0],url=by('photo-url').value.trim();const reuse=libraryPhotos[Number(by('photo-library').value)];const error=by('photo-error');if(!file&&!reuse&&(!url||!safeSiteUrl(url,true))){error.textContent='Оберіть файл або введіть коректне посилання.';return;}busy=true;by('photo-confirm').disabled=true;try{const source=file?await compressPhoto(file,Number(by('photo-rotation').value)):(reuse?.src||url);const probe=new Image();probe.src=source;await probe.decode();if(photoTarget&&!canvas.contains(photoTarget))throw Error('Фото більше не існує.');const img=photoTarget||document.createElement('img');img.alt=by('photo-description').value;img.loading='lazy';if(file){const id=crypto.randomUUID();photos.set(id,source);img.dataset.cmsPhoto=id;}else if(reuse?.dataset.cmsPhoto) img.dataset.cmsPhoto=reuse.dataset.cmsPhoto; else delete img.dataset.cmsPhoto;img.src=source;if(!photoTarget){const figure=document.createElement('figure');figure.className='sr-added-photo';figure.append(img);const unit=moveUnit(selected);if(unit?.parentElement===canvas)unit.after(figure);else canvas.append(figure);}by('photo-dialog').close();changed(img);}catch(e){error.textContent='Не вдалося завантажити фото: '+errorText(e);}finally{busy=false;by('photo-confirm').disabled=false;}};
function chooseSector(){const list=by('sector-choice');list.replaceChildren();for(const section of canvas.querySelectorAll(sectors)){const b=document.createElement('button');b.textContent=section.querySelector('h2')?.textContent||section.id;b.onclick=()=>{by('sector-dialog').close();addNews(section);};list.append(b);}by('sector-dialog').showModal();}
// На телефоні панель налаштувань відкривається окремо від полотна.
function isMobileEditor() {
  return matchMedia('(max-width: 850px)').matches;
}

function showInspectorPanel(panel) {
  const inspector = by('cms-inspector');
  inspector.dataset.panel = panel;
  for (const button of inspector.querySelectorAll('.inspector-switch [data-inspector-panel]')) {
    button.setAttribute('aria-pressed', String(button.dataset.inspectorPanel === panel));
  }
  if (isMobileEditor()) inspector.scrollTop = 0;
}

function openMobileInspector(panel) {
  workspace.classList.add('sr-inspector-open');
  showInspectorPanel(panel);
}

function closeMobileInspector() {
  workspace.classList.remove('sr-inspector-open');
}

by('mobile-inspector').onclick = () => {
  if (workspace.classList.contains('sr-inspector-open')) closeMobileInspector();
  else openMobileInspector(selected ? 'edit' : 'add');
};
by('mobile-close').onclick = closeMobileInspector;
by('select-on-canvas').onclick = closeMobileInspector;
by('cms-inspector').addEventListener('click', event => {
  const choice = event.target.closest('[data-inspector-panel]');
  if (choice) showInspectorPanel(choice.dataset.inspectorPanel);
});

// Палітра застосовується до наявних блоків без зміни структури сторінки.
const presets=[['Лавандова','lavender'],['Океан','ocean'],['Шавлія','sage'],['Монохром','mono'],['Початкова','']];
by('design-open').onclick=()=>{if(!page)return;if(currentId==='shell'){openGlobalDesign();return;}const list=by('design-presets');list.replaceChildren();for(const [name,value] of presets){const button=document.createElement('button');button.type='button';button.textContent=name;button.onclick=()=>{for(const block of canvas.children){for(const c of [...block.classList])if(c.startsWith('sr-theme-'))block.classList.remove(c);if(value)block.classList.add('sr-theme-'+value);}changed();by('design-dialog').close();};list.append(button);}by('design-dialog').showModal();};

function mountSelectionText(node, visible) {
  const host = by('cms-rich');
  host.hidden = !visible;
  host.replaceChildren();
  if (!visible) return;
  mountRichEditor(host, node.innerHTML, html => {
    const fragment = siteFragment(html);
    // Вибраний текстовий блок зберігає власний заголовок, клас і позицію.
    for (const child of [...fragment.children]) {
      if (child.matches('h2,h3,p,div,ul,ol,blockquote')) child.replaceWith(...child.childNodes);
    }
    node.replaceChildren(fragment);
    modified = true;
    queueRecord();
  }, { inlineOnly: true });
}

function mountGroupControls(node) {
  const person = node?.closest('.person');
  const documentCard = node?.closest('.doc');
  const story = node?.closest('a.card:not(.person)');
  const move = (target, item) => { target.append(item); changed(item); };
  if (person) groupControl(by('person-fields'), person, [...canvas.querySelectorAll('.grid')].filter(grid => grid.querySelector('.person') || grid.dataset.group === 'people'), move);
  if (documentCard) {
    const panel = by('document-fields');
    for (const [labelText, key, type] of [['Категорія', 'docCategory', 'text'], ['Навчальний рік', 'docYear', 'text'], ['Дата документа', 'docDate', 'date']]) {
      const label = document.createElement('label');
      label.textContent = labelText;
      const field = document.createElement('input');
      field.type = type;
      field.maxLength = 90;
      field.value = documentCard.dataset[key] || '';
      field.oninput = () => { documentCard.dataset[key] = field.value; modified = true; queueRecord(); };
      label.append(field);
      panel.append(label);
    }
    groupControl(panel, documentCard, [...canvas.querySelectorAll('.docs')], move);
  }
  if (story && currentId === 'life') groupControl(by('news-fields'), story, [...canvas.querySelectorAll('#study>.grid,#culture>.grid,#sports>.grid,#information>.grid,#social>.grid')].filter(grid => !grid.querySelector('.gallery-item')), move);
}

let libraryPhotos = [];
function populatePhotoLibrary(target) {
  libraryPhotos = [...canvas.querySelectorAll('img[src]')].filter(image => image !== target && (image.dataset.cmsPhoto || safeSiteUrl(image.getAttribute('src'), true)));
  const menu = by('photo-library');
  menu.replaceChildren(new Option('Оберіть інше джерело', ''));
  libraryPhotos.forEach((image, index) => menu.add(new Option(image.alt || 'Фото ' + (index + 1), String(index))));
  by('photo-rotation').value = '0';
}

by('photo-dialog').addEventListener('paste', event => {
  const file = [...event.clipboardData.files].find(item => item.type.startsWith('image/'));
  if (!file) return;
  event.preventDefault();
  const transfer = new DataTransfer();
  transfer.items.add(file);
  by('photo-file').files = transfer.files;
});

function plainButton(label, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'filter';
  button.textContent = label;
  button.onclick = handler;
  return button;
}

by('mode-toggle').onclick = () => {
  const enabled = workspace.dataset.mode === 'simple';
  workspace.dataset.mode = enabled ? 'designer' : 'simple';
  by('mode-toggle').setAttribute('aria-pressed', String(enabled));
  by('mode-toggle').textContent = enabled ? 'Простий режим' : 'Режим дизайнера';
};
by('quick-doc').onclick = async () => {
  await shortcut('documents');
  if (currentId === 'documents' && !busy) {
    addDocument();
    if (matchMedia('(max-width: 850px)').matches) workspace.classList.add('sr-inspector-open');
  }
};
by('diagnostics-open').onclick = () => {
  const content = showStudioDialog('Стан поточної сторінки');
  const results = diagnose(canvas);
  if (modified) results.unshift(['Увага', 'Чернетка', 'Є неопубліковані зміни.']);
  if (!results.length) content.textContent = 'У відкритій сторінці перевірка не виявила проблем.';
  for (const [severity, label, advice] of results) {
    const notice = document.createElement('p');
    notice.className = 'studio-diagnostic';
    notice.textContent = severity + ' · ' + label + ' — ' + advice;
    content.append(notice);
  }
};

function navigateCommands() {
  if (!authorized) return;
  commandPalette([
    ['Редагувати головну', () => shortcut('index')],
    ['Редагувати документи', () => shortcut('documents')],
    ['Відкрити меню сайту', () => shortcut('shell', 'nav')],
    ['Перевірити стан сторінки', () => by('diagnostics-open').click()],
    ['Відкрити навчання', () => by('tutorial-open').click()],
    ['Зберегти вибраний блок як шаблон', saveUserTemplate],
    ['Додати з власних шаблонів', showUserTemplates],
    ['Перегляд на пристроях', () => by('device-open').click()]
  ]);
}
by('commands-open').onclick = navigateCommands;
document.addEventListener('keydown', event => {
  if (authorized && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    navigateCommands();
  }
});

by('device-open').onclick = () => {
  if (!page) return;
  const fragment = siteFragment(snapshotHtml());
  for (const image of fragment.querySelectorAll('img[data-cms-photo]')) {
    const live = [...canvas.querySelectorAll('img[data-cms-photo]')].find(node => node.dataset.cmsPhoto === image.dataset.cmsPhoto);
    if (live?.src.startsWith('data:image/jpeg;base64,')) image.src = live.src;
  }
  const previewContent = document.createElement('main');
  previewContent.append(fragment);
  applyDesign(previewContent);
  const previewDocument = document.implementation.createHTMLDocument('Попередній перегляд');
  previewDocument.documentElement.lang = 'uk';
  const viewport = previewDocument.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width,initial-scale=1';
  previewDocument.head.append(viewport);
  for (const stylesheet of ['styles.css', 'news.css', 'design.css']) {
    const link = previewDocument.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('assets/css/' + stylesheet, location.href).href;
    previewDocument.head.append(link);
  }
  previewDocument.body.append(previewContent);
  by('device-frame').srcdoc = '<!doctype html>' + previewDocument.documentElement.outerHTML;
  by('device-size').dispatchEvent(new Event('change'));
  by('device-dialog').showModal();
};
by('device-size').onchange = () => { by('device-frame').width = by('device-size').value; };

by('backup-page').onclick = async () => {
  if (!page || busy) return;
  collect();
  try { await exportPage(currentId, page, photos, readSitePhoto); }
  catch (error) { report(errorText(error)); }
};
by('backup-import').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || !page || busy || !confirm('Замінити поточну чернетку даними з копії?')) return;
  busy = true;
  try {
    const restored = await importPage(file, currentId, page.revision, readSitePhoto);
    page = restored.page;
    photos.clear();
    for (const [id, source] of restored.photos) photos.set(id, source);
    modified = true;
    renderEditor();
    record();
    report('Копію відновлено як чернетку.');
  } catch (error) {
    report(errorText(error));
  } finally {
    busy = false;
  }
};

by('history-local').onclick = async () => {
  if (!page || busy || training) return;
  const content = showStudioDialog('Історія публікацій');
  try {
    const id = currentId;
    const savedDraft = await drafts.get(id);
    const [localVersions, cloud] = await Promise.all([versions.get(id), listSiteRevisions(id).catch(() => [])]);
    const log = [...cloud, ...localVersions];
    const previous = JSON.parse(localStorage.getItem('studio-previous:' + id));
    if (previous) log.push({ page: previous, kind: 'previous' });
    if (savedDraft?.page?.revision !== undefined && savedDraft.page.revision !== page.revision) {
      content.append(plainButton('Експортувати старішу чернетку', () => {
        exportPage(id, savedDraft.page, new Map(savedDraft.photos), readSitePhoto).catch(error => report(errorText(error)));
      }));
    }
    if (!log.length) content.append(document.createTextNode('Для цієї сторінки ще немає попередніх версій.'));
    for (const entry of log) {
      const date = entry.at ? new Date(entry.at).toLocaleString('uk-UA') : 'Попередня версія';
      content.append(plainButton(date + ' · ' + entry.page.title, () => {
        if (!confirm('Відновити цю версію як чернетку?')) return;
        page = { ...entry.page, revision: page.revision };
        photos.clear();
        modified = true;
        renderEditor();
        record();
        by('studio-dialog').close();
      }));
    }
  } catch (error) { content.textContent = errorText(error); }
};

by('training-start').onclick = () => {
  if (training || !canLeave()) return;
  record();
  previousPage = currentId || 'index';
  training = true;
  currentId = 'training';
  pageSelect.add(new Option('Тренувальна сторінка', currentId));
  pageSelect.value = currentId;
  page = { title: 'Тренувальна сторінка', revision: 0, html: '<section class="wrap section"><h1>Спробуйте змінити цей заголовок</h1><p>Додайте текст, посилання або фото. Зміни тут не впливають на сайт.</p></section>' };
  photos.clear();
  modified = false;
  by('training-stop').hidden = false;
  by('publish-page').disabled = true;
  by('open-page').hidden = true;
  by('add-page').disabled = true;
  renderEditor();
  by('delete-page').hidden = true;
  resetHistory();
  report('Режим тренування. Публікацію вимкнено.');
};
by('training-stop').onclick = async () => {
  training = false;
  modified = false;
  by('training-stop').hidden = true;
  by('publish-page').disabled = false;
  by('open-page').hidden = false;
  by('add-page').disabled = false;
  [...pageSelect.options].find(option => option.value === 'training')?.remove();
  await openPage(previousPage);
};

init().catch(error => report(errorText(error)));

function openGlobalDesign() {
  if (activePart !== 'brand') {
    collect();
    activePart = 'brand';
    renderEditor();
  }
  const content = showStudioDialog('Загальне оформлення сайту');
  let settings = canvas.querySelector('.sr-global-settings');
  if (!settings) {
    settings = document.createElement('span');
    settings.className = 'sr-global-settings';
    settings.hidden = true;
    canvas.append(settings);
  }
  const groups = [
    ['Палітра', 'sr-theme-', [['', 'Початкова'], ['lavender', 'Лавандова'], ['ocean', 'Океан'], ['sage', 'Шавлія'], ['mono', 'Монохром']]],
    ['Шрифт', 'sr-global-font-', [['', 'Початковий'], ['sans', 'Системний'], ['serif', 'Із зарубками']]]
  ];
  for (const [caption, prefix, entries] of groups) {
    const label = document.createElement('label');
    label.textContent = caption + ' ';
    const select = document.createElement('select');
    entries.forEach(([id, name]) => select.add(new Option(name, id)));
    select.value = [...settings.classList].find(name => name.startsWith(prefix))?.slice(prefix.length) || '';
    select.onchange = () => {
      for (const name of [...settings.classList]) if (name.startsWith(prefix)) settings.classList.remove(name);
      if (select.value) settings.classList.add(prefix + select.value);
      changed();
    };
    label.append(select);
    content.append(label);
  }
  const hint = document.createElement('p');
  hint.textContent = 'Налаштування застосовуються до всіх сторінок після публікації оформлення.';
  content.append(hint);
}

document.querySelector('.studio-tools').addEventListener('click', event => {
  event.target.closest('.tool-menu[open] :is(button,a)')?.closest('details')?.removeAttribute('open');
});
for (const menu of document.querySelectorAll('.tool-menu')) {
  menu.addEventListener('toggle', () => {
    if (menu.open) for (const other of document.querySelectorAll('.tool-menu[open]')) {
      if (other !== menu) other.open = false;
    }
  });
}

function reusableBlock() {
  const item = moveUnit(selected) || selected;
  if (!item || !canvas.contains(item)) return '';
  const copy = item.cloneNode(true);
  copy.querySelectorAll('.studio-grip,.studio-insert,.studio-photo-action').forEach(node => node.remove());
  [copy, ...copy.querySelectorAll('[id]')].forEach(node => node.removeAttribute('id'));
  copy.querySelectorAll('[data-cms-photo]').forEach(node => node.removeAttribute('src'));
  const pending = [...copy.querySelectorAll('[data-cms-photo]')].some(node => photos.has(node.dataset.cmsPhoto));
  if (pending) { report('Опублікуйте нові фото перед збереженням блока як шаблону.'); return ''; }
  return cleanSiteHtml(copy.outerHTML);
}

function userTemplates() {
  try { return JSON.parse(localStorage.getItem('studrada-block-templates-v1')) || []; }
  catch { return []; }
}

function saveUserTemplate() {
  const markup = reusableBlock();
  if (!markup) return;
  const name = prompt('Назва шаблону')?.trim().slice(0, 80);
  if (!name) return;
  try {
    const templates = userTemplates();
    localStorage.setItem('studrada-block-templates-v1', JSON.stringify([{ name, markup }, ...templates].slice(0, 16)));
    report('Шаблон збережено в цьому браузері.');
  } catch { report('Не вдалося зберегти шаблон у цьому браузері.'); }
}

function showUserTemplates() {
  const content = showStudioDialog('Мої шаблони');
  const entries = userTemplates();
  if (!entries.length) { content.textContent = 'Оберіть блок на полотні та збережіть його як шаблон.'; return; }
  for (const entry of entries) {
    content.append(plainButton('Додати · ' + entry.name, () => {
      const fragment = siteFragment(entry.markup);
      const node = fragment.firstElementChild;
      if (!node) return;
      if (node.matches('.person,.doc,a.card')) {
        const compatible = node.matches('.doc') ? '.docs' : node.matches('.person') ? '.grid:has(.person)' : '.grid:has(a.card)';
        const group = selected?.closest(compatible) || canvas.querySelector(compatible);
        if (!group) { report('На цій сторінці немає групи для цього шаблону.'); return; }
        group.append(fragment);
      } else canvas.append(fragment);
      hydrateSitePhotos(canvas, readSitePhoto, photos);
      changed(node);
      by('studio-dialog').close();
    }));
  }
}

const mobileSitePublish = by('mobile-site-publish');
const sitePublish = by('publish-page');
mobileSitePublish.onclick = () => sitePublish.click();
new MutationObserver(() => { mobileSitePublish.disabled = sitePublish.disabled; })
  .observe(sitePublish, { attributes: true, attributeFilter: ['disabled'] });

by('mobile-site-photo').onclick = () => {
  if (!authorized || busy) return;
  const target = selected?.matches('img') ? selected : selected?.querySelector('img');
  if (target) { openPhotoDialog(target); return; }
  const content = showStudioDialog('Оберіть фотографію');
  for (const photo of canvas.querySelectorAll('img:not(.studio-person-preview)')) {
    const title = photo.closest('.person')?.querySelector('h3')?.textContent?.trim() || photo.alt || 'Фотографія';
    content.append(plainButton(title, () => {
      by('studio-dialog').close();
      selectItem(photo);
      openPhotoDialog(photo);
    }));
  }
  if (!content.children.length) content.textContent = 'На сторінці ще немає фото. Додайте його через панель редагування.';
};
