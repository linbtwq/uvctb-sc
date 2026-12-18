const config = window.COUNCIL_FIREBASE_CONFIG;
const sdk = 'https://www.gstatic.com/firebasejs/13.5.1/';
let connection;

export function configured() {
  return ['apiKey', 'authDomain', 'projectId', 'appId'].every(key => Boolean(config?.[key]));
}

function database() {
  connection ??= Promise.all([
    import(sdk + 'firebase-app.js'),
    import(sdk + 'firebase-firestore.js')
  ]).then(([app, firestore]) => {
    const instance = app.initializeApp(config);
    return { instance, firestore, db: firestore.getFirestore(instance) };
  });
  return connection;
}

export async function editorAuth() {
  const { instance } = await database();
  const authApi = await import(sdk + 'firebase-auth.js');
  return { auth: authApi.getAuth(instance), ...authApi };
}

export async function allowed(user) {
  const { db, firestore: f } = await database();
  const claims = (await user.getIdTokenResult()).claims;
  const provider = claims.firebase?.sign_in_provider;
  const identity = provider === 'google.com' && claims.email_verified ? ['editorEmails', claims.email]
    : provider === 'phone' ? ['editorPhones', claims.phone_number] : null;
  if (!identity?.[1]) return false;
  return (await f.getDocFromServer(f.doc(db, ...identity))).data()?.enabled === true;
}

const recordFrom = snapshot => ({ ...snapshot.data(), id: snapshot.id });
const emptyPhotos = record => ({ ...record, photos: record.cover ? [record.cover] : [] });

export async function fetchNews(limit = 60) {
  const { db, firestore: f } = await database();
  const query = f.query(f.collection(db, 'councilNews'), f.orderBy('date', 'desc'), f.limit(limit));
  const snapshot = await f.getDocs(query);
  return snapshot.docs.map(recordFrom).map(emptyPhotos);
}

export async function fetchArticle(id) {
  if (!/^[a-z0-9-]{1,64}$/.test(id)) return null;
  const { db, firestore: f } = await database();
  const reference = f.doc(db, 'councilNews', id);
  const snapshot = await f.getDoc(reference);
  if (!snapshot.exists()) return null;
  const record = emptyPhotos(recordFrom(snapshot));
  if (record.photoCount > 1) {
    const pictures = await f.getDocs(f.query(f.collection(reference, 'photos'), f.orderBy('index')));
    record.photos.push(...pictures.docs.map(photo => photo.data().source));
  }
  return record;
}

export async function saveNews(record) {
  const { db, firestore: f } = await database();
  const reference = f.doc(db, 'councilNews', record.id);
  const { id, photos, revision = 0, ...text } = record;
  const payload = { ...text, revision: revision + 1, cover: photos[0] || '', photoCount: photos.length };
  await f.runTransaction(db, async transaction => {
    const old = (await transaction.get(reference)).data();
    if ((old?.revision || 0) !== revision) throw new Error('Публікацію вже змінили. Відкрийте актуальну версію.');
    transaction.set(reference, payload);
    photos.slice(1).forEach((source, offset) => {
      const index = offset + 1;
      transaction.set(f.doc(reference, 'photos', String(index)), { index, source });
    });
    for (let index = Math.max(1, photos.length); index < (old?.photoCount || 0); index++) {
      transaction.delete(f.doc(reference, 'photos', String(index)));
    }
  });
  return { ...record, revision: payload.revision };
}

export async function removeNews(record) {
  const { db, firestore: f } = await database();
  const reference = f.doc(db, 'councilNews', record.id);
  await f.runTransaction(db, async transaction => {
    const current = (await transaction.get(reference)).data();
    if (!current) return;
    if (current.revision !== record.revision) throw new Error('Публікацію вже змінили. Оновіть список.');
    transaction.delete(reference);
    for (let index = 1; index < current.photoCount; index++) {
      transaction.delete(f.doc(reference, 'photos', String(index)));
    }
  });
}

export async function readSitePage(id) {
  if (!/^[a-z0-9-]{1,50}$/.test(id)) return null;
  const { db, firestore: f } = await database();
  const snapshot = await f.getDoc(f.doc(db, 'sitePages', id));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function listSitePages() {
  const { db, firestore: f } = await database();
  const snapshot = await f.getDocs(f.collection(db, 'sitePages'));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function publishSitePage(id, page, pendingPhotos) {
  const { db, firestore: f } = await database();
  const reference = f.doc(db, 'sitePages', id);
  await f.runTransaction(db, async transaction => {
    const previous = (await transaction.get(reference)).data();
    if ((previous?.revision || 0) !== page.revision) {
      throw new Error('Цю сторінку вже змінив інший редактор. Відкрийте актуальну версію.');
    }
    if (previous) transaction.set(f.doc(reference, 'revisions', crypto.randomUUID()), { page: previous, at: f.serverTimestamp(), mode: 'replace' });
    transaction.set(reference, { ...page, revision: page.revision + 1 });
    for (const [photoId, source] of pendingPhotos) {
      transaction.set(f.doc(db, 'sitePhotos', photoId), { source });
    }
  });
}

export async function deleteSitePage(id, revision) {
  const { db, firestore: f } = await database();
  const ref = f.doc(db, 'sitePages', id);
  await f.runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    if ((snapshot.data()?.revision || 0) !== revision) {
      throw new Error('Сторінку вже змінив інший редактор.');
    }
    if (snapshot.exists()) transaction.set(f.doc(ref, 'revisions', crypto.randomUUID()), { page: snapshot.data(), at: f.serverTimestamp(), mode: 'delete' });
    transaction.delete(ref);
  });
}

const photoCache = new Map();

export async function readSitePhoto(id) {
  if (!/^[a-z0-9-]{1,64}$/.test(id)) return '';
  if (!photoCache.has(id)) {
    photoCache.set(id, database().then(async ({ db, firestore: f }) => {
      const snapshot = await f.getDoc(f.doc(db, 'sitePhotos', id));
      const source = snapshot.data()?.source;
      return typeof source === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(source) ? source : '';
    }).catch(error => {
      photoCache.delete(id);
      throw error;
    }));
  }
  return photoCache.get(id);
}

export async function siteNewsCount() {
  const { db, firestore: f } = await database();
  const count = await f.getCountFromServer(f.collection(db, 'councilNews'));
  return count.data().count;
}

export async function listSiteRevisions(id) {
  const { db, firestore: f } = await database();
  const reference = f.collection(db, 'sitePages', id, 'revisions');
  const result = await f.getDocs(f.query(reference, f.orderBy('at', 'desc'), f.limit(20)));
  return result.docs.map(snapshot => {
    const version = snapshot.data();
    return { page: version.page, at: version.at?.toDate().toISOString(), kind: version.mode };
  });
}
