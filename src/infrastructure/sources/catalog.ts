export const OFFICIAL_URLS = {
  hutsCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/c748799e-1079-44b1-9e60-88d936a3fe70/resource/b32fa7f6-d464-403b-8a02-0292a64883bf/download',
  obrasJson:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/fd9f355f-2160-4f89-96a1-6ece3924e3bd/resource/089bcf9e-140e-4ea3-bf93-03c6260ba0f5/download',
  airStationsCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/4dff88b1-151b-48db-91c2-45007cd5d07a/resource/7de4c08f-5962-4d4d-9dca-e10badffbffd/download',
  airDetailCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/0582a266-ea06-4cc5-a219-913b22484e40/resource/c2032e7c-10ee-4c69-84d3-9e8caf9ca97a/download',
  bicingInfoGbfs:
    'https://barcelona.publicbikesystem.net/customer/ube/gbfs/v1/en/station_information',
  bicingStatusGbfs:
    'https://barcelona.publicbikesystem.net/customer/ube/gbfs/v1/en/station_status',
  bicingCitybikesFallback: 'https://api.citybik.es/v2/networks/bicing',
  terracesCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/9cefbfa2-bcdf-44a0-b63a-372b48f9da93/resource/ca298802-c798-4750-b078-021af11ce46b/download',
  noiseTramerCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/34fb5caa-d1bb-40ae-b0f4-d5ea531555ae/resource/3ef70228-789c-47f7-8712-d3789b01a82e/download/2017_tramer_mapa_estrategic_soroll_bcn.csv',
  transportsCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/e0c34739-823f-470d-8045-e10f28e80f2d/resource/e07dec0d-4aeb-40f3-b987-e1f35e088ce2/download',
  healthCentersCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/b959dce3-4862-4697-a158-63f8b15ed4f3/resource/9e135848-eb0a-4bc5-8e60-de558213b3ed/download',
  parksCsv:
    'https://opendata-ajuntament.barcelona.cat/data/dataset/5d43ed16-f93a-442f-8853-4bf2191b2d39/resource/b64d32a8-aea5-47a8-9826-479b211f5d46/download',
  icgcGeocoder: 'https://eines.icgc.cat/geocodificador/autocompletar',
  cartociudadCandidates: 'https://www.cartociudad.es/geocoder/api/geocoder/candidates',
  nominatimSearch: 'https://nominatim.openstreetmap.org/search',
  catastroRcCoorDist:
    'https://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCoordenadas.svc/json/Consulta_RCCOOR_Distancia',
  catastroDnprc:
    'https://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc/json/Consulta_DNPRC',
  icaenEnergyJson: 'https://analisi.transparenciacatalunya.cat/resource/j6ii-t3w2.json',
  bcnDadesCredentials:
    'https://portaldades.ajuntament.barcelona.cat/portal/config/apimanagerconsumercredentials.json',
  rentMonthlyCsv:
    'https://portaldades.ajuntament.barcelona.cat/services/backend/rest/statistic/export?id=b37xv8wcjh&fileformat=CSV',
  rentPerM2Csv:
    'https://portaldades.ajuntament.barcelona.cat/services/backend/rest/statistic/export?id=5ibudgqbrb&fileformat=CSV',
  rentContractsCsv:
    'https://portaldades.ajuntament.barcelona.cat/services/backend/rest/statistic/export?id=7i0g4usm60&fileformat=CSV'
} as const;

export const SOURCE_META = {
  huts: {
    publisher: 'Open Data BCN — Ajuntament de Barcelona',
    datasetUrl: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/habitatges-us-turistic'
  },
  obras: {
    publisher: 'Open Data BCN — Ajuntament de Barcelona',
    datasetUrl: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/obres'
  },
  airQuality: {
    publisher: 'Open Data BCN — Xarxa de Vigilància i Previsió de la Contaminació Atmosfèrica',
    datasetUrl: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/qualitat-aire-detall-bcn'
  },
  bicing: {
    publisher: 'Bicing / Open Data BCN (GBFS)',
    datasetUrl: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/estat-estacions-bicing'
  },
  noiseTerraces: {
    publisher: 'Open Data BCN — Mapa Estratègic de Soroll i Terrasses',
    datasetUrl: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/tramer-mapa-estrategic-soroll'
  },
  catastro: {
    publisher: 'Sede Electrónica del Catastro — Ministerio de Hacienda',
    datasetUrl: 'https://www.sedecatastro.gob.es/'
  },
  services: {
    publisher: 'Open Data BCN — Transport públic, Sanitat i Parcs',
    datasetUrl: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/transports',
    extraDatasets: [
      {
        key: 'servicesTransport',
        url: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/transports'
      },
      {
        key: 'servicesHealth',
        url: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/sanitat-hospitals-atencio-primaria'
      },
      {
        key: 'servicesParks',
        url: 'https://opendata-ajuntament.barcelona.cat/data/ca/dataset/culturailleure-parcsjardins'
      }
    ]
  },
  energy: {
    publisher: 'ICAEN — Generalitat de Catalunya (Certificats d’eficiència energètica)',
    datasetUrl: 'https://analisi.transparenciacatalunya.cat/d/j6ii-t3w2'
  },
  rent: {
    publisher: 'INCASÒL (Generalitat de Catalunya) · Portal Barcelona Dades (CC BY 4.0)',
    datasetUrl: 'https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/b37xv8wcjh',
    extraDatasets: [
      {
        key: 'rentMonthly',
        url: 'https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/b37xv8wcjh'
      },
      {
        key: 'rentPerM2',
        url: 'https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/5ibudgqbrb'
      },
      {
        key: 'rentContracts',
        url: 'https://portaldades.ajuntament.barcelona.cat/ca/estadistiques/7i0g4usm60'
      }
    ]
  }
} as const;
