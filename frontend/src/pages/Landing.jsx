import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";

export default function Landing({ user }) {
  const navigate = useNavigate();

  return (
    <div data-testid="landing-page" className="space-y-10">
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
            <Badge data-testid="landing-badge" variant="secondary" className="border border-white/10 bg-white/10 text-white/80">
              MegaBus
            </Badge>
            <span data-testid="landing-badge-text" className="text-sm text-white/70">
              Recarga digital • PSE (simulado) • Sin NFC físico
            </span>
          </div>

          <h1 data-testid="landing-title" className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05]">
            Recarga tu tarjeta MegaBus desde la web.
          </h1>

          <p data-testid="landing-subtitle" className="mt-4 text-base md:text-lg text-white/70 max-w-2xl">
            Prototipo alpha para demostrar un flujo de recarga sin usar un lector NFC. El saldo se gestiona en backend y queda listo
            para integrarse con el sistema del operador.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              data-testid="landing-cta-button"
              className="rounded-full bg-white text-black hover:bg-white/90"
              onClick={() => navigate(user ? "/recargar" : "/auth")}
            >
              Empezar ahora
            </Button>
            <Button
              data-testid="landing-secondary-button"
              variant="secondary"
              className="rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/10"
              onClick={() => {
                const el = document.getElementById("como-funciona");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Ver cómo funciona
            </Button>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[{
              k: "Paso 1",
              t: "Vincula tu tarjeta",
              d: "Guarda tu número de tarjeta MegaBus en tu cuenta.",
            }, {
              k: "Paso 2",
              t: "Paga por PSE",
              d: "Simulación del flujo PSE (fácil de cambiar a un proveedor real).",
            }, {
              k: "Paso 3",
              t: "Se aplica",
              d: "Estado 'Aplicada' representa la confirmación del operador.",
            }].map((f) => (
              <Card
                key={f.k}
                data-testid={`landing-feature-${f.k.toLowerCase().replace(" ", "-")}`}
                className="border-white/10 bg-white/5 p-4 text-white"
              >
                <div className="text-xs text-white/60">{f.k}</div>
                <div className="mt-1 font-semibold">{f.t}</div>
                <div className="mt-2 text-sm text-white/70">{f.d}</div>
              </Card>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <Card data-testid="landing-side-card" className="border-white/10 bg-gradient-to-b from-white/8 to-white/3 p-6 text-white">
            <div className="text-sm text-white/70">Nota técnica (importante)</div>
            <div data-testid="landing-side-title" className="mt-2 text-xl font-semibold">
              “Sin NFC físico” requiere integración del operador
            </div>
            <p data-testid="landing-side-text" className="mt-3 text-sm text-white/70 leading-relaxed">
              En la mayoría de tarjetas, el saldo real no se puede escribir libremente. Este alpha maneja un saldo “en backend” y un
              estado “aplicado” que luego puede conectarse a un API oficial de MegaBus para reflejar la recarga.
            </p>
            <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
              <div data-testid="landing-side-list-title" className="text-sm font-semibold">
                Preparado para:
              </div>
              <ul className="mt-2 space-y-2 text-sm text-white/70">
                <li data-testid="landing-side-item-1">• Webhooks de pagos PSE reales (Wompi/PlaceToPay/PayU)</li>
                <li data-testid="landing-side-item-2">• Envío de recargas al backend del operador</li>
                <li data-testid="landing-side-item-3">• Auditoría y trazabilidad (ledger)</li>
              </ul>
            </div>
          </Card>
        </div>
      </section>

      <section id="como-funciona" className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 data-testid="how-title" className="text-2xl font-semibold text-white">
            ¿Cómo funciona el prototipo?
          </h2>
          <p data-testid="how-text" className="mt-3 text-base md:text-lg text-white/70">
            1) Inicias una recarga → 2) Simulas PSE → 3) “Envías al operador” (mock) → 4) “Marcas aplicada” (mock) y el saldo sube.
          </p>
        </div>
        <div className="lg:col-span-5">
          <Card data-testid="privacy-card" id="privacy" className="border-white/10 bg-white/5 p-6 text-white">
            <div data-testid="privacy-title" className="text-lg font-semibold">Privacidad</div>
            <p data-testid="privacy-text" className="mt-2 text-sm text-white/70">
              Guardamos lo mínimo: email, nombre, contraseña en hash, y el número de tu tarjeta. No almacenamos datos bancarios.
            </p>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 data-testid="faq-title" className="text-2xl font-semibold text-white">Preguntas frecuentes</h2>
          <Accordion data-testid="faq-accordion" type="single" collapsible className="mt-4">
            <AccordionItem value="item-1" className="border-white/10">
              <AccordionTrigger data-testid="faq-q1" className="text-left text-white">
                ¿Esto ya recarga saldo real en MegaBus?
              </AccordionTrigger>
              <AccordionContent data-testid="faq-a1" className="text-white/70">
                No. Es un prototipo alpha: registra la intención de recarga y el saldo en backend. Para hacerlo real se necesita una
                integración oficial con el operador.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2" className="border-white/10">
              <AccordionTrigger data-testid="faq-q2" className="text-left text-white">
                ¿Cómo sería “sin NFC” en producción?
              </AccordionTrigger>
              <AccordionContent data-testid="faq-a2" className="text-white/70">
                Depende del operador: puede aplicarse de forma centralizada en su sistema, o requerir un paso de validación en torniquete.
                Este alpha está preparado para conectar ese endpoint cuando exista.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3" className="border-white/10">
              <AccordionTrigger data-testid="faq-q3" className="text-left text-white">
                ¿Puedo integrar PSE real luego?
              </AccordionTrigger>
              <AccordionContent data-testid="faq-a3" className="text-white/70">
                Sí. El flujo está diseñado para reemplazar la simulación por un proveedor real (Wompi, PlaceToPay, PayU) con webhooks.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        <div className="lg:col-span-5">
          <Card data-testid="cta-card" className="border-white/10 bg-white/5 p-6 text-white">
            <div data-testid="cta-card-title" className="text-lg font-semibold">Listo para probar</div>
            <p data-testid="cta-card-text" className="mt-2 text-sm text-white/70">
              Crea tu cuenta, vincula tu tarjeta y haz una recarga simulada con trazabilidad completa.
            </p>
            <Button
              data-testid="cta-card-button"
              className="mt-4 w-full rounded-full bg-white text-black hover:bg-white/90"
              onClick={() => navigate(user ? "/recargar" : "/auth")}
            >
              Ir al prototipo
            </Button>
          </Card>
        </div>
      </section>
    </div>
  );
}
