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
  - `src/domain/`: tipos puros, `geo.ts` (Haversine + bbox BCN + WKT centroid), `utm.ts` (ETRS89 UTM 31N -> WGS84), `csv.ts`, `catastro.ts` (antigüedad, aviso ITE Catalunya ≥ 45 años y `% HUTs / viviendas`), `radiografiaLayers.ts`, `radiografia.ts`.
  - `src/application/`: `radiografiaService.ts` (`Promise.allSettled` resiliente sobre 6 fuentes).
  - `src/infrastructure/`: `config.ts`, `logger.ts` (`ErrorLogger` JSONL fail-safe con redacción de secretos), `cache.ts` (`DiskCacheStore`), `httpFetch.ts` (cola secuencial por host + retry ante `429/502/503/504` para evitar throttling HTTP 503 del WAF de Open Data BCN), clientes en `src/infrastructure/sources/` (`obrasClient.ts` deduplicado por `codi` con `obras_active_v2`; `catastroParcelParser.ts`, `catastroParser.ts` y `catastroClient.ts` para Sede Electrónica del Catastro con caché 30 días, división horizontal + parcela única y timeout `7 s`) + `fixtureProvider.ts` (`OFFLINE_FIXTURES=true`) + `liveProvider.ts`.
  - `src/interfaces/http/`: `security.ts` (CSP estricta, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `RateLimiter`), `staticFiles.ts` (anti-traversal, dotfiles bloqueados, `/vendor/leaflet/`), `server.ts` (monta `/mcp` antes del filtro GET/HEAD), `index.ts`.
  - `src/interfaces/mcp/`: servidor MCP público y sin estado (0 dependencias nuevas) — `tools.ts` (4 tools con `annotations` booleanas `readOnlyHint: true`), `handler.ts` (JSON-RPC 2.0 compartido + `structuredContent`), `httpHandler.ts` (*Streamable HTTP* `/mcp`, CORS público, límite `32 KB`, `RateLimiter`), `stdio.ts` (`npm run start:mcp` / binario `radar-vivienda-bcn-mcp`). Manifiesto `server.json` validado con `mcp-publisher 1.8.38`.
  - `public/`: `index.html`, `css/{tokens,styles,components,print}.css`, `js/{i18n,map,render,app}.js` (`app.js` con `searchRequestId` para descartar sugerencias obsoletas y cierre por clic exterior).
- **Fuentes oficiales verificadas en vivo (6/6 `status: "ok"`):**
  - **HUTs (`hut_comunicacio_opendata.csv`):** Open Data BCN, coma `,`, TTL 24 h.
  - **Obras (`obres_espai_public.json`):** Open Data BCN, filtrado `En execució` / `Aturada` y deduplicado por `codi`, TTL 1 h (`obras_active_v2`).
  - **Calidad del aire (`2026_qualitat_aire_estacions.csv` + `Qualitat_Aire_Detall.csv`):** Open Data BCN, normalización `Number(ESTACIO)`, TTL 15 min.
  - **Bicing (GBFS oficial + fallback CityBikes):** `barcelona.publicbikesystem.net`, TTL 5 min.
  - **Ruido + Terrazas (`2017_Tramer_Mapa_Estrategic_Soroll_BCN.csv` + `2026_1S_Data_set_OPENDATA_Terrasses.csv`):** proyección UTM 31N a WGS84 cacheada en compacto (TTL 7 días / 24 h).
  - **Sede Electrónica del Catastro (`Consulta_RCCOOR_Distancia` + `Consulta_DNPRC`):** `ovc.catastro.meh.es`, JSON público sin API key, división horizontal (`lrcdnp.rcdnp`) y parcela única (`bico`), TTL 30 días (24 h sin parcela).
  - **Geocodificador (ICGC Catalunya):** filtrado estricto a `id_municipi === '080193'` / `Barcelona` + bbox.
- **ADRs:**
  - `docs/adr/ADR-001-arquitectura-radar-vivienda-bcn.md`
  - `docs/adr/ADR-002-integracion-catastro.md`
  - `docs/adr/ADR-003-servidor-mcp-publico.md`

## Estado Actual y Próximos Pasos
- **Estado actual:** **DESPLEGADO EN PRODUCCIÓN — `v1.1.0`** en dominio propio **`https://viviendabcn.creawebes.com`** y endpoint MCP remoto **`https://viviendabcn.creawebes.com/mcp`** (`main` en `90ed3b4`, tags `v1.1.0` y `v-estable-2026-12-19` + GitHub Release `v1.1.0`). **Publicado y activo en el Official MCP Registry** (`io.github.20Luisma/radar-vivienda-bcn` v`1.1.0`) y **verificado en Glama** (`Ownership verified`, `https://glama.ai/mcp/connectors/io.github.20Luisma/radar-vivienda-bcn`, 4 tools conectadas en Glama MCP Inspector). **6/6 fuentes `ok`**, **7 tarjetas**, VPS compartido en puerto aislado `4182` (PM2 v`1.1.0` + Nginx + Let's Encrypt HTTPS, `pulso.creawebes.com` en HTTP 200). Calidad verificada: `tsc --noEmit` (0 errores), Vitest 26/26 (**91,96 %** cobertura, **76,95 %** ramas), Playwright E2E 3/3, `npm audit` 0 CVEs e **ITV 7/7 `APTO`** (0 observaciones).
- **Próximos pasos:**
  1. Indexar opcionalmente en **Smithery**, **PulseMCP** y PR en **`punkpeye/awesome-mcp-servers`** (fork `20Luisma/awesome-mcp-servers` ya disponible).
  2. Publicar beta abierta en LinkedIn (**lunes 21 de diciembre**, post ya actualizado con Web + MCP + Official MCP Registry) y lanzamiento oficial (**martes 13 de enero, 08:45 CET**).
  3. Valorar selector de proximidad/radio (`100 m / 250 m / 500 m` + botón "Cerca de mí" con aviso inline si falla GPS).
  4. Fase 2: cruzar **Incasòl / SERPAVI** (precio medio oficial del alquiler por barrio/sección).

## Historial de Sesiones
- **2026-12-17 (Sesión 1):** Definición de producto, verificación inicial de fuentes Open Data BCN y bootstrap documental base.
- **2026-12-18 (Sesión 2):** Implementación completa del MVP, cola secuencial + retry en `httpFetch.ts` contra HTTP 503 de Open Data BCN, migración local fuera de iCloud Drive a `/Users/admin/Proyectos/radar-vivienda-bcn`, suite de tests (`>= 92 %`), Playwright E2E (3/3), ITV **7/7 APTO**, servidor en vivo `http://127.0.0.1:4180`, fix `notranslate`/Obras, commit inicial y publicación en GitHub.
- **2026-12-18 (Sesión 2 — Deploy VPS):** Añadidos `bin/deploy.sh` (PM2 + `systemd` + `DEPLOY_SSH_KEY`), `.env.deploy.example`, plantillas `deploy/`, provisionado Nginx + HTTPS Let's Encrypt en `https://radar-bcn.188-241-16-151.sslip.io` (puerto `4182`), verificado 5/5 capas `ok` y cero impacto en `pulso.creawebes.com`.
- **2026-12-18 (Sesión 3 — UI, localización, avisos, dominio propio, `v1.0.0`, Catastro y dedupe de obras):** PR #3 (iconos SVG + leyenda), PR #4 (6.ª tarjeta terrazas + `eléct.`), PR #5 (`En ejecución`/emisores en ES + grilla 3×2), PR #6 (aviso de origen y vigencia de datos en UI/PDF/modal/READMEs), PR #7 (dominio propio `https://viviendabcn.creawebes.com` + Let's Encrypt expira `2027-03-18`), tags `v-estable-2026-12-18` + `v1.0.0` y GitHub Release `v1.0.0` bilingüe, PR #8 (Ficha del edificio de Catastro + `ADR-002`, división en `catastroParcelParser.ts` + `catastroParser.ts` + `catastroClient.ts`, `CL DIPUTACIO 160` verificado en vivo: `1900`, `ITE obligatoria`, `3/15` HUTs `20 %`), PR #9 (deduplicación de obras por `codi` — `Travessera de Dalt 126` bajó de `6` a `3` obras únicas — y fix race condition desplegable buscador con `searchRequestId`). Ambos PRs #8 y #9 desplegados y verificados en producción (`f7542da`).
- **2026-12-19 (Sesión 4 — Servidor MCP público, `v1.1.0` y Official MCP Registry):** PR #11 (módulo MCP sin estado `src/interfaces/mcp/{tools,handler,httpHandler,stdio}.ts`, 0 dependencias nuevas, 4 tools con `annotations` booleanas, `server.json`, `ADR-003`, tests en `mcp.test.ts` y `http.test.ts`), deploy verificado en producción (`https://viviendabcn.creawebes.com/mcp`, `OPTIONS 204`, `GET` discovery y `POST comparar_viviendas_barcelona` en vivo), PR #12 (`description` en `server.json` ajustada a 91 chars tras `mcp-publisher validate`), tags `v-estable-2026-12-19` + `v1.1.0` y GitHub Release `v1.1.0`, **publicación oficial confirmada en `registry.modelcontextprotocol.io` (`io.github.20Luisma/radar-vivienda-bcn` v`1.1.0`, `status: "active"`)**, PR #13 (badge MCP Registry + memoria) y **verificación en Glama (`Ownership verified`, `Tools (4)` conectadas en vivo en MCP Inspector, `tools/list` en `581 ms`)**.
