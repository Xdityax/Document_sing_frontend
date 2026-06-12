const STORAGE_KEY = "document-signature-app-documents";
const FILE_DB_NAME = "document-signature-app-files";
const FILE_STORE_NAME = "pdf-files";

function createId(prefix = "item") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function createAuditEntry(action, note, actor = "System") {
  return {
    id: createId("audit"),
    action,
    note,
    actor,
    timestamp: nowIso()
  };
}

export function loadDocuments() {
  if (typeof window === "undefined") {
    return [];
  }

  const rawValue = window.localStorage.getItem(STORAGE_KEY);

  if (!rawValue) {
    return [];
  }

  try {
    const parsedValue = JSON.parse(rawValue);

    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch {
    return [];
  }
}

export function saveDocuments(documents) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
}

export function createDocumentRecord({
  title,
  ownerEmail,
  recipientEmail,
  fileName,
  fileType,
  fileSize,
  signingOrder
}) {
  const createdAt = nowIso();

  return {
    id: createId("doc"),
    title,
    ownerEmail,
    recipientEmail,
    fileName,
    fileType,
    fileSize,
    signingOrder,
    status: "pending",
    shareToken: "",
    signature: null,
    signedAt: null,
    createdAt,
    updatedAt: createdAt,
    auditTrail: [
      createAuditEntry(
        "Document created",
        `${fileName} was uploaded to the workspace.`,
        ownerEmail || "Owner"
      )
    ]
  };
}

export function createSigningLink() {
  return createId("sign");
}

export function appendAuditEntry(document, action, note, actor = "System") {
  return {
    ...document,
    updatedAt: nowIso(),
    auditTrail: [
      createAuditEntry(action, note, actor),
      ...(document.auditTrail || [])
    ]
  };
}

export function updateDocumentById(documents, documentId, updater) {
  return documents.map((document) =>
    document.id === documentId ? updater(document) : document
  );
}

export function findDocumentByToken(documents, token) {
  return documents.find((document) => document.shareToken === token);
}

export function formatDateTime(value) {
  if (!value) {
    return "Pending";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 KB";
  }

  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let index = 0;

  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }

  return `${size.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function createFileSummary(file) {
  if (!file) {
    return {
      name: "Signed document",
      type: "application/pdf",
      size: "0 KB"
    };
  }

  return {
    name: file.name,
    type: file.type || "application/octet-stream",
    size: formatBytes(file.size)
  };
}

function openFileDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = indexedDB.open(FILE_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(FILE_STORE_NAME)) {
        database.createObjectStore(FILE_STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDocumentFile(documentId, file) {
  const database = await openFileDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(FILE_STORE_NAME, "readwrite");
    const store = transaction.objectStore(FILE_STORE_NAME);
    const request = store.put(file, documentId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

export async function loadDocumentFile(documentId) {
  const database = await openFileDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(FILE_STORE_NAME, "readonly");
    const store = transaction.objectStore(FILE_STORE_NAME);
    const request = store.get(documentId);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
  });
}
