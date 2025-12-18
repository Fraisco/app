import { useCallback, useEffect, useMemo, useState } from "react";
import { Card as CardUI } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { api, safeRequest } from "@/lib/api";
import { formatCOP, formatDateTime } from "@/lib/format";

const BANKS = ["Bancolombia", "Davivienda", "Banco de Bogotá", "BBVA", "Nequi", "Banco Popular"];

function statusMeta(status) {
  const map = {
    INITIATED: { label: "Iniciada", tone: "bg-white/10 text-white" },
    PAYMENT_APPROVED: { label: "Pago aprobado", tone: "bg-emerald-500/15 text-emerald-200" },
    SENT_TO_OPERATOR: { label: "Enviada al operador", tone: "bg-indigo-500/15 text-indigo-200" },
    APPLIED: { label: "Aplicada", tone: "bg-teal-500/15 text-teal-200" },
    FAILED: { label: "Fallida", tone: "bg-rose-500/15 text-rose-200" },
  };
  return map[status] || { label: status, tone: "bg-white/10 text-white" };
}

export default function Recargar() {
  const [cards, setCards] = useState([]);
  const [selectedCardId, setSelectedCardId] = useState("");
  const [balances, setBalances] = useState({});

  const [amount, setAmount] = useState(10000);
  const [bank, setBank] = useState(BANKS[0]);

  const [activeTopup, setActiveTopup] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Add card modal
  const [newCardNumber, setNewCardNumber] = useState("");
  const [newCardAlias, setNewCardAlias] = useState("");
  const [cardModalOpen, setCardModalOpen] = useState(false);

  const selectedCard = useMemo(() => cards.find((c) => c.id === selectedCardId), [cards, selectedCardId]);
  const selectedBalance = balances[selectedCardId] ?? 0;

  const refreshCards = useCallback(async () => {
    const res = await safeRequest(api.get("/cards"));
    if (!res.ok) {
      setError(res.error);
      return;
    }

    setCards(res.data);
    if (res.data.length) {
      setSelectedCardId((prev) => prev || res.data[0].id);
    }
  }, []);

  const refreshBalance = useCallback(async (cardId) => {
    const res = await safeRequest(api.get(`/balance/${cardId}`));
    if (!res.ok) return;
    setBalances((prev) => ({ ...prev, [cardId]: res.data.balance_cop }));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      refreshCards();
    }, 0);
    return () => clearTimeout(t);
  }, [refreshCards]);

  useEffect(() => {
    if (!selectedCardId) return;
    const t = setTimeout(() => {
      refreshBalance(selectedCardId);
    }, 0);
    return () => clearTimeout(t);
  }, [selectedCardId, refreshBalance]);

  async function createCard() {
    setError(null);
    setLoading(true);
    const res = await safeRequest(
      api.post("/cards", {
        card_number: newCardNumber,
        alias: newCardAlias || null,
      }),
    );
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setCardModalOpen(false);
    setNewCardAlias("");
    setNewCardNumber("");
    await refreshCards();
  }

  async function initiateTopup() {
    if (!selectedCardId) {
      setError("Primero vincula una tarjeta.");
      return;
    }

    setError(null);
    setLoading(true);
    const res = await safeRequest(
      api.post("/topups/initiate", {
        card_id: selectedCardId,
        amount_cop: Number(amount),
        bank,
      }),
    );
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setActiveTopup({
      topup: res.data.topup,
      pse: res.data.pse,
    });
  }

  async function mockApprove(approve) {
    setError(null);
    setLoading(true);
    const res = await safeRequest(
      api.post("/pse/mock/approve", {
        pse_transaction_id: activeTopup?.pse?.id,
        approve,
      }),
    );
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setActiveTopup({ topup: res.data, pse: res.data.pse });
  }

  async function sendToOperator() {
    setError(null);
    setLoading(true);
    const res = await safeRequest(api.post(`/topups/${activeTopup.topup.id}/send-to-operator`));
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setActiveTopup({ topup: res.data, pse: res.data.pse });
  }

  async function markApplied() {
    setError(null);
    setLoading(true);
    const res = await safeRequest(api.post(`/topups/${activeTopup.topup.id}/mark-applied`));
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setActiveTopup({ topup: res.data, pse: res.data.pse });
    await refreshBalance(res.data.card_id);
  }

  const presets = [5000, 10000, 20000, 30000, 50000];

  return (
    <div data-testid="recargar-page" className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 space-y-6">
        <CardUI data-testid="card-panel" className="border-white/10 bg-white/5 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div data-testid="card-panel-title" className="text-lg font-semibold">
                Tu tarjeta MegaBus
              </div>
              <div data-testid="card-panel-subtitle" className="mt-1 text-sm text-white/60">
                Vincula una tarjeta para gestionar recargas.
              </div>
            </div>

            <Dialog open={cardModalOpen} onOpenChange={setCardModalOpen}>
              <DialogTrigger asChild>
                <Button
                  data-testid="add-card-button"
                  variant="secondary"
                  className="rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10"
                >
                  + Vincular
                </Button>
              </DialogTrigger>
              <DialogContent data-testid="add-card-dialog" className="border-white/10 bg-[#0B1020] text-white">
                <DialogHeader>
                  <DialogTitle data-testid="add-card-dialog-title">Vincular tarjeta</DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label data-testid="add-card-number-label" htmlFor="cardNumber" className="text-white/80">
                      Número de tarjeta
                    </Label>
                    <Input
                      data-testid="add-card-number-input"
                      id="cardNumber"
                      value={newCardNumber}
                      onChange={(e) => setNewCardNumber(e.target.value)}
                      placeholder="Solo números"
                      className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label data-testid="add-card-alias-label" htmlFor="cardAlias" className="text-white/80">
                      Alias (opcional)
                    </Label>
                    <Input
                      data-testid="add-card-alias-input"
                      id="cardAlias"
                      value={newCardAlias}
                      onChange={(e) => setNewCardAlias(e.target.value)}
                      placeholder="Ej: Mi tarjeta"
                      className="border-white/10 bg-black/30 text-white placeholder:text-white/40"
                    />
                  </div>
                </div>

                <DialogFooter className="mt-4">
                  <Button
                    data-testid="add-card-save-button"
                    className="rounded-full bg-white text-black hover:bg-white/90"
                    disabled={!newCardNumber || loading}
                    onClick={createCard}
                  >
                    Guardar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Separator className="my-4 bg-white/10" />

          <div className="space-y-2">
            <Label data-testid="select-card-label" className="text-white/80">
              Seleccionar tarjeta
            </Label>
            <Select value={selectedCardId} onValueChange={setSelectedCardId}>
              <SelectTrigger data-testid="select-card-trigger" className="border-white/10 bg-black/30 text-white">
                <SelectValue placeholder="Selecciona una tarjeta" />
              </SelectTrigger>
              <SelectContent data-testid="select-card-content" className="border-white/10 bg-[#0B1020] text-white">
                {cards.map((c) => (
                  <SelectItem data-testid={`select-card-item-${c.id}`} key={c.id} value={c.id}>
                    {(c.alias ? `${c.alias} • ` : "") + `****${c.card_number.slice(-4)}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center justify-between">
              <div>
                <div data-testid="selected-card-label" className="text-xs text-white/60">
                  Saldo (backend)
                </div>
                <div data-testid="selected-card-balance" className="mt-1 text-2xl font-semibold">
                  {formatCOP(selectedBalance)}
                </div>
              </div>
              {selectedCard && (
                <div className="text-right">
                  <div data-testid="selected-card-alias" className="text-sm text-white/80">
                    {selectedCard.alias || "Tarjeta MegaBus"}
                  </div>
                  <div data-testid="selected-card-masked" className="text-xs text-white/50">
                    {`****${selectedCard.card_number.slice(-4)}`}
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardUI>

        <CardUI data-testid="topup-form-card" className="border-white/10 bg-white/5 p-6 text-white">
          <div data-testid="topup-form-title" className="text-lg font-semibold">
            Nueva recarga
          </div>
          <div data-testid="topup-form-subtitle" className="mt-1 text-sm text-white/60">
            Selecciona un monto y simula el pago por PSE.
          </div>

          <div className="mt-5 grid gap-4">
            <div className="space-y-2">
              <Label data-testid="amount-label" className="text-white/80">
                Monto
              </Label>
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => (
                  <Button
                    key={p}
                    data-testid={`amount-preset-${p}`}
                    type="button"
                    variant="secondary"
                    className={`rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10 ${
                      Number(amount) === p ? "ring-1 ring-white/30" : ""
                    }`}
                    onClick={() => setAmount(p)}
                  >
                    {formatCOP(p)}
                  </Button>
                ))}
              </div>
              <Input
                data-testid="amount-custom-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                type="number"
                min={1000}
                max={200000}
                className="mt-2 border-white/10 bg-black/30 text-white"
              />
            </div>

            <div className="space-y-2">
              <Label data-testid="bank-label" className="text-white/80">
                Banco (simulado)
              </Label>
              <Select value={bank} onValueChange={setBank}>
                <SelectTrigger data-testid="bank-trigger" className="border-white/10 bg-black/30 text-white">
                  <SelectValue placeholder="Selecciona un banco" />
                </SelectTrigger>
                <SelectContent data-testid="bank-content" className="border-white/10 bg-[#0B1020] text-white">
                  {BANKS.map((b) => (
                    <SelectItem data-testid={`bank-item-${b.replaceAll(" ", "-")}`} key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              data-testid="initiate-topup-button"
              className="rounded-full bg-white text-black hover:bg-white/90 disabled:opacity-50"
              disabled={loading || !selectedCardId || !amount}
              onClick={initiateTopup}
            >
              Iniciar recarga
            </Button>
          </div>

          {error && (
            <Alert data-testid="recargar-error-alert" className="mt-4 border-rose-500/30 bg-rose-500/10 text-white">
              <AlertTitle data-testid="recargar-error-title">Ocurrió un error</AlertTitle>
              <AlertDescription data-testid="recargar-error-description" className="text-white/80">
                {error}
              </AlertDescription>
            </Alert>
          )}
        </CardUI>
      </div>

      <div className="lg:col-span-7 space-y-6">
        <CardUI data-testid="topup-status-card" className="border-white/10 bg-white/5 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div data-testid="topup-status-title" className="text-lg font-semibold">
                Estado de la recarga
              </div>
              <div data-testid="topup-status-subtitle" className="mt-1 text-sm text-white/60">
                Este panel muestra la trazabilidad end-to-end del prototipo.
              </div>
            </div>
            {activeTopup?.topup?.status && (
              <Badge
                data-testid="topup-status-badge"
                className={`border border-white/10 ${statusMeta(activeTopup.topup.status).tone}`}
              >
                {statusMeta(activeTopup.topup.status).label}
              </Badge>
            )}
          </div>

          <Separator className="my-4 bg-white/10" />

          {!activeTopup ? (
            <div data-testid="topup-empty-state" className="rounded-2xl border border-dashed border-white/15 bg-black/20 p-8">
              <div className="text-sm text-white/70">Aún no tienes una recarga activa.</div>
              <div className="mt-2 text-xs text-white/50">
                Inicia una recarga a la izquierda para ver el flujo PSE simulado.
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div data-testid="topup-amount-label" className="text-xs text-white/60">
                    Monto
                  </div>
                  <div data-testid="topup-amount" className="mt-1 text-xl font-semibold">
                    {formatCOP(activeTopup.topup.amount_cop)}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div data-testid="topup-reference-label" className="text-xs text-white/60">
                    Referencia PSE
                  </div>
                  <div data-testid="topup-reference" className="mt-1 font-semibold">
                    {activeTopup.pse.reference}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div data-testid="topup-created-label" className="text-xs text-white/60">
                    Creada
                  </div>
                  <div data-testid="topup-created" className="mt-1 font-semibold">
                    {formatDateTime(activeTopup.topup.created_at)}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div data-testid="pse-title" className="text-sm font-semibold">
                  PSE (simulado)
                </div>
                <div data-testid="pse-status" className="mt-1 text-sm text-white/70">
                  Estado: <span className="font-semibold text-white">{activeTopup.pse.status}</span> • Banco: {activeTopup.pse.bank}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    data-testid="pse-approve-button"
                    className="rounded-full bg-white text-black hover:bg-white/90 disabled:opacity-50"
                    disabled={loading || activeTopup.pse.status !== "CREATED"}
                    onClick={() => mockApprove(true)}
                  >
                    Simular aprobación
                  </Button>
                  <Button
                    data-testid="pse-reject-button"
                    variant="secondary"
                    className="rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10 disabled:opacity-50"
                    disabled={loading || activeTopup.pse.status !== "CREATED"}
                    onClick={() => mockApprove(false)}
                  >
                    Simular rechazo
                  </Button>

                  <div className="flex-1" />

                  <Button
                    data-testid="send-to-operator-button"
                    variant="secondary"
                    className="rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10 disabled:opacity-50"
                    disabled={
                      loading ||
                      !(
                        activeTopup.topup.status === "PAYMENT_APPROVED" ||
                        activeTopup.topup.status === "SENT_TO_OPERATOR" ||
                        activeTopup.topup.status === "APPLIED"
                      )
                    }
                    onClick={sendToOperator}
                  >
                    Enviar al operador (mock)
                  </Button>

                  <Button
                    data-testid="mark-applied-button"
                    className="rounded-full bg-teal-200 text-black hover:bg-teal-200/90 disabled:opacity-50"
                    disabled={loading || !(activeTopup.topup.status === "SENT_TO_OPERATOR" || activeTopup.topup.status === "APPLIED")}
                    onClick={markApplied}
                  >
                    Marcar aplicada (mock)
                  </Button>
                </div>

                {activeTopup.topup.operator_payload?.mock_operator_reference && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white/70">
                    <div data-testid="operator-ref-label" className="text-xs text-white/60">
                      Referencia operador (mock)
                    </div>
                    <div data-testid="operator-ref" className="font-semibold text-white">
                      {activeTopup.topup.operator_payload.mock_operator_reference}
                    </div>
                  </div>
                )}
              </div>

              <Alert data-testid="alpha-note-alert" className="border-indigo-500/30 bg-indigo-500/10 text-white">
                <AlertTitle data-testid="alpha-note-title">Nota del alpha</AlertTitle>
                <AlertDescription data-testid="alpha-note-description" className="text-white/80">
                  “Aplicada” significa que el operador confirmó la recarga. Cuando exista API real de MegaBus, este botón se reemplaza por
                  un callback/webhook de confirmación.
                </AlertDescription>
              </Alert>
            </div>
          )}
        </CardUI>

        <CardUI data-testid="next-steps-card" className="border-white/10 bg-white/5 p-6 text-white">
          <div data-testid="next-steps-title" className="text-lg font-semibold">
            Próximo paso: Integración real
          </div>
          <div data-testid="next-steps-text" className="mt-2 text-sm text-white/70">
            Este prototipo deja listos los estados, el ledger y el historial. Integrar PSE real y el backend del operador sería la
            siguiente fase.
          </div>
        </CardUI>
      </div>
    </div>
  );
}
