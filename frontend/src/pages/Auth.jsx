import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { api, setToken, safeRequest } from "@/lib/api";

export default function Auth({ onAuthed }) {
  const navigate = useNavigate();

  const [tab, setTab] = useState("login");
  const [error, setError] = useState(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [acceptPrivacy, setAcceptPrivacy] = useState(true);

  const canLogin = useMemo(() => loginEmail && loginPassword, [loginEmail, loginPassword]);
  const canRegister = useMemo(
    () => regName && regEmail && regPassword && acceptPrivacy,
    [regName, regEmail, regPassword, acceptPrivacy],
  );

  async function doLogin(e) {
    e.preventDefault();
    setError(null);

    const res = await safeRequest(api.post("/auth/login", { email: loginEmail, password: loginPassword }));
    if (!res.ok) {
      setError(res.error);
      return;
    }

    setToken(res.data.access_token);
    await onAuthed();
    navigate("/recargar");
  }

  async function doRegister(e) {
    e.preventDefault();
    setError(null);

    const res = await safeRequest(
      api.post("/auth/register", {
        email: regEmail,
        password: regPassword,
        full_name: regName,
        accept_privacy: acceptPrivacy,
      }),
    );

    if (!res.ok) {
      setError(res.error);
      return;
    }

    // Auto-login after register
    const loginRes = await safeRequest(api.post("/auth/login", { email: regEmail, password: regPassword }));
    if (!loginRes.ok) {
      setError(loginRes.error);
      setTab("login");
      return;
    }

    setToken(loginRes.data.access_token);
    await onAuthed();
    navigate("/recargar");
  }

  return (
    <div data-testid="auth-page" className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <Card data-testid="auth-info-card" className="border-white/10 bg-white/5 p-6 text-white">
          <div data-testid="auth-title" className="text-2xl font-semibold">
            Entra al prototipo
          </div>
          <p data-testid="auth-subtitle" className="mt-2 text-sm text-white/70">
            Crea tu cuenta para vincular una tarjeta MegaBus y gestionar tus recargas.
          </p>
          <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
            <div data-testid="auth-privacy-note-title" className="font-semibold text-white">
              Privacidad
            </div>
            <div data-testid="auth-privacy-note-text" className="mt-1">
              Guardamos tu email y un hash de tu contraseña. No almacenamos información bancaria.
            </div>
          </div>
        </Card>
      </div>

      <div className="lg:col-span-7">
        <Card data-testid="auth-form-card" className="border-white/10 bg-white/5 p-6 text-white">
          {error && (
            <Alert data-testid="auth-error-alert" className="mb-4 border-rose-500/30 bg-rose-500/10 text-white">
              <AlertTitle data-testid="auth-error-title">No se pudo continuar</AlertTitle>
              <AlertDescription data-testid="auth-error-description" className="text-white/80">
                {error}
              </AlertDescription>
            </Alert>
          )}

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList data-testid="auth-tabs" className="grid w-full grid-cols-2 bg-white/5">
              <TabsTrigger data-testid="auth-tab-login" value="login">
                Iniciar sesión
              </TabsTrigger>
              <TabsTrigger data-testid="auth-tab-register" value="register">
                Crear cuenta
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-5">
              <form data-testid="login-form" className="space-y-4" onSubmit={doLogin}>
                <div className="space-y-2">
                  <Label data-testid="login-email-label" htmlFor="loginEmail" className="text-white/80">
                    Email
                  </Label>
                  <Input
                    data-testid="login-email-input"
                    id="loginEmail"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="tu@email.com"
                    className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                  />
                </div>
                <div className="space-y-2">
                  <Label data-testid="login-password-label" htmlFor="loginPassword" className="text-white/80">
                    Contraseña
                  </Label>
                  <Input
                    data-testid="login-password-input"
                    id="loginPassword"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                  />
                </div>
                <Button
                  data-testid="login-submit-button"
                  type="submit"
                  disabled={!canLogin}
                  className="w-full rounded-full bg-white text-black hover:bg-white/90 disabled:opacity-50"
                >
                  Entrar
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register" className="mt-5">
              <form data-testid="register-form" className="space-y-4" onSubmit={doRegister}>
                <div className="space-y-2">
                  <Label data-testid="register-name-label" htmlFor="regName" className="text-white/80">
                    Nombre
                  </Label>
                  <Input
                    data-testid="register-name-input"
                    id="regName"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Tu nombre"
                    className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                  />
                </div>
                <div className="space-y-2">
                  <Label data-testid="register-email-label" htmlFor="regEmail" className="text-white/80">
                    Email
                  </Label>
                  <Input
                    data-testid="register-email-input"
                    id="regEmail"
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="tu@email.com"
                    className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                  />
                </div>
                <div className="space-y-2">
                  <Label data-testid="register-password-label" htmlFor="regPassword" className="text-white/80">
                    Contraseña
                  </Label>
                  <Input
                    data-testid="register-password-input"
                    id="regPassword"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                  />
                  <div data-testid="register-password-hint" className="text-xs text-white/50">
                    Recomendación: usa una contraseña única para este prototipo.
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
                  <Checkbox
                    data-testid="register-privacy-checkbox"
                    checked={acceptPrivacy}
                    onCheckedChange={(v) => setAcceptPrivacy(Boolean(v))}
                    className="mt-1 border-white/20"
                  />
                  <div className="space-y-1">
                    <div data-testid="register-privacy-title" className="text-sm font-semibold">
                      Acepto el aviso de privacidad
                    </div>
                    <div data-testid="register-privacy-text" className="text-xs text-white/60">
                      Solo guardaremos tu email, nombre y número de tarjeta. No almacenamos datos bancarios.
                    </div>
                  </div>
                </div>

                <Button
                  data-testid="register-submit-button"
                  type="submit"
                  disabled={!canRegister}
                  className="w-full rounded-full bg-white text-black hover:bg-white/90 disabled:opacity-50"
                >
                  Crear cuenta
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
