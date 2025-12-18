import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { clearToken } from "@/lib/api";

export default function AppShell({ user, children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const nav = [
    { to: "/recargar", label: "Recargar" },
    { to: "/historial", label: "Historial" },
  ];

  return (
    <div
      data-testid="app-shell"
      className="dark min-h-screen bg-[#070A12] bg-[radial-gradient(1200px_circle_at_10%_10%,rgba(99,102,241,0.10),transparent_45%),radial-gradient(900px_circle_at_90%_20%,rgba(20,184,166,0.10),transparent_50%),linear-gradient(180deg,#070A12,#0B1020_50%,#070A12)] text-white"
    >
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/30 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link data-testid="brand-link" to="/" className="group flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-400/80 via-cyan-300/70 to-teal-300/60 ring-1 ring-white/15" />
              <div>
                <div data-testid="brand-title" className="text-sm font-semibold tracking-wide text-white">
                  MegaBus Recargas
                </div>
                <div data-testid="brand-subtitle" className="text-xs text-white/60">
                  Prototipo alpha • PSE simulado
                </div>
              </div>
            </Link>
            <Badge data-testid="alpha-badge" variant="secondary" className="border border-white/10 bg-white/5 text-white/80">
              Alpha
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <div className="hidden items-center gap-2 md:flex">
                  <div data-testid="user-name" className="text-sm text-white/80">
                    {user.full_name}
                  </div>
                  <Separator orientation="vertical" className="h-5 bg-white/10" />
                  <div data-testid="user-email" className="text-sm text-white/50">
                    {user.email}
                  </div>
                </div>
                <Button
                  data-testid="logout-button"
                  variant="secondary"
                  className="rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10"
                  onClick={() => {
                    clearToken();
                    navigate("/");
                  }}
                >
                  Salir
                </Button>
              </>
            ) : (
              <Button
                data-testid="header-login-button"
                className="rounded-full bg-white text-black hover:bg-white/90"
                onClick={() => navigate("/auth")}
              >
                Entrar
              </Button>
            )}
          </div>
        </div>
      </header>

      {user && (
        <nav className="mx-auto max-w-6xl px-4 pt-5">
          <div className="flex flex-wrap items-center gap-2">
            {nav.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  data-testid={`nav-link-${item.label.toLowerCase()}`}
                  to={item.to}
                  className={`rounded-full px-4 py-2 text-sm ring-1 ring-inset transition-colors ${
                    active
                      ? "bg-white/10 text-white ring-white/15"
                      : "bg-transparent text-white/70 ring-white/10 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">{children}</main>

      <footer className="border-t border-white/10 bg-black/20">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-white/50 md:flex-row md:items-center md:justify-between">
          <div data-testid="footer-disclaimer">
            Este sitio es un prototipo alpha. No escribe saldo real en tarjetas sin integración oficial del operador.
          </div>
          <a
            data-testid="footer-privacy-link"
            className="text-white/60 hover:text-white"
            href="#privacy"
          >
            Privacidad
          </a>
        </div>
      </footer>
    </div>
  );
}
