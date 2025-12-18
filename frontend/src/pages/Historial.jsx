import { useCallback, useEffect, useMemo, useState } from "react";
import { Card as CardUI } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { api, safeRequest } from "@/lib/api";
import { formatCOP, formatDateTime } from "@/lib/format";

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

export default function Historial() {
  const [cards, setCards] = useState([]);
  const [topups, setTopups] = useState([]);
  const [filterCardId, setFilterCardId] = useState("all");
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setError(null);

    const cRes = await safeRequest(api.get("/cards"));
    if (!cRes.ok) {
      setError(cRes.error);
      return;
    }
    setCards(cRes.data);

    const tRes = await safeRequest(api.get("/topups"));
    if (!tRes.ok) {
      setError(tRes.error);
      return;
    }
    setTopups(tRes.data);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      refresh();
    }, 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const filtered = useMemo(() => {
    if (filterCardId === "all") return topups;
    return topups.filter((t) => t.card_id === filterCardId);
  }, [topups, filterCardId]);

  return (
    <div data-testid="historial-page" className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 data-testid="historial-title" className="text-2xl font-semibold text-white">
            Historial
          </h1>
          <p data-testid="historial-subtitle" className="mt-1 text-sm text-white/60">
            Todas tus recargas con estado y referencia PSE.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="space-y-2">
            <div data-testid="historial-filter-label" className="text-xs text-white/60">
              Filtrar por tarjeta
            </div>
            <Select value={filterCardId} onValueChange={setFilterCardId}>
              <SelectTrigger data-testid="historial-filter-trigger" className="w-[260px] border-white/10 bg-black/30 text-white">
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent data-testid="historial-filter-content" className="border-white/10 bg-[#0B1020] text-white">
                <SelectItem data-testid="historial-filter-all" value="all">
                  Todas
                </SelectItem>
                {cards.map((c) => (
                  <SelectItem data-testid={`historial-filter-card-${c.id}`} key={c.id} value={c.id}>
                    {(c.alias ? `${c.alias} • ` : "") + `****${c.card_number.slice(-4)}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            data-testid="historial-refresh-button"
            variant="secondary"
            className="rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10"
            onClick={refresh}
          >
            Actualizar
          </Button>
        </div>
      </div>

      {error && (
        <Alert data-testid="historial-error-alert" className="border-rose-500/30 bg-rose-500/10 text-white">
          <AlertTitle data-testid="historial-error-title">Error</AlertTitle>
          <AlertDescription data-testid="historial-error-description" className="text-white/80">
            {error}
          </AlertDescription>
        </Alert>
      )}

      <CardUI data-testid="historial-list-card" className="border-white/10 bg-white/5 p-0 text-white overflow-hidden">
        <div className="grid grid-cols-12 gap-3 px-4 py-3 text-xs text-white/60">
          <div data-testid="historial-col-date" className="col-span-3">
            Fecha
          </div>
          <div data-testid="historial-col-card" className="col-span-3">
            Tarjeta
          </div>
          <div data-testid="historial-col-amount" className="col-span-2">
            Monto
          </div>
          <div data-testid="historial-col-status" className="col-span-2">
            Estado
          </div>
          <div data-testid="historial-col-ref" className="col-span-2">
            Referencia
          </div>
        </div>
        <Separator className="bg-white/10" />

        {filtered.length === 0 ? (
          <div data-testid="historial-empty" className="p-8 text-sm text-white/70">
            No hay recargas para mostrar.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filtered.map((t) => (
              <div
                key={t.id}
                data-testid={`historial-row-${t.id}`}
                className="grid grid-cols-12 gap-3 px-4 py-4 text-sm hover:bg-white/5"
              >
                <div data-testid={`historial-date-${t.id}`} className="col-span-3 text-white/70">
                  {formatDateTime(t.created_at)}
                </div>
                <div data-testid={`historial-card-${t.id}`} className="col-span-3">
                  <div className="text-white">{t.card?.alias || "Tarjeta MegaBus"}</div>
                  <div className="text-xs text-white/50">{`****${t.card?.card_number?.slice(-4) || "----"}`}</div>
                </div>
                <div data-testid={`historial-amount-${t.id}`} className="col-span-2 font-semibold">
                  {formatCOP(t.amount_cop)}
                </div>
                <div data-testid={`historial-status-${t.id}`} className="col-span-2">
                  <Badge className={`border border-white/10 ${statusMeta(t.status).tone}`}>{statusMeta(t.status).label}</Badge>
                </div>
                <div data-testid={`historial-ref-${t.id}`} className="col-span-2 text-white/70">
                  {t.pse?.reference || "-"}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardUI>

      <CardUI data-testid="historial-summary-card" className="border-white/10 bg-white/5 p-5 text-white">
        <div className="text-sm text-white/60">Total (vista actual)</div>
        <div data-testid="historial-total" className="mt-1 text-xl font-semibold">
          {formatCOP(filtered.reduce((acc, t) => acc + (t.amount_cop || 0), 0))}
        </div>
      </CardUI>
    </div>
  );
}
