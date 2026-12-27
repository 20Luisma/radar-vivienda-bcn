[Español](README.md) | [English]

# Radar Vivienda BCN

[![CI](https://github.com/20Luisma/radar-vivienda-bcn/actions/workflows/ci.yml/badge.svg)](https://github.com/20Luisma/radar-vivienda-bcn/actions/workflows/ci.yml)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-active-0b4f6c)](https://registry.modelcontextprotocol.io/v0.1/servers?search=radar-vivienda-bcn)
[![Glama MCP](https://img.shields.io/badge/Glama%20MCP-verified-10B981)](https://glama.ai/mcp/connectors/io.github.20Luisma/radar-vivienda-bcn)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Public, open-source, zero-cost web application (**no mandatory accounts, no paid API keys**) providing an **objective street-by-street urban report before renting or buying housing in Barcelona**, combining live official datasets from **Open Data BCN** and **Portal Barcelona Dades** (Barcelona City Council), the **Spanish Cadastre**, **ICAEN** and **INCASÒL** (Generalitat de Catalunya), **Bicing (GBFS)**, and **ICGC Catalunya**.

> **Live demo (HTTPS):** https://viviendabcn.creawebes.com

## What it analyzes for any address or map point

1. **Building profile (Cadastre):** official cadastral reference linking to the Spanish Cadastre portal, year built and indicative Catalonia ITE notice (`≥ 45 years`), residential/commercial unit counts, average area, and **estimated HUT share over building residences**.
2. **Official energy efficiency (ICAEN):** registered certificates linked by 14-char cadastral parcel (`A–G`), strictly distinguishing **whole-building certificate** (primary energy `kWh/m²·a`, CO₂ emissions `kg CO₂/m²·a`, heating/cooling demand, insulation/windows vs CTE reference, and RD 390/2021 validity), **no building certificate** (real per-letter distribution and observed min–max range of individual certificates, without computing averages), and **not found** (never inferring ratings).
3. **Official average rent by neighborhood (Incasòl / Generalitat):** average monthly rent (`€/mes`), price per area (`€/m²`), year-over-year variation, signed contracts, and comparison against Barcelona's citywide average from **INCASÒL** rental deposit records (published via Portal Barcelona Dades, CC BY 4.0). Small neighborhoods without data in the latest quarter show their latest real published quarter (with explicit district/city fallback when applicable).
4. **Licensed tourist apartments (HUTs):** exact count in the building (normalized street address match with same-side parity and `≤ 18 m` fallback), within `100 m`, licensed tourist beds, and neighborhood total.
5. **Active public-space construction works:** ongoing works (`En execució` / `Aturada`) within `150 m` and `300 m`, scope, status, and estimated completion date.
6. **Real-time air quality:** nearest official monitoring station with hourly readings for `NO₂`, `PM₁₀`, `PM₂.₅`, and `O₃`.
7. **Live Bicing bike-sharing availability:** active stations within `250 m`, mechanical/electric bikes, and free docks.
8. **Walking-distance essential services:** daily public transit (Metro, FGC, Rodalies, Tram), public primary/urgent health care centers (**CAP / CUAP**), and nearby parks/gardens with distance and walking time (toggleable independently from the map bar).
9. **Acoustic environment (urban noise):** day, night, Lden index, and nightlife bands from Barcelona's Strategic Noise Map.
10. **Street terraces (`≤ 75 m`):** licensed terrace count, tables, and chairs displayed in a dedicated card.
11. **Printable report (`@media print`):** clean browser-to-PDF export tailored for homebuyers, tenants, and real-estate advisors.

## Quick local run (Mac / Linux)

Requirements: **Node.js >= 22 LTS**.

```bash
git clone https://github.com/20Luisma/radar-vivienda-bcn.git && cd radar-vivienda-bcn && npm ci && npm run build && npm start
```

Open in your browser: `http://127.0.0.1:4180`

To run completely offline with deterministic fixture data:

```bash
OFFLINE_FIXTURES=true npm start
```

## VPS Deployment

1. Copy `.env.deploy.example` to `.env.deploy` (git-ignored) and fill in `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH`, and `DEPLOY_PUBLIC_URL`.
2. Configure `.env` on the server (from `.env.example`, `chmod 600 .env`) along with the templates in `deploy/radar-vivienda-bcn.service` (`systemd`) and `deploy/nginx-radar-vivienda-bcn.conf` (Nginx + HTTPS).
3. Run a local dry-run without touching any remote server:

```bash
./bin/deploy.sh --dry-run
```

4. Run the real deployment (runs `typecheck`, coverage, `build`, `audit`, syncs `dist/` + `public/`, restarts the service, and checks `HTTP 200` on `/api/health` and `/`):

```bash
./bin/deploy.sh
```

## HTTP API endpoints

- `GET /api/health` — Service health and runtime mode (`live` or `fixtures`).
- `GET /api/search?q=<address>` — Address autocomplete strictly filtered to Barcelona municipality (ICGC).
- `GET /api/radiografia?lat=<lat>&lng=<lng>` — Full JSON report across all 9 official layers, traffic-light summaries, and source attribution.
- `GET / POST /mcp` — Public, stateless, zero-auth **Model Context Protocol (MCP)** server (*Streamable HTTP*).

## Public MCP server (`/mcp` & `stdio`)

Any MCP-compatible client (Claude, Cursor, Antigravity, etc.) can connect directly to the remote endpoint with no installation or API keys:

- **Remote URL (`streamable-http`):** `https://viviendabcn.creawebes.com/mcp`
- **Official MCP Registry (active):** [`io.github.20Luisma/radar-vivienda-bcn`](https://registry.modelcontextprotocol.io/v0.1/servers?search=radar-vivienda-bcn) (manifest [`server.json`](server.json))
- **Glama (verified):** [Radar Vivienda BCN on Glama](https://glama.ai/mcp/connectors/io.github.20Luisma/radar-vivienda-bcn)
- **Local transport (`stdio`):** `npm run build && npm run start:mcp`

### Exposed read-only tools
1. `buscar_direcciones_barcelona` — Official autocomplete restricted to Barcelona (ICGC).
2. `analizar_coordenadas_barcelona` — Full urban report by WGS84 coordinates.
3. `analizar_direccion_barcelona` — Geocodes and analyzes a Barcelona address (Cadastre, HUTs, road works, air, Bicing, noise, and terraces).
4. `comparar_viviendas_barcelona` — Side-by-side comparison of two candidate Barcelona addresses before renting or buying.

### Quick client configuration (Streamable HTTP)
```json
{
  "mcpServers": {
    "radar-vivienda-bcn": {
      "url": "https://viviendabcn.creawebes.com/mcp"
    }
  }
}
```

## Architecture & quality

```mermaid
flowchart LR
  WEB["Web UI (Leaflet · CA/ES · PDF)"]
  MCP["MCP Clients (HTTP /mcp · Stdio)"]
  INT["Interfaces (node:http · CSP · Rate Limit)"]
  APP["Application (RadiografiaService · Promise.allSettled)"]
  DOM["Pure Domain (Haversine · UTM 31N to WGS84 · CSV)"]
  INF["Infrastructure (Queue + Retry 429/503 · Disk Cache)"]
  SRC["Official Sources (Cadastre · ICAEN · INCASÒL · Open Data BCN · Bicing · ICGC)"]

  WEB --> INT
  MCP --> INT
  INT --> APP
  APP --> DOM
  APP --> INF
  INF --> SRC
```

**Key engineering decisions:**
- **Resilience to upstream HTTP 429/503:** per-host request queue, retries with `AbortSignal.timeout`, and atomic disk caching (`storage/.cache/`) with honest degradation (`stale` / `unavailable`) instead of silent failures.
- **Pure geodesy with zero heavy dependencies:** ETRS89 UTM 31N → WGS84 conversion and Haversine distances live in `src/domain/`, decoupled from Node and network for fast deterministic unit tests.
- **Dual delivery over one core:** both the bilingual web app (`CA/ES` + `@media print`) and the public stateless MCP server (`/mcp`) share the exact same report service behind defensive headers and IP rate limiting.

- **Lightweight Clean Architecture:**
  - `src/domain/`: pure geospatial logic (Haversine, ETRS89 UTM 31N to WGS84 projection, CSV parser, report aggregation) with zero Node or network dependencies.
  - `src/application/`: resilient parallel orchestration (`Promise.allSettled`).
  - `src/infrastructure/`: official dataset clients with `AbortSignal.timeout`, per-host request queuing + retry on `429/502/503/504`, atomic disk caching (`storage/.cache/`), graceful degradation (`stale` / `unavailable`), and fail-safe JSONL `ErrorLogger`.
  - `src/interfaces/http/`: native `node:http` server, HTTP security headers (CSP, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`), IP rate limiting, and strict coordinate validation.
  - `public/`: bilingual UI (**Català / Español**), **Leaflet + OpenStreetMap**, WCAG 2.1 AA compliance, and `@media print` styling.
- **Verification:** `npm run typecheck`, `npm run test:coverage` (`>= 75 %`), `npm run test:e2e` (Playwright), and `npm run audit:deps` (0 vulnerabilities).

## Official data sources

- [Open Data BCN — Tourist housing (HUTs)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/habitatges-us-turistic)
- [Open Data BCN — Road works in public space](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/obres)
- [Open Data BCN — Air quality stations & hourly detail](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/qualitat-aire-detall-bcn)
- [Open Data BCN — Bicing station status (GBFS)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/estat-estacions-bicing)
- [Open Data BCN — Strategic Noise Map & terraces](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/tramer-mapa-estrategic-soroll)
- [Open Data BCN — Public transport (Metro, FGC, Rodalies, Tram)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/transports)
- [Open Data BCN — Primary care & urgent care centers (CAP / CUAP)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/sanitat-hospitals-atencio-primaria)
- [Open Data BCN — Parks and gardens](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/culturailleure-parcsjardins)
- [ICGC Catalunya — Official geocoder](https://www.icgc.cat/)
- [Spanish Cadastre (Sede Electrónica del Catastro)](https://www.sedecatastro.gob.es/)
- [ICAEN — Generalitat de Catalunya (Energy efficiency certificates)](https://analisi.transparenciacatalunya.cat/d/j6ii-t3w2)
- [INCASÒL / Portal Barcelona Dades — Average monthly rent (€)](https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/b37xv8wcjh)
- [INCASÒL / Portal Barcelona Dades — Average rent per area (€/m²)](https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/5ibudgqbrb)
- [INCASÒL / Portal Barcelona Dades — New rental contracts](https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/7i0g4usm60)

## Data ownership & freshness disclaimer

**Radar Vivienda BCN is an independent, unofficial viewer.** This application **does not create, edit, or manually update any of the records displayed**; all data is fetched automatically from public portals operated by **Barcelona City Council (Open Data BCN)**, the **Spanish Cadastre (Sede Electrónica del Catastro)**, **ICAEN (Generalitat de Catalunya)**, **Bicing (GBFS)**, and **ICGC Catalunya**.

- **Freshness and accuracy:** update frequency and record accuracy depend solely on each issuing authority (for example, hourly air-quality readings versus periodic updates for HUTs, road works, street terraces, or the Strategic Noise Map).
- **Outdated or inaccurate records:** if any discrepancy is found, correction or updating belongs exclusively to the official source linked in each report card.
- **Original field language:** free-text road-work titles and official street or neighborhood names are shown exactly as published by the upstream source.
- **Informational purpose:** generated reports are for reference only and do not replace official legal, registry, or administrative checks.

## License

MIT · Open-source project by **CREAWEBES**.
