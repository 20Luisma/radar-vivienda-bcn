# ADR-002: Integración de la Sede Electrónica del Catastro

## Contexto
Radar Vivienda BCN ofrecía datos de entorno (HUTs, obras, aire, Bicing, ruido y terrazas) a nivel de calle o radio, pero carecía de información objetiva de la finca exacta (año real de construcción, obligación orientativa de ITE en Catalunya a partir de 45 años, total de viviendas frente a locales, superficie construida y porcentaje de pisos turísticos sobre el total de viviendas del edificio).

## Decisión
- Consumir directamente los servicios públicos JSON de la **Sede Electrónica del Catastro** (`ovc.catastro.meh.es`), gratuitos y sin claves de API:
  1. `Consulta_RCCOOR_Distancia` (búsqueda de parcela más cercana en un radio máximo de `35 m`).
  2. `Consulta_DNPRC` (soportando tanto edificios en división horizontal `lrcdnp.rcdnp` como parcelas únicas `bico`).
- No exponer ni solicitar datos protegidos (propietarios, valor catastral ni referencias fiscales privadas).
- Cachear en disco durante **30 días** por celda de coordenada redondeada (`~11 m`), y 24 h para coordenadas sin parcela edificada, con timeout de `7 s` y degradación silenciosa (`stale` / `unavailable`) para no penalizar el resto de capas si el Catastro responde lento.
- Cruzar en `src/domain/catastro.ts` el número de HUTs en la finca (`≤ 18 m`) con el número de viviendas residenciales de Catastro para mostrar el porcentaje estimado de viviendas turísticas del edificio.

## Consecuencias
- **Positivas:** enriquecimiento clave para compradores e inquilinos con 0 dependencias nuevas, 0 costes y total privacidad.
- **Limitaciones:** el cruce `HUTs / viviendas` depende de la precisión de coordenadas del registro de HUTs frente al centroide de parcela catastral; los datos de antigüedad y uso dependen exclusivamente de la Sede Electrónica del Catastro.
