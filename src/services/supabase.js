import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL;

const supabaseKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY;

function isConfiguredValue(value) {
  return Boolean(value && !value.includes("YOUR_") && !value.includes("PLACEHOLDER"));
}

const SESSION_STORAGE_KEY = "document-signature-app-session";

function readStoredSession() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawValue = window.localStorage.getItem(SESSION_STORAGE_KEY);

    if (!rawValue) {
      return null;
    }

    const parsedValue = JSON.parse(rawValue);

    if (parsedValue?.session) {
      return parsedValue.session;
    }

    if (parsedValue?.user) {
      return { user: parsedValue.user };
    }

    return parsedValue;
  } catch {
    return null;
  }
}

function storeSession(session) {
  if (typeof window === "undefined") {
    return;
  }

  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }

  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

function createSessionUser(email) {
  return {
    id: email,
    email,
    created_at: new Date().toISOString()
  };
}

function createMockAuthClient() {
  const listeners = new Set();

  const notifyListeners = (event, session) => {
    listeners.forEach((listener) => listener(event, session));
  };

  return {
    auth: {
      async getSession() {
        const session = readStoredSession();

        return {
          data: { session },
          error: null
        };
      },
      async getUser() {
        const session = readStoredSession();

        return {
          data: { user: session?.user ?? null },
          error: null
        };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);

        return {
          data: {
            subscription: {
              unsubscribe() {
                listeners.delete(callback);
              }
            }
          }
        };
      },
      async signInWithPassword({ email, password }) {
        if (!email || !password) {
          return {
            data: { user: null, session: null },
            error: new Error("Email and password are required.")
          };
        }

        const session = { user: createSessionUser(email) };
        storeSession(session);
        notifyListeners("SIGNED_IN", session);

        return {
          data: { user: session.user, session },
          error: null
        };
      },
      async signUp({ email, password }) {
        if (!email || !password) {
          return {
            data: { user: null, session: null },
            error: new Error("Email and password are required.")
          };
        }

        const session = { user: createSessionUser(email) };
        storeSession(session);
        notifyListeners("SIGNED_IN", session);

        return {
          data: { user: session.user, session },
          error: null
        };
      },
      async signOut() {
        storeSession(null);
        notifyListeners("SIGNED_OUT", null);

        return { error: null };
      }
    }
  };
}

const hasSupabaseConfig = isConfiguredValue(supabaseUrl) && isConfiguredValue(supabaseKey);

export const isSupabaseConfigured = hasSupabaseConfig;

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : createMockAuthClient();