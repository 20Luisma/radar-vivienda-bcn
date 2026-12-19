# ADR-003: Servidor MCP público sin estado (`/mcp` Streamable HTTP + `stdio`)

## Contexto
`Radar Vivienda BCN` ya desacopla toda la lógica de agregación en `RadiografiaService` (`src/application/radiografiaService.ts`). Para permitir que agentes de IA (Claude, Cursor, Antigravity, clientes MCP) consulten y comparen direcciones de Barcelona sin depender de claves privadas ni instalaciones complejas, se requiere exponer un servidor **Model Context Protocol (MCP)** listo para el **Official MCP Registry** y directorios/marketplaces.

## Decisión
- Implementar el servidor MCP sobre JSON-RPC 2.0 en `src/interfaces/mcp/` con **0 dependencias npm adicionales** (evitando riesgo de CVEs y manteniendo el bundle mínimo):
  - `tools.ts`: catálogo de 4 herramientas de solo lectura (`buscar_direcciones_barcelona`, `analizar_coordenadas_barcelona`, `analizar_direccion_barcelona`, `comparar_viviendas_barcelona`) con `annotations` (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: true`).
  - `handler.ts`: despachador puro compartido por ambos transportes, con negociación de versión (`2025-03-26` / `2024-11-05`), `structuredContent` y aviso legal de origen y vigencia en cada respuesta.
  - `httpHandler.ts`: endpoint **`/mcp`** remoto **stateless** (`Streamable HTTP`), CORS público, `GET` de descubrimiento, `POST` JSON-RPC limitado a `32 KB` y reutilizando el `RateLimiter` por IP existente (cero sesiones en RAM).
  - `stdio.ts`: transporte local `stdio` (`npm run start:mcp` / binario `radar-vivienda-bcn-mcp`) para integración clásica de escritorio.
- Publicar `server.json` siguiendo el esquema del Official MCP Registry (`2025-12-11`) apuntando al remoto HTTPS `https://viviendabcn.creawebes.com/mcp`.

## Consecuencias
- **Positivas:** cualquier usuario conecta el servidor pegando la URL remota, comparte la caché en disco ya caliente del VPS, protege las APIs públicas con rate limiting y cola por host, y no impacta memoria ni estabilidad del resto de servicios del servidor.
- **Limitaciones:** no se exponen suscripciones ni notificaciones push (`listChanged: false`) al operar sin estado; cualquier estado de sesión o autenticación queda fuera del alcance al ser un servicio público de solo lectura.
