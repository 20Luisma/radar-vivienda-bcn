[Español] | [English](README.en.md)

# Radar Vivienda BCN

[![CI](https://github.com/20Luisma/radar-vivienda-bcn/actions/workflows/ci.yml/badge.svg)](https://github.com/20Luisma/radar-vivienda-bcn/actions/workflows/ci.yml)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-active-0b4f6c)](https://registry.modelcontextprotocol.io/v0.1/servers?search=radar-vivienda-bcn)
[![Glama MCP](https://img.shields.io/badge/Glama%20MCP-verified-10B981)](https://glama.ai/mcp/connectors/io.github.20Luisma/radar-vivienda-bcn)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Aplicación web pública, open-source y gratuita (**0 cuentas obligatorias, 0 claves de API de pago**) que genera una **radiografía objetiva calle por calle antes de alquilar o comprar vivienda en Barcelona**, cruzando en tiempo real datos oficiales de **Open Data BCN** y **Portal Barcelona Dades** (Ayuntamiento de Barcelona), **Sede Electrónica del Catastro**, **ICAEN** e **INCASÒL** (Generalitat de Catalunya), **Bicing (GBFS)** e **ICGC Catalunya**.

> **Demo en vivo (HTTPS):** https://viviendabcn.creawebes.com

## Qué analiza por dirección o punto del mapa

1. **Ficha del edificio (Catastro):** referencia catastral oficial con enlace a la Sede Electrónica, año de construcción y aviso orientativo de ITE en Catalunya (`≥ 45 años`), número de viviendas/locales, superficie media y **porcentaje estimado de HUTs sobre las viviendas de la finca**.
2. **Eficiencia energética oficial (ICAEN):** certificados registrados en la parcela catastral (`A–G`) diferenciando estrictamente **certificado de edificio completo** (con consumo primario `kWh/m²·a`, emisiones `kg CO₂/m²·a`, demandas térmicas, aislamiento/ventanas frente al CTE y vigencia según RD 390/2021), **sin certificado de edificio** (solo distribución real por letra y rango observado mín–máx de los certificados individuales, sin calcular promedios) y **no localizado** (sin inferir letras por antigüedad).
3. **Precio medio oficial del alquiler por barrio (Incasòl / Generalitat):** renta media mensual (`€/mes`), precio por superficie (`€/m²`), variación interanual, contratos formalizados y comparación frente a la media de Barcelona a partir de las fianzas depositadas en el **INCASÒL** (publicadas vía Portal Barcelona Dades, CC BY 4.0). Si un barrio pequeño carece de dato en el último trimestre, muestra su último trimestre real con precio publicado (y respaldo explícito a distrito/ciudad si aplica).
4. **Viviendas de uso turístico legales (HUTs):** número exacto en la finca (cruce por dirección normalizada con paridad de acera y respaldo `≤ 18 m`), en un radio de `100 m`, plazas turísticas autorizadas y total en el barrio.
5. **Obras activas en la vía pública:** intervenciones vigentes (`En execució` / `Aturada`) a `150 m` y `300 m`, motivo, estado y fecha estimada de finalización.
6. **Calidad del aire en tiempo real:** estación oficial más cercana con lecturas horarias de `NO₂`, `PM₁₀`, `PM₂.₅` y `O₃`.
7. **Movilidad Bicing en tiempo real:** estaciones activas en un radio de `250 m`, bicicletas mecánicas/eléctricas y anclajes libres.
8. **Servicios esenciales a pie:** transporte público diario (Metro, FGC, Rodalies, Tramvia), centros de atención primaria/urgencias (**CAP / CUAP**) y parques/jardines cercanos con distancia y tiempo estimado a pie (activables por capas desde la barra del mapa).
9. **Entorno acústico (ruido urbano):** niveles día, noche, índice Lden y ocio nocturno del mapa estratégico de ruido de Barcelona.
10. **Terrazas a pie de calle (`≤ 75 m`):** número de terrazas autorizadas, mesas y sillas en una tarjeta dedicada independiente.
11. **Informe imprimible (`@media print`):** exportación limpia a PDF directamente desde el navegador para compradores, inquilinos y profesionales inmobiliarios.

## Ejecución rápida en local (Mac / Linux)

Requisitos: **Node.js >= 22 LTS**.

```bash
git clone https://github.com/20Luisma/radar-vivienda-bcn.git && cd radar-vivienda-bcn && npm ci && npm run build && npm start
```

Abrir en el navegador: `http://127.0.0.1:4180`

Para probar en modo 100 % offline con datos de muestra deterministas:

```bash
OFFLINE_FIXTURES=true npm start
```

## Despliegue en VPS

1. Copiar `.env.deploy.example` a `.env.deploy` (ignorado por Git) y completar `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH` y `DEPLOY_PUBLIC_URL`.
2. Configurar en el servidor `.env` (a partir de `.env.example`, `chmod 600 .env`) y las plantillas de `deploy/radar-vivienda-bcn.service` (`systemd`) y `deploy/nginx-radar-vivienda-bcn.conf` (Nginx + HTTPS).
3. Simular el despliegue sin conectar al servidor:

```bash
./bin/deploy.sh --dry-run
```

4. Ejecutar el despliegue real (ejecuta `typecheck`, cobertura, `build`, `audit`, sincroniza `dist/` + `public/`, reinicia el servicio y verifica `HTTP 200` en `/api/health` y `/`):

```bash
./bin/deploy.sh
```

## Endpoints de la API

- `GET /api/health` — Estado del servicio y modo (`live` o `fixtures`).
- `GET /api/search?q=<dirección>` — Autocompletado geocodificado filtrado estrictamente al término municipal de Barcelona (ICGC).
- `GET /api/radiografia?lat=<lat>&lng=<lng>` — Radiografía JSON completa con las 9 capas oficiales, semáforos y trazabilidad de fuentes.
- `GET / POST /mcp` — Servidor **Model Context Protocol (MCP)** público, gratuito y sin estado (*Streamable HTTP*).

## Servidor MCP público (`/mcp` y `stdio`)

Cualquier cliente compatible con MCP (Claude, Cursor, Antigravity, etc.) puede conectarse directamente al servidor remoto sin instalar nada ni usar claves de API:

- **URL remota (`streamable-http`):** `https://viviendabcn.creawebes.com/mcp`
- **Official MCP Registry (activo):** [`io.github.20Luisma/radar-vivienda-bcn`](https://registry.modelcontextprotocol.io/v0.1/servers?search=radar-vivienda-bcn) (manifiesto [`server.json`](server.json))
- **Glama (verificado):** [Radar Vivienda BCN en Glama](https://glama.ai/mcp/connectors/io.github.20Luisma/radar-vivienda-bcn)
- **Transporte local (`stdio`):** `npm run build && npm run start:mcp`

### Herramientas expuestas (solo lectura)
1. `buscar_direcciones_barcelona` — Autocompletado oficial filtrado a Barcelona (ICGC).
2. `analizar_coordenadas_barcelona` — Radiografía completa por latitud/longitud WGS84.
3. `analizar_direccion_barcelona` — Geocodifica y analiza una dirección de Barcelona (Catastro, HUTs, obras, aire, Bicing, ruido y terrazas).
4. `comparar_viviendas_barcelona` — Compara lado a lado dos direcciones candidatas antes de alquilar o comprar.

### Configuración rápida (Streamable HTTP)
```json
{
  "mcpServers": {
    "radar-vivienda-bcn": {
      "url": "https://viviendabcn.creawebes.com/mcp"
    }
  }
}
```

## Arquitectura y calidad

```mermaid
flowchart LR
  WEB["Web UI (Leaflet · CA/ES · PDF)"]
  MCP["Clientes MCP (HTTP /mcp · Stdio)"]
  INT["Interfaces (node:http · CSP · Rate Limit)"]
  APP["Aplicación (RadiografiaService · Promise.allSettled)"]
  DOM["Dominio Puro (Haversine · UTM 31N a WGS84 · CSV)"]
  INF["Infraestructura (Cola + Retry 429/503 · Caché Disco)"]
  SRC["Fuentes Oficiales (Catastro · ICAEN · INCASÒL · Open Data BCN · Bicing · ICGC)"]

  WEB --> INT
  MCP --> INT
  INT --> APP
  APP --> DOM
  APP --> INF
  INF --> SRC
```

**Decisiones técnicas clave:**
- **Resiliencia ante HTTP 429/503 en APIs públicas:** cola secuencial por host, reintentos con `AbortSignal.timeout` y caché atómica en disco (`storage/.cache/`) con degradación honesta (`stale` / `unavailable`) para evitar caídas en cascada.
- **Geodesia pura sin dependencias externas:** conversión ETRS89 UTM 31N → WGS84 y distancias Haversine en `src/domain/`, aisladas de Node y red para tests rápidos y deterministas.
- **Doble canal sobre el mismo núcleo:** la web bilingüe (`CA/ES` + `@media print`) y el servidor MCP público (`/mcp` sin estado) reutilizan el mismo servicio de radiografía con cabeceras defensivas y rate limiting.

- **Clean Architecture ligera:**
  - `src/domain/`: cálculos geoespaciales puros (Haversine, conversión ETRS89 UTM 31N a WGS84, parser CSV y agregación de radiografía) sin dependencias de Node ni red.
  - `src/application/`: orquestación paralela resiliente (`Promise.allSettled`).
  - `src/infrastructure/`: clientes oficiales con `AbortSignal.timeout`, cola secuencial por host + reintento ante `429/502/503/504`, caché atómica en disco (`storage/.cache/`), degradación honesta (`stale` / `unavailable`) y `ErrorLogger` fail-safe en JSONL.
  - `src/interfaces/http/`: servidor `node:http` nativo, cabeceras de seguridad (CSP, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`), rate limiting por IP y validación de coordenadas.
  - `public/`: interfaz bilingüe (**Català / Español**), **Leaflet + OpenStreetMap**, WCAG 2.1 AA y estilos `@media print`.
- **Verificación:** `npm run typecheck`, `npm run test:coverage` (`>= 75 %`), `npm run test:e2e` (Playwright) y `npm run audit:deps` (0 vulnerabilidades).

## Fuentes de datos oficiales

- [Open Data BCN — Habitatges d'ús turístic](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/habitatges-us-turistic)
- [Open Data BCN — Obres a l'espai públic](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/obres)
- [Open Data BCN — Qualitat de l'aire (detall i estacions)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/qualitat-aire-detall-bcn)
- [Open Data BCN — Estat d'estacions Bicing (GBFS)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/estat-estacions-bicing)
- [Open Data BCN — Mapa estratègic de soroll i terrasses](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/tramer-mapa-estrategic-soroll)
- [Open Data BCN — Transports públics (Metro, FGC, Rodalies, Tramvia)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/transports)
- [Open Data BCN — Hospitals i centres d'atenció primària (CAP / CUAP)](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/sanitat-hospitals-atencio-primaria)
- [Open Data BCN — Parcs i jardins de Barcelona](https://opendata-ajuntament.barcelona.cat/data/ca/dataset/culturailleure-parcsjardins)
- [ICGC Catalunya — Geocodificador oficial](https://www.icgc.cat/)
- [Sede Electrónica del Catastro — Ministerio de Hacienda](https://www.sedecatastro.gob.es/)
- [ICAEN — Generalitat de Catalunya (Certificats d'eficiència energètica)](https://analisi.transparenciacatalunya.cat/d/j6ii-t3w2)
- [INCASÒL / Portal Barcelona Dades — Preu mitjà mensual (€) del lloguer d'habitatges](https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/b37xv8wcjh)
- [INCASÒL / Portal Barcelona Dades — Preu mitjà (€/m²) del lloguer d'habitatges](https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/5ibudgqbrb)
- [INCASÒL / Portal Barcelona Dades — Contractes de lloguer constituïts](https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/7i0g4usm60)

## Aviso sobre el origen y actualización de los datos

**Radar Vivienda BCN es un visor independiente y no oficial.** Esta aplicación **no crea, modifica ni actualiza manualmente ninguno de los registros mostrados**; todos los datos se consultan automáticamente desde los portales públicos del **Ayuntamiento de Barcelona (Open Data BCN)**, la **Sede Electrónica del Catastro**, el **ICAEN (Generalitat de Catalunya)**, **Bicing (GBFS)** e **ICGC Catalunya**.

- **Vigencia y exactitud:** la frecuencia de actualización y la exactitud de cada capa dependen exclusivamente de su organismo emisor (por ejemplo, lecturas horarias de calidad del aire frente a revisiones periódicas de HUTs, obras, terrazas o el Mapa Estratégico de Ruido).
- **Datos desactualizados o inexactos:** si se detecta cualquier discrepancia, la corrección o actualización corresponde únicamente a la fuente oficial enlazada en cada tarjeta.
- **Idioma de campos oficiales:** los títulos libres de obras y los nombres oficiales de calles y barrios se muestran tal como los publica la fuente original.
- **Carácter orientativo:** el informe generado tiene finalidad informativa y no sustituye una verificación registral, técnica o administrativa oficial.

## Licencia

MIT · Proyecto abierto impulsado por **CREAWEBES**.
