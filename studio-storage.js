const databaseName = 'studrada-studio-v1';
const storageKey = id => location.pathname + ':' + id;
let connection;

function openStore() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('drafts');
      request.result.createObjectStore('versions');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

async function operation(storeName, mode, apply) {
  const database = await openStore();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const request = apply(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const drafts = {
  get: id => operation('drafts', 'readonly', store => store.get(storageKey(id))),
  put: (id, value) => operation('drafts', 'readwrite', store => store.put(value, storageKey(id))),
  remove: id => operation('drafts', 'readwrite', store => store.delete(storageKey(id)))
};

export const versions = {
  async get(id) {
    return await operation('versions', 'readonly', store => store.get(storageKey(id))) || [];
  },
  async add(id, page, kind = 'published') {
    const previous = await this.get(id);
    const entry = { at: new Date().toISOString(), kind, page };
    await operation('versions', 'readwrite', store => store.put([entry, ...previous].slice(0, 12), storageKey(id)));
  }
};
