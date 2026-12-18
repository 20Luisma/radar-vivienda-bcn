# ADR-001: Arquitectura Inicial de Radar Vivienda BCN

- **Estado:** Aceptado
- **Fecha:** 2026-12-17

## Contexto
Se requiere construir una aplicación web pública, open-source y gratuita que cruce múltiples datasets abiertos del Ayuntamiento de Barcelona (**Open Data BCN**) para mostrar en segundos la radiografía real de una dirección antes de alquilar o comprar vivienda (pisos turísticos HUTs, obras activas, calidad del aire en tiempo real, Bicing cercano y ruido). La aplicación se desplegará en un VPS compartido, por lo que debe consumir pocos recursos, no depender de bases de datos pesadas ni API keys pagas, y resistir caídas temporales de los portales públicos.

## Decisión
1. **Stack Node.js 22 LTS + TypeScript (`strict`) + `node:http` nativo:** minimiza dependencias, facilita el análisis estático (`tsc --noEmit`) y mantiene consistencia con el ecosistema de proyectos existentes (`itv-calidad`, `pulso-ine-mcp`).
2. **Caché JSON en disco (`storage/.cache/`) con TTL por dataset:** evita saturar las APIs de Open Data BCN, garantiza respuestas sub-100 ms al usuario y permite degradación elegante si una fuente externa falla temporalmente.
3. **Clean Architecture ligera (`domain` / `application` / `infrastructure` / `interfaces`):** los cálculos geoespaciales (distancias Haversine, agregaciones por radio y scoring transparente) residen en `src/domain/` sin dependencias de red ni disco, permitiendo tests unitarios rápidos y aislados (`>= 75%` cobertura).
4. **Frontend desacoplado en `public/` con Leaflet + OpenStreetMap y toggle `CA / ES`:** cero coste de mapas, cumplimiento WCAG 2.1 AA y CSP estricta sin scripts ni estilos inline.
5. **Calidad pre-push (ITV 7/7 + CI):** todo cambio se valida con `tsc --noEmit`, Vitest con cobertura, Playwright E2E, `npm audit` y `.githooks/pre-push`.

## Consecuencias
- **Positivas:** coste operativo $0, despliegue trivial en VPS sin motor SQL, alta velocidad de respuesta y 100% reproducible en local desde un clon limpio.
- **Trade-offs:** los datasets geoespaciales grandes (p. ej. HUTs u obras) se cargan en memoria/disco por proceso; si en el futuro se añaden capas poligonales muy pesadas (como mapas de ruido completos), se podrá evaluar indexación espacial en archivo estático o SQLite/Spatialite sin cambiar los contratos de `src/domain/`.
