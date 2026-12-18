# AGENTS.md — Radar Vivienda BCN

## Identidad y stack
- **Proyecto:** Radar Vivienda BCN (`radar-vivienda-bcn`, público en GitHub bajo `20Luisma/radar-vivienda-bcn`).
- **Ubicación local:** `/Users/admin/Proyectos/radar-vivienda-bcn` (fuera de iCloud Drive).
- **Stack:** Node.js `>= 22` LTS + TypeScript estricto (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`) + servidor HTTP nativo (`node:http`) + caché JSON atómica en `storage/.cache/` + Frontend modular (`public/`) con **Leaflet vendored local + OpenStreetMap** + **CA / ES** + `@media print`.
- **Restricciones de dominio:** 0 API keys pagas, 0 login ni rastreo, textos públicos en español neutro estricto (cero voseo) y catalán correcto, archivos `<= 450` líneas y `<= 75` ramas de decisión.

## Calidad y CI (ITV 7/7)
- `npm run typecheck` — `tsc --noEmit`
- `npm run test:coverage` — Vitest + v8 (`>= 75%` lines/statements/functions, `>= 70%` branches)
- `npm run build` — `tsc -p tsconfig.build.json`
- `npm run test:e2e` — Playwright Chromium (`OFFLINE_FIXTURES=true`)
- `npm run audit:deps` — `npm audit --audit-level=moderate` (objetivo 0 CVEs)
- Gate obligatorio pre-push: `.githooks/pre-push` (`itv-calidad`) + `.github/workflows/ci.yml`.

## Despliegue y verificación post-deploy
- Local: `npm start` -> `http://127.0.0.1:4180` (`/api/health` HTTP 200).
- Producción VPS: script oficial `./bin/deploy.sh` (lee `.env.deploy`, ejecuta pre-flight completo, sincroniza vía `rsync`, reinicia `systemd`/`pm2` y verifica HTTP 200 en `/api/health` y `/`). Plantillas en `deploy/` (`radar-vivienda-bcn.service`, `nginx-radar-vivienda-bcn.conf`). Nunca desplegar sin aprobación explícita de Martín.

## Protocolo de Relevo Seguro (Handoff)
1. Leer `MEMORY.md`, `AGENTS.md` y correr `git status`, `git log --oneline -5` y `git diff` antes de editar.
2. Prohibido `git checkout <commit/tag> -- <archivo>` o rollbacks destructivos sin auditar el diff y pedir permiso explícito.
3. No hardcodear secretos ni URLs de infraestructura; respetar CSP estricta sin `<script>`/`<style>` inline.
