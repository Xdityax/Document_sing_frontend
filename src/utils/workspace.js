const STORAGE_KEY = "document-signature-app-workspace";

function readWorkspace() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawValue = window.localStorage.getItem(STORAGE_KEY);
    return rawValue ? JSON.parse(rawValue) : null;
  } catch {
    return null;
  }
}

function writeWorkspace(workspace) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
}

export function bootstrapWorkspace(seedWorkspace) {
  const existingWorkspace = readWorkspace();

  if (existingWorkspace) {
    return existingWorkspace;
  }

  writeWorkspace(seedWorkspace);
  return seedWorkspace;
}

export function loadWorkspace() {
  return (
    readWorkspace() || {
      documents: [],
      signingLinks: [],
      auditLogs: [],
      signatures: [],
      recipients: []
    }
  );
}

export function saveWorkspace(workspace) {
  writeWorkspace(workspace);
}