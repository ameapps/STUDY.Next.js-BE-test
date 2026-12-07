# Appunti di Studio: Architettura Fullstack con Next.js, Cloudflare e Firebase

Questo documento riassume i concetti architetturali, i vantaggi, i limiti infrastrutturali e i primi passi pratici esplorati durante lo studio di **Next.js (App Router)** come soluzione fullstack a costo zero per uno sviluppatore singolo.

---

## 1. Monolite Fullstack (Next.js) vs SPA + Backend Separato

| Caratteristica | SPA (Angular/React) + Backend (.NET/Node) | Meta-Framework Fullstack (Next.js) |
| :--- | :--- | :--- |
| **Target ideale** | Aziende, team separati, app mobile + web che condividono API. | Sviluppatori singoli, MVP, side-project, tool personali a costo zero. |
| **Struttura** | Due progetti/repository distinti (`ClientApp` e `WebApi`). | Un unico repository e un unico deploy. |
| **Type-Safety** | Richiede sincronizzazione manuale dei DTO o generatori OpenAPI. | Nativa End-to-End: frontend e API condividono gli stessi tipi TypeScript. |
| **CORS e Dominio** | Spesso domini diversi; richiede configurazione CORS e gestione cookie cross-origin. | Stesso identico dominio (`tuosito.com` e `tuosito.com/api/...`). Zero CORS. |
| **Rendering** | Principalmente Client-Side (CSR). | Ibrido per singola pagina: Statico (SSG), Server-Side (SSR) o Client-Side (CSR). |

*(Nota: Next.js è costruito sopra **React**. L'equivalente per Angular è **Analog.js**, mentre per Vue è **Nuxt.js**).*

---

## 2. Hosting Gratuito su Cloudflare: Come Funziona Sotto il Cofano

Anche se Next.js unifica frontend e backend nello stesso progetto, la parte server ha comunque bisogno di un ambiente di esecuzione. Distribuendo Next.js su **Cloudflare Pages / Workers**:

* **Asset statici** (HTML statico, CSS, JS client, immagini) vengono serviti dalla CDN globale di Cloudflare.
* **Backend dinamico** (SSR, API Routes in `app/api/.../route.ts`, Server Actions) viene compilato in **Cloudflare Workers** (funzioni serverless basate su V8 Isolates).

### Vantaggi concreti rispetto a hosting tradizionali gratuiti
* **Zero Cold Start:** I V8 Isolates si avviano in **< 5 ms**, evitando le attese di 30–50 secondi tipiche dei piani gratuiti di server tradizionali (es. Render).
* **Piano gratuito generoso:** Fino a **100.000 richieste al giorno** gratis senza obbligo di carta di credito (a differenza di Firebase Cloud Functions, che richiedono il piano *Blaze* pay-as-you-go).
* **Storage integrato:** Possibilità di collegare **Cloudflare D1** (SQLite serverless), **KV** (key-value) e **R2** (object storage) dentro lo stesso ecosistema.

---

## 3. I Limiti dell'Architettura Serverless / Edge

Scegliere Next.js su Cloudflare comporta due vincoli strutturali da conoscere prima di progettare un'app:

1. **Nessun processo persistente né socket aperti a lungo:**
   * Non puoi tenere aperto un server WebSocket/SSE custom, né eseguire cron job interni, code in memoria o `BackgroundService` come faresti su una VPS con .NET o Node.js puro.
   * Appena la richiesta HTTP termina, il worker viene congelato/distrutto.
2. **Nessun accesso al filesystem locale (`fs`) e runtime V8:**
   * Non puoi salvare file temporanei su disco né lanciare processi esterni (`child_process`).
   * Le librerie backend devono essere compatibili con il runtime V8/Edge (niente driver DB che aprono socket TCP grezzi senza supporto HTTP/serverless).

---

## 4. Caso d'Uso Pratico: App Multiplayer (es. Scopa Online) con Firebase

In un gioco multiplayer a turni non si può lasciare che i client comunichino solo con il database (architettura *Client-Authoritative*): un utente malintenzionato potrebbe leggere il mazzo coperto o alterare i punteggi tramite i DevTools del browser.

### Il flusso "Server-Authoritative" con Next.js + Firebase Realtime Database

```text
[Client User A] ──(1. POST /api/mossa)──▶ [Next.js API Route (Arbitro)]
                                                  │
                                      (2. Valida mossa e aggiorna DB)
                                                  ▼
[Client User A] ◀──(3. Push in tempo reale)── [Firebase Realtime DB]
[Client User B] ◀──(3. Push in tempo reale)──────┘
```

1. **User A fa una mossa:** Il componente React invia una `POST` all'endpoint `/api/mossa` di Next.js.
2. **Il backend Next.js fa da arbitro:** Verifica il turno, valida la presa, aggiorna lo stato privato (mazzo e mani dei giocatori, protetti dalle Firebase Security Rules) e scrive il nuovo stato pubblico su Firebase.
3. **Firebase notifica i client:** Essendo i browser di User A e User B già in ascolto sul nodo pubblico (`onValue`), Firebase invia loro l'aggiornamento in tempo reale. **Next.js non tiene aperta nessuna connessione WebSocket**: esegue solo una chiamata HTTP rapida e muore.

---

## 5. Struttura Base Implementata nel Progetto

Nel progetto Next.js (App Router) la separazione logica tra UI e API segue la convenzione delle cartelle dentro `app/`:

```text
progetto-nextjs/
├── app/
│   ├── api/
│   │   └── mossa/
│   │       └── route.ts      # Backend: endpoint POST /api/mossa
│   ├── layout.tsx            # Layout principale (Server Component di default)
│   └── page.tsx              # Homepage (Server Component di default)
├── components/
│   └── sendMove.tsx          # Frontend: Client Component ('use client') con bottone fetch
└── package.json
```

### Punti chiave verificati nel codice
* **Routing basato su cartelle:** Il file `app/api/mossa/route.ts` espone automaticamente l'URL `/api/mossa`. Se il nome della cartella non coincide con l'URL chiamato dalla `fetch`, Next.js restituisce `404 Not Found`.
* **Direttiva `'use client'`:** Necessaria in cima ai componenti React che usano hook interattivi (`useState`, `useEffect`) o gestori eventi (`onClick`).
* **Export dei metodi HTTP:** Nel file `route.ts` si esportano funzioni nominate esattamente come i verbi HTTP (`export async function POST(request: Request)`), restituendo `NextResponse.json(...)`.