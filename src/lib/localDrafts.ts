export type LocalDraftScope = {
  unit: string;
  operatorId: string;
  context: "pedido" | "mesa" | "agenda";
  target: string;
};

export type LocalDraft<T> = {
  id: string;
  originVersion: string;
  value: T;
};

const store = "drafts";
const database = "alvorada-operational-drafts";
type Key = [string, string, string, string];
const key = (scope: LocalDraftScope): Key => [scope.unit, scope.operatorId, scope.context, scope.target];

let connection: Promise<IDBDatabase> | undefined;
let factory: IDBFactory | undefined;
function openDatabase() {
  const source = globalThis.indexedDB;
  if (!source) return Promise.reject(new Error("IndexedDB indisponível"));
  if (source !== factory) connection = undefined;
  factory = source;
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = source.open(database, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(store); };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB bloqueado"));
  }).catch((failure: unknown) => {
    connection = undefined;
    throw failure;
  });
  return connection;
}

async function transaction<T>(
  mode: IDBTransactionMode,
  action: (rows: IDBObjectStore, result: (value: T) => void) => void,
) {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const work = mode === "readwrite"
      ? db.transaction(store, mode, { durability: "strict" })
      : db.transaction(store, mode);
    let result: T;
    work.oncomplete = () => resolve(result);
    work.onabort = () => reject(work.error ?? new Error("Rascunho não gravado"));
    action(work.objectStore(store), (value) => { result = value; });
  });
}

export function readLocalDraft<T>(scope: LocalDraftScope) {
  return transaction<LocalDraft<T> | undefined>("readonly", (rows, result) => {
    const request = rows.get(key(scope));
    request.onsuccess = () => result(request.result as LocalDraft<T> | undefined);
  });
}

export function writeLocalDraft<T>(scope: LocalDraftScope, draft: LocalDraft<T>) {
  return transaction<void>("readwrite", (rows) => { rows.put(draft, key(scope)); });
}

/** Acknowledging an older write must preserve any edit made after that write. */
export function removeLocalDraft(scope: LocalDraftScope, id: string) {
  return transaction<boolean>("readwrite", (rows, result) => {
    const request = rows.get(key(scope));
    request.onsuccess = () => {
      const matches = (request.result as LocalDraft<unknown> | undefined)?.id === id;
      if (matches) rows.delete(key(scope));
      result(matches);
    };
  });
}
