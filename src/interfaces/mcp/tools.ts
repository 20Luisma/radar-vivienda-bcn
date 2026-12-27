export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
  };
}

export const MCP_SERVER_INFO = {
  name: 'radar-vivienda-bcn',
  title: 'Radar Vivienda BCN MCP',
  version: '1.1.0'
} as const;

export const MCP_SUPPORTED_PROTOCOLS = ['2025-03-26', '2024-11-05'] as const;

export const MCP_DISCLAIMER =
  'Visor independiente y no oficial. Los datos se consultan automáticamente del Ayuntamiento de Barcelona (Open Data BCN y Portal Barcelona Dades), la Sede Electrónica del Catastro, el ICAEN e INCASÒL (Generalitat de Catalunya), Bicing (GBFS) e ICGC Catalunya sin edición manual. La vigencia depende exclusivamente de cada organismo oficial; el informe es orientativo y no sustituye el índice legal de referencia de alquiler.';

export const MCP_INSTRUCTIONS =
  'Servidor MCP público, gratuito y de solo lectura para analizar calles y edificios de Barcelona antes de alquilar o comprar vivienda. Cita siempre las fuentes oficiales devueltas en cada respuesta e incluye el aviso de vigencia de datos.';

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true
} as const;

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'buscar_direcciones_barcelona',
    title: 'Buscar direcciones en Barcelona',
    description:
      'Autocompletado geocodificado oficial (ICGC Catalunya) filtrado estrictamente al término municipal de Barcelona.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          minLength: 2,
          maxLength: 120,
          description: 'Dirección parcial o nombre de calle en Barcelona (ej.: "Carrer de Balmes 100").'
        }
      },
      required: ['query'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'analizar_coordenadas_barcelona',
    title: 'Analizar coordenadas en Barcelona',
    description:
      'Devuelve la radiografía urbana oficial por coordenadas (Catastro/ITE, eficiencia energética A–G del ICAEN, precio medio oficial del alquiler por barrio de INCASÒL, % HUTs en finca, HUTs 100 m, obras activas, aire, Bicing 250 m, servicios esenciales a pie — Metro/FGC, CAP y parques —, ruido y terrazas 75 m).',
    inputSchema: {
      type: 'object',
      properties: {
        lat: {
          type: 'number',
          minimum: 41.315,
          maximum: 41.475,
          description: 'Latitud WGS84 dentro de Barcelona.'
        },
        lng: {
          type: 'number',
          minimum: 2.05,
          maximum: 2.235,
          description: 'Longitud WGS84 dentro de Barcelona.'
        }
      },
      required: ['lat', 'lng'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'analizar_direccion_barcelona',
    title: 'Analizar dirección en Barcelona',
    description:
      'Geocodifica una dirección de Barcelona y devuelve la radiografía urbana completa (Catastro, eficiencia energética A–G del ICAEN, precio medio oficial del alquiler por barrio de INCASÒL, HUTs, obras, aire, Bicing, servicios esenciales a pie — Metro/FGC, CAP y parques —, ruido y terrazas) con atribución de fuentes.',
    inputSchema: {
      type: 'object',
      properties: {
        direccion: {
          type: 'string',
          minLength: 2,
          maxLength: 120,
          description: 'Dirección en Barcelona (ej.: "Carrer de la Diputació 160").'
        }
      },
      required: ['direccion'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'comparar_viviendas_barcelona',
    title: 'Comparar dos viviendas en Barcelona',
    description:
      'Compara lado a lado dos direcciones candidatas de Barcelona (año de construcción, ITE, eficiencia energética A–G del ICAEN, precio medio oficial del alquiler por barrio de INCASÒL, % HUTs en finca, HUTs a 100 m, obras a 300 m, aire, Bicing, servicios esenciales cercanos, ruido nocturno y terrazas).',
    inputSchema: {
      type: 'object',
      properties: {
        direccion_a: {
          type: 'string',
          minLength: 2,
          maxLength: 120,
          description: 'Primera dirección candidata en Barcelona.'
        },
        direccion_b: {
          type: 'string',
          minLength: 2,
          maxLength: 120,
          description: 'Segunda dirección candidata en Barcelona.'
        }
      },
      required: ['direccion_a', 'direccion_b'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  }
];
