# Plan MVP (Prototipo Alpha) – Recarga MegaBus (sin NFC físico) + Pago PSE (simulado)

## 0) Contexto y limitaciones importantes
- **Realidad técnica**: en tarjetas de transporte tipo MIFARE/Calypso, el “saldo” suele estar protegido y **no se puede escribir físicamente en la tarjeta sin un Secure Element + llaves del operador** o sin interacción con su infraestructura.
- Lo que construiremos como **prototipo alpha**: una plataforma donde el usuario paga (PSE **simulado**) y el sistema genera una **“recarga pendiente/confirmada”** que luego puede ser **enviada al backend del operador MegaBus** cuando exista integración (API). 
- Para respetar tu requerimiento (“que quede sí o sí sin lector NFC”): el MVP implementa el concepto de **saldo en backend** (ledger) y un estado **“aplicado”** que representa que el operador ya lo reflejó en su sistema. En un futuro, el operador podría aplicar la recarga de forma remota/centralizada (si su arquitectura lo permite).

## 1) Arquitectura
- **Frontend**: React + Tailwind + shadcn/ui
  - Rutas: `/` (landing + FAQ), `/auth` (registro/login), `/recargar` (flujo de recarga), `/historial` (movimientos).
- **Backend**: FastAPI
  - Auth con **JWT + bcrypt**.
  - API REST bajo `/api`.
- **DB**: MongoDB
  - Colecciones: `users`, `cards`, `topups`, `ledger_entries`, `pse_transactions`.

## 2) Modelo de datos (MongoDB)
### users
- `_id` (mongo)
- `id` (uuid)
- `email` (único)
- `password_hash`
- `full_name`
- `created_at`

### cards
- `id` (uuid)
- `user_id`
- `card_number` (string) (único por usuario, validación básica)
- `alias` (opcional)
- `operator` = "MEGABUS"
- `created_at`

### pse_transactions (simulado)
- `id` (uuid)
- `user_id`
- `reference` (string)
- `amount_cop` (int)
- `status` ("CREATED"|"APPROVED"|"REJECTED")
- `bank` (simulado)
- `created_at`, `updated_at`

### topups
- `id` (uuid)
- `user_id`
- `card_id`
- `amount_cop`
- `status` ("INITIATED"|"PAYMENT_APPROVED"|"SENT_TO_OPERATOR"|"APPLIED"|"FAILED")
- `pse_transaction_id`
- `operator_payload` (obj) (para futura integración)
- `created_at`, `updated_at`

### ledger_entries
- `id` (uuid)
- `user_id`
- `card_id`
- `type` ("TOPUP"|"ADJUSTMENT")
- `amount_cop` (int)
- `balance_after_cop` (int)
- `topup_id` (opcional)
- `created_at`

## 3) Endpoints (API)
### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Cards
- `POST /api/cards` (crear/vincular tarjeta)
- `GET /api/cards` (listar)

### Topups
- `POST /api/topups/initiate` (crea topup + pse_transaction CREATED)
- `POST /api/pse/mock/approve` (aprueba pago simulado)
- `POST /api/topups/{topup_id}/send-to-operator` (**mock**) marca SENT_TO_OPERATOR
- `POST /api/topups/{topup_id}/mark-applied` (**mock**) marca APPLIED y crea ledger
- `GET /api/topups` (historial)
- `GET /api/balance/{card_id}` (saldo backend)

## 4) Flujos Frontend
1. **Registro/Login**
2. **Vincular tarjeta MegaBus** (número + alias)
3. **Recargar**
   - Seleccionar tarjeta
   - Elegir monto (preset + custom)
   - PSE simulado (selección de banco)
   - Confirmación
4. **Estado de recarga**
   - Timeline: Iniciada → Pago aprobado → Enviada a operador → Aplicada
5. **Historial**
   - Lista con filtros por tarjeta
   - Detalle de recarga

## 5) Privacidad (MVP)
- Guardar solo: email, nombre, hash de contraseña, y número de tarjeta.
- Aviso de privacidad simple en UI.
- No guardamos datos bancarios (PSE simulado).

## 6) Testing
- Backend: pruebas con `curl` + `testing_agent_v3`
  - registro/login
  - crear tarjeta
  - iniciar recarga
  - aprobar PSE mock
  - marcar aplicada + ver balance
- Frontend: Playwright via `testing_agent_v3`
  - flujo completo desde UI
  - ver historial y saldo
