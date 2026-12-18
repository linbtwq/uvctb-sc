import { startRichBody, revealRichBody } from './news-editor.js';
import { configured, editorAuth, allowed, fetchNews, fetchArticle, saveNews, removeNews } from '../firebase/firebase-news.js';

const form = document.querySelector('#editor');
const fields = form.elements;
const editorStatus = document.querySelector('#editor-status');
const libraryStatus = document.querySelector('#library-status');
const recordList = document.querySelector('#records');
const photoList = document.querySelector('#photo-list');
const preview = document.querySelector('#preview-dialog');
let records = [];
let photos = [];
let editingId = '';
let busy = false;
let dirty = false;
let revision = 0;
let editorReady = false;

function today() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}

function readForm() {
  return {
    id: editingId,
    type: fields.type.value,
    sector: fields.sector.value.trim(),
    cardSize: fields.cardSize.value,
    pinned: fields.pinned.checked,
    externalUrl: fields.externalUrl.value.trim(),
    date: fields.date.value,
    title: fields.title.value.trim(),
    summary: fields.summary.value.trim(),
    body: fields.body.value.trim(),
    photos: [...photos]
  };
}

function renderPhotos() {
  photoList.replaceChildren();
  photos.forEach((photo, index) => {
    const tile = newsElement('li', '');
    tile.append(newsImage(photo, 'Фото ' + (index + 1)));
    tile.append(newsElement('span', '', index === 0 ? 'Обкладинка' : 'Фото ' + (index + 1)));
    if (index > 0) {
      tile.append(actionButton('На обкладинку', () => {
        photos.unshift(...photos.splice(index, 1));
        dirty = true;
        renderPhotos();
      }));
    }
    tile.append(actionButton('Видалити', () => {
      photos.splice(index, 1);
      dirty = true;
      renderPhotos();
    }));
    photoList.append(tile);
  });
}

function loadForm(record) {
  form.reset();
  editingId = record?.id || '';
  revision = record?.revision || 0;
  form.querySelector('[type=submit]').textContent = editingId ? 'Зберегти зміни' : 'Опублікувати';
  fields.type.value = record?.type || 'news';
  fields.sector.value = record?.sector || '';
  fields.date.value = record?.date || today();
  fields.title.value = record?.title || '';
  fields.summary.value = record?.summary || '';
  fields.body.value = record?.body || '';
  fields.cardSize.value = record?.cardSize || 'standard';
  fields.pinned.checked = record?.pinned || false;
  fields.externalUrl.value = record?.externalUrl || '';
  revealRichBody();
  photos = [...(record?.photos || [])];
  editorStatus.textContent = '';
  document.querySelector('#editor-title').textContent = record ? 'Редагування публікації' : 'Нова публікація';
  dirty = false;
  renderPhotos();
}

function actionButton(label, onClick) {
  const button = newsElement('button', 'filter', label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function mayLeaveEditor() {
  return !busy && (!dirty || confirm('У редакторі є незбережені зміни. Перейти далі?'));
}

function renderRecords() {
  recordList.replaceChildren();
  if (!records.length) recordList.append(newsElement('li', '', 'Опублікованих матеріалів ще немає.'));
  sortNews(records).forEach(record => {
    const item = newsElement('li', 'record-row');
    item.append(newsElement('strong', '', record.title), newsElement('div', 'meta', newsMeta(record)));
    const actions = newsElement('div', 'admin-actions');
    actions.append(actionButton('Редагувати', async () => {
      if (!mayLeaveEditor()) return;
      busy = true;
      try {
        const full = await fetchArticle(record.id);
        if (!full) throw new Error('Публікацію видалено.');
        if (!editorReady) return;
        loadForm(full);
        fields.title.focus();
      } catch (error) {
        libraryStatus.textContent = messageFor(error);
      } finally {
        busy = false;
      }
    }));
    actions.append(actionButton('Видалити', async () => {
      if (busy || !confirm('Видалити із сайту «' + record.title + '»?')) return;
      busy = true;
      try {
        await removeNews(record);
        records = records.filter(candidate => candidate.id !== record.id);
        if (editingId === record.id) loadForm();
        renderRecords();
        libraryStatus.textContent = 'Публікацію видалено із сайту.';
      } catch (error) {
        libraryStatus.textContent = messageFor(error);
      } finally {
        busy = false;
      }
    }));
    item.append(actions);
    recordList.append(item);
  });
}

function messageFor(error) {
  if (error.code === 'permission-denied') return 'Firebase відхилив дію. Перевірте доступ редактора.';
  if (error.code) return 'Не вдалося виконати дію. Перевірте підключення та налаштування Firebase.';
  return error.message || 'Спробуйте ще раз.';
}

async function refreshRecords() {
  const updated = await fetchNews(100);
  if (!editorReady) return;
  records = updated;
  renderRecords();
}

function fitPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const source = new Image();
    source.onload = () => {
      try {
        const scale = Math.min(1, 1440 / Math.max(source.naturalWidth, source.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        let result = canvas.toDataURL('image/jpeg', 0.82);
        if (result.length > 650000) result = canvas.toDataURL('image/jpeg', 0.64);
        if (result.length > 680000) throw new Error('Large result');
        resolve(result);
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    source.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unsupported photo'));
    };
    source.src = url;
  });
}

form.addEventListener('input', event => {
  if (event.target !== fields.upload) dirty = true;
});

fields.upload.addEventListener('change', async () => {
  if (busy) return;
  const selected = Array.from(fields.upload.files);
  fields.upload.value = '';
  if (!selected.length) return;
  if (selected.length + photos.length > 8) {
    editorStatus.textContent = 'Можна додати не більше 8 фотографій.';
    return;
  }
  busy = true;
  fields.upload.disabled = true;
  editorStatus.textContent = 'Підготовка фотографій…';
  const failed = [];
  for (const file of selected) {
    try {
      if (file.size > 30 * 1024 * 1024) throw new Error('Large photo');
      photos.push(await fitPhoto(file));
      dirty = true;
    } catch {
      failed.push(file.name);
    }
  }
  renderPhotos();
  editorStatus.textContent = failed.length
    ? 'Не вдалося відкрити: ' + failed.join(', ') + '. Спробуйте JPEG або PNG до 30 МБ.'
    : 'Фотографії готові.';
  fields.upload.disabled = false;
  busy = false;
});

function checkedForm() {
  if (busy || !form.reportValidity()) return;
  const record = readForm();
  if (record.externalUrl && !/^https?:\/\//i.test(record.externalUrl)) {
    editorStatus.textContent = 'Вкажіть зовнішнє посилання з https:// або http://.';
    return;
  }
  if (!validNewsRecord({ ...record, id: 'preview' })) {
    editorStatus.textContent = 'Заповніть заголовок, опис, текст і дату.';
    return;
  }
  return record;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const record = checkedForm();
  if (!record) return;
  if (!editorReady) return;
  record.id = editingId || crypto.randomUUID();
  record.revision = revision;
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  busy = true;
  editorStatus.textContent = 'Публікуємо…';
  try {
    const saved = await saveNews(record);
    if (!editorReady) return;
    records = [...records.filter(item => item.id !== saved.id), saved];
    renderRecords();
    loadForm(saved);
    editorStatus.textContent = 'Опубліковано на сайті.';
  } catch (error) {
    editorStatus.textContent = messageFor(error);
  } finally {
    busy = false;
    submit.disabled = false;
  }
});

document.querySelector('#preview-news').addEventListener('click', () => {
  const record = checkedForm();
  if (!record) return;
  const card = newsCard({ ...record, id: 'preview' });
  const cardPreview = newsElement('div', 'card preview-card');
  cardPreview.append(...card.children);
  const content = document.querySelector('#preview-content');
  content.replaceChildren(
    newsElement('h2', 'preview-label', 'Картка в стрічці'),
    cardPreview,
    newsElement('h2', 'preview-label', 'Повна публікація'),
    newsArticle(record)
  );
  preview.showModal();
});

document.querySelector('#new-record').addEventListener('click', () => {
  if (!mayLeaveEditor()) return;
  loadForm();
  fields.title.focus();
});

document.querySelector('#refresh-news').addEventListener('click', async () => {
  try {
    await refreshRecords();
    libraryStatus.textContent = 'Список оновлено.';
  } catch (error) {
    libraryStatus.textContent = messageFor(error);
  }
});

window.addEventListener('beforeunload', event => {
  if (!dirty && !busy) return;
  event.preventDefault();
  event.returnValue = '';
});

startRichBody();
loadForm();
startAuth();


async function startAuth() {
  const status = document.querySelector('#auth-status');
  const options = document.querySelector('#login-options');
  const workspace = document.querySelector('#admin-workspace');
  const logout = document.querySelector('#sign-out');
  const google = document.querySelector('#google-login');
  const phoneForm = document.querySelector('#phone-form');
  const codeForm = document.querySelector('#code-form');
  if (!configured()) {
    status.textContent = 'Firebase ще не підключено. Заповніть firebase-config.js та налаштуйте доступи.';
    return;
  }
  phoneForm.hidden = window.COUNCIL_PHONE_ENABLED !== true;
  let api;
  try {
    api = await editorAuth();
  } catch {
    status.textContent = 'Не вдалося завантажити Firebase. Перевірте підключення.';
    return;
  }
  let verifier;
  let confirmation;
  let authCheck = 0;
  function clearCaptcha() {
    verifier?.clear();
    verifier = undefined;
  }

  api.onAuthStateChanged(api.auth, async user => {
    const check = ++authCheck;
    workspace.hidden = true;
    document.querySelector('#news-mobile-actions').hidden = true;
    document.querySelector('#cms-link').hidden = true;
    editorReady = false;
    options.hidden = Boolean(user);
    logout.hidden = !user;
    if (!user) {
      confirmation = undefined;
      codeForm.hidden = true;
      phoneForm.reset();
      codeForm.reset();
      loadForm();
      records = [];
      renderRecords();
      status.textContent = phoneForm.hidden ? 'Увійдіть через дозволений Google-акаунт.' : 'Виберіть Google або код із SMS.';
      return;
    }
    status.textContent = 'Перевіряємо доступ редактора…';
    try {
      const hasAccess = await allowed(user);
      if (check !== authCheck) return;
      if (!hasAccess) {
        status.textContent = 'Для цього облікового запису доступ редактора не надано.';
        return;
      }
      editorReady = true;
      workspace.hidden = false;
      document.querySelector('#news-mobile-actions').hidden = false;
      if (location.hash === '#editor') form.scrollIntoView({ block: 'start' });
      document.querySelector('#cms-link').hidden = false;
      status.textContent = 'Вхід виконано: ' + (user.email || user.phoneNumber);
      await refreshRecords();
    } catch (error) {
      if (check === authCheck) status.textContent = messageFor(error);
    }
  });

  logout.addEventListener('click', async () => {
    if (!mayLeaveEditor()) return;
    try {
      clearCaptcha();
      await api.signOut(api.auth);
    } catch (error) {
      status.textContent = messageFor(error);
    }
  });

  google.addEventListener('click', async () => {
    google.disabled = true;
    try {
      await api.signInWithPopup(api.auth, new api.GoogleAuthProvider());
    } catch (error) {
      status.textContent = error.code === 'auth/popup-blocked'
        ? 'Браузер заблокував вікно входу. Дозвольте спливні вікна або скористайтеся SMS.'
        : messageFor(error);
    } finally {
      google.disabled = false;
    }
  });

  phoneForm.addEventListener('submit', async event => {
    event.preventDefault();
    const number = phoneForm.elements.phone.value.trim().replace(/[\s()-]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(number)) {
      status.textContent = 'Введіть номер у міжнародному форматі, наприклад +380XXXXXXXXX.';
      return;
    }
    const submit = phoneForm.querySelector('button');
    submit.disabled = true;
    codeForm.hidden = true;
    confirmation = undefined;
    try {
      clearCaptcha();
      verifier = new api.RecaptchaVerifier(api.auth, 'captcha', { size: 'invisible' });
      confirmation = await api.signInWithPhoneNumber(api.auth, number, verifier);
      codeForm.hidden = false;
      codeForm.elements.code.focus();
      status.textContent = 'SMS надіслано. Введіть код.';
    } catch (error) {
      status.textContent = error.code === 'auth/too-many-requests'
        ? 'Забагато спроб. Спробуйте пізніше.'
        : 'SMS не надіслано. Перевірте номер та налаштування телефонного входу Firebase.';
    } finally {
      clearCaptcha();
      submit.disabled = false;
    }
  });

  codeForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!confirmation) return;
    const submit = codeForm.querySelector('button');
    submit.disabled = true;
    try {
      await confirmation.confirm(codeForm.elements.code.value.trim());
    } catch (error) {
      status.textContent = error.code === 'auth/invalid-verification-code'
        ? 'Неправильний код. Перевірте SMS.'
        : 'Не вдалося підтвердити код. За потреби запросіть новий SMS.';
    } finally {
      submit.disabled = false;
    }
  });
}

const mobilePublish = document.querySelector('#mobile-news-publish');
const newsSubmit = form.querySelector('[type=submit]');
document.querySelector('#mobile-new-record').onclick = () => document.querySelector('#new-record').click();
document.querySelector('#mobile-news-photo').onclick = () => {
  if (!editorReady || busy) return;
  form.scrollIntoView({ block: 'start' });
  fields.upload.click();
};
mobilePublish.onclick = () => { if (editorReady && !busy) form.requestSubmit(newsSubmit); };
new MutationObserver(() => { mobilePublish.disabled = newsSubmit.disabled; })
  .observe(newsSubmit, { attributes: true, attributeFilter: ['disabled'] });
