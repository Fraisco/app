import { useCallback, useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AppShell from "@/components/AppShell";
import ProtectedRoute from "@/components/ProtectedRoute";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import Recargar from "@/pages/Recargar";
import Historial from "@/pages/Historial";
import { api, safeRequest, getToken } from "@/lib/api";

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  const loadMe = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setBooting(false);
      return;
    }

    const res = await safeRequest(api.get("/auth/me"));
    if (!res.ok) {
      setUser(null);
      setBooting(false);
      return;
    }

    setUser(res.data);
    setBooting(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadMe();
    }, 0);
    return () => clearTimeout(t);
  }, [loadMe]);

  if (booting) {
    return (
      <div
        data-testid="booting-screen"
        className="min-h-screen bg-[#070A12] text-white flex items-center justify-center"
      >
        <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4">
          <div data-testid="booting-title" className="text-sm text-white/70">
            Cargando prototipo…
          </div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppShell user={user}>
        <Routes>
          <Route path="/" element={<Landing user={user} />} />
          <Route path="/auth" element={user ? <Navigate to="/recargar" replace /> : <Auth onAuthed={loadMe} />} />

          <Route
            path="/recargar"
            element={
              <ProtectedRoute user={user}>
                <Recargar />
              </ProtectedRoute>
            }
          />

          <Route
            path="/historial"
            element={
              <ProtectedRoute user={user}>
                <Historial />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
