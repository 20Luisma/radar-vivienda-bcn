# MEMORY.md — Radar Vivienda BCN

## Contexto General
- **Proyecto:** Radar Vivienda BCN (`radar-vivienda-bcn`, repo público `https://github.com/20Luisma/radar-vivienda-bcn`).
- **Ruta local activa:** `/Users/admin/Proyectos/radar-vivienda-bcn` (movido fuera de `~/Desktop` / iCloud Drive para evitar desalojos `dataless` y timeouts `ETIMEDOUT`).
- **Objetivo:** Web pública, open-source y gratuita (bilingüe **Català / Español neutro**) que genera en segundos la **radiografía real calle por calle antes de alquilar o comprar vivienda en Barcelona**, cruzando datasets abiertos oficiales de **Open Data BCN** (pisos turísticos HUTs, obras activas, calidad del aire en tiempo real, Bicing cercano, mapa estratégico de ruido y terrazas vigentes).
- **Hilo estratégico (PropTech / Sector Inmobiliario):** Complementa `pulso-ine-mcp` (`https://pulso.creawebes.com`, macroeconomía y vivienda en España) bajando a escala hiperlocal de edificio/manzana en Barcelona (atribución discreta a CREAWEBES).
- **Restricciones clave:** 0 API keys pagas, 0 login ni rastreo de usuarios, textos públicos en español neutro (cero voseo) y catalán, arquitectura liviana sin BD pesada pensada para despliegue en VPS.

## Arquitectura Técnica
- **Stack implementado:** Node.js `>= 20` LTS + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`) + servidor HTTP nativo (`node:http`) + caché JSON atómica en disco (`storage/.cache/`) + Frontend modular (`public/`) con **Leaflet vendored local + OpenStreetMap** + toggle **CA / ES** + informe imprimible (`@media print`).
- **Capas:**
  - `src/domain/`: tipos puros, `geo.ts` (Haversine + bbox BCN + WKT centroid), `utm.ts` (ETRS89 UTM 31N -> WGS84), `csv.ts`, `radiografiaLayers.ts`, `radiografia.ts`.
  - `src/application/`: `radiografiaService.ts` (`Promise.allSettled` resiliente).
  - `src/infrastructure/`: `config.ts`, `logger.ts` (`ErrorLogger` JSONL fail-safe con redacción de secretos), `cache.ts` (`DiskCacheStore`), `httpFetch.ts` (cola secuencial por host + retry ante `429/502/503/504` para evitar throttling HTTP 503 del WAF de Open Data BCN), clientes en `src/infrastructure/sources/` + `fixtureProvider.ts` (`OFFLINE_FIXTURES=true`) + `liveProvider.ts`.
  - `src/interfaces/http/`: `security.ts` (CSP estricta, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `RateLimiter`), `staticFiles.ts` (anti-traversal, dotfiles bloqueados, `/vendor/leaflet/`), `server.ts`, `index.ts`.
  - `public/`: `index.html`, `css/{tokens,styles,components,print}.css`, `js/{i18n,map,render,app}.js`.
- **Fuentes oficiales verificadas en vivo (5/5 `status: "ok"`):**
  - **HUTs (`hut_comunicacio_opendata.csv`):** Open Data BCN, coma `,`, TTL 24 h.
  - **Obras (`obres_espai_public.json`):** Open Data BCN, filtrado `En execució` / `Aturada`, TTL 1 h.
  - **Calidad del aire (`2026_qualitat_aire_estacions.csv` + `Qualitat_Aire_Detall.csv`):** Open Data BCN, normalización `Number(ESTACIO)`, TTL 15 min.
  - **Bicing (GBFS oficial + fallback CityBikes):** `barcelona.publicbikesystem.net`, TTL 5 min.
  - **Ruido + Terrazas (`2017_Tramer_Mapa_Estrategic_Soroll_BCN.csv` + `2026_1S_Data_set_OPENDATA_Terrasses.csv`):** proyección UTM 31N a WGS84 cacheada en compacto (TTL 7 días / 24 h).
  - **Geocodificador (ICGC Catalunya):** filtrado estricto a `id_municipi === '080193'` / `Barcelona` + bbox.
- **ADRs:**
  - `docs/adr/ADR-001-arquitectura-radar-vivienda-bcn.md`

## Estado Actual y Próximos Pasos
- **Estado actual:** **DESPLEGADO EN PRODUCCIÓN** en dominio propio **`https://viviendabcn.creawebes.com`** (VPS compartido en puerto aislado `4182`, PM2 + Nginx + Let's Encrypt HTTPS, redirección HTTP→HTTPS `301`, 5/5 capas `ok`, `pulso.creawebes.com` verificado en HTTP 200). Incluye PR #3 (iconos SVG + leyenda bilingüe), PR #4 (6.ª tarjeta de terrazas independiente), PR #5 (estados de obra y emisores en español + grilla 3×2) y PR #6 (aviso legal de origen/vigencia de datos en footer, pie de radiografía/PDF, modal de fuentes y READMEs).
- **Próximos pasos:**
  1. Valorar `/tag` estable (`v-estable-2026-12-18` / `v1.0.0`) tras validación final de Martín.
  2. Fase 2: cruzar **Catastro** (año de construcción y m² reales de la finca) + **Incasòl / Generalitat** (índice/precio medio oficial del alquiler por barrio).
  3. Valorar capa MCP (`/mcp`) reutilizando `RadiografiaService` para agentes IA.

## Historial de Sesiones
- **2026-12-17 (Sesión 1):** Definición de producto, verificación inicial de fuentes Open Data BCN y bootstrap documental base.
- **2026-12-18 (Sesión 2):** Implementación completa del MVP, cola secuencial + retry en `httpFetch.ts` contra HTTP 503 de Open Data BCN, migración local fuera de iCloud Drive a `/Users/admin/Proyectos/radar-vivienda-bcn`, suite de tests (`>= 92 %`), Playwright E2E (3/3), ITV **7/7 APTO**, servidor en vivo `http://127.0.0.1:4180`, fix `notranslate`/Obras, commit inicial y publicación en GitHub.
- **2026-12-18 (Sesión 2 — Deploy VPS):** Añadidos `bin/deploy.sh` (PM2 + `systemd` + `DEPLOY_SSH_KEY`), `.env.deploy.example`, plantillas `deploy/`, provisionado Nginx + HTTPS Let's Encrypt en `https://radar-bcn.188-241-16-151.sslip.io` (puerto `4182`), verificado 5/5 capas `ok` y cero impacto en `pulso.creawebes.com`.
- **2026-12-18 (Sesión 3 — UI, localización, avisos y dominio propio):** PR #3 (iconos SVG + leyenda), PR #4 (6.ª tarjeta terrazas + `eléct.`), PR #5 (`En ejecución`/emisores en ES + grilla 3×2), PR #6 (aviso de origen y vigencia de datos en UI/PDF/modal/READMEs), deploy verificado en VPS y activación de dominio propio **`https://viviendabcn.creawebes.com`** (DNS `A`, Nginx + Let's Encrypt expira `2027-03-18`, redirección `301`, `.env.deploy` actualizado).
