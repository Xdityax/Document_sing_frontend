import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Signer from "./pages/Signer";
import { supabase } from "./services/supabase";

function useSessionState() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isActive = true;

    const loadSession = async () => {
      const { data } = await supabase.auth.getSession();

      if (!isActive) {
        return;
      }

      setSession(data.session ?? null);
      setLoading(false);
    };

    loadSession();

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setLoading(false);
    });

    return () => {
      isActive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { loading, session };
}

function RouteShell({ title }) {
  return (
    <main className="auth-page">
      <section className="panel auth-card">
        <span className="eyebrow">Document Signature App</span>
        <h2>{title}</h2>
        <p>Checking your session...</p>
      </section>
    </main>
  );
}

function ProtectedRoute() {
  const { loading, session } = useSessionState();

  if (loading) {
    return <RouteShell title="Loading secure workspace" />;
  }

  return session ? <Outlet /> : <Navigate to="/" replace />;
}

function PublicRoute() {
  const { loading, session } = useSessionState();

  if (loading) {
    return <RouteShell title="Preparing sign in" />;
  }

  return session ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>

        <Route path="/sign/:token" element={<Signer />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;