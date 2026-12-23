export const DICTIONARIES = {
  ca: {
    skipToReport: 'Saltar a la radiografia',
    appTitle: 'Radar Vivienda BCN',
    appSubtitle: 'Radiografia oficial carrer a carrer abans de llogar o comprar a Barcelona',
    searchLabel: 'Cerca una adreça de Barcelona',
    searchPlaceholder: 'Ex: Carrer de Balmes 100, Barcelona',
    searchButton: 'Analitzar',
    geolocateBtn: 'La meva ubicació',
    sourcesBtn: 'Fonts i metodologia',
    printBtn: 'Exportar / Imprimir PDF',
    presetsLabel: 'Prova ràpida:',
    mapHint: 'Fes clic a qualsevol punt de Barcelona o cerca una adreça per veure la radiografia completa.',
    emptyTitle: 'Radiografia abans de signar',
    emptyBody:
      'Selecciona una adreça al cercador, tria un barri de mostra o fes clic directament sobre el mapa per consultar dades oficials en temps real sobre habitatges turístics, obres actives, qualitat de l’aire, Bicing i soroll.',
    pillarHuts: 'Pisos turístics legals (HUTs) a l’edifici i a 100 m',
    pillarCatastro: 'Fitxa de l’edifici (Cadastre): any de construcció, habitatges i ITE',
    pillarObras: 'Obres actives a 150 m i 300 m amb data prevista de fi',
    pillarAir: 'Qualitat de l’aire oficial (NO₂, PM₁₀, PM₂.₅ i O₃)',
    pillarBicing: 'Estacions Bicing en un radi de 250 m',
    pillarServices: 'Serveis essencials a peu: Metro/FGC, CAP i parcs',
    pillarNoise: 'Mapa estratègic de soroll i terrasses en 75 m',
    roadmapTitle: 'Pròximament · Roadmap obert',
    roadmapBadge: 'Pròxima versió · Gener',
    roadmapIntro: 'Projecte open-source en evolució activa. Properes millores previstes:',
    roadmapItemIncasol: 'Preu mitjà oficial del lloguer per barri (Incasòl / Generalitat)',
    roadmapItemCompare: 'Comparador visual de dues adreces cara a cara i enllaç compartible',
    roadmapItemIteBoe: 'Avaluació de certificats ITE i dades obertes del BOE',
    roadmapFooterPrefix: 'També disponible com a servidor MCP públic',
    roadmapGithubLink: 'Veure roadmap i proposar millores a GitHub →',
    loadingText: 'Creuant datasets oficials d’Open Data BCN...',
    footerData: 'Dades oficials:',
    footerCredit: 'Projecte obert i gratuït per CREAWEBES',
    modalTitle: 'Fonts oficials i metodologia',
    closeBtn: 'Tancar',
    modalIntro:
      'Totes les capes provenen de fonts públiques oficials sense claus privades ni seguiment d’usuaris. Si una font falla temporalment, la resta continua operativa amb avís transparent.',
    reportHeading: 'Radiografia urbana',
    coordsLabel: 'Coordenades',
    generatedLabel: 'Actualitzat',
    summaryHuts: 'Pisos turístics (100 m)',
    summaryObras: 'Obres (300 m)',
    summaryAir: 'Aire',
    summaryBicing: 'Bicing (250 m)',
    summaryNoise: 'Soroll nocturn',
    summaryTerraces: 'Terrasses (75 m)',
    cardHutsTitle: 'Pisos turístics legals (HUTs)',
    cardObrasTitle: 'Obres actives a la via pública',
    cardAirTitle: 'Qualitat de l’aire en temps real',
    cardBicingTitle: 'Mobilitat Bicing (radi 250 m)',
    cardServicesTitle: 'Serveis essencials a peu',
    nearestTransportLabel: 'Transport públic més proper',
    nearestHealthLabel: 'CAP / CUAP més proper',
    nearestParkLabel: 'Parc / Jardí més proper',
    walkMinShort: 'min',
    cardNoiseTitle: 'Entorn acústic (soroll urbà)',
    cardTerracesTitle: 'Terrasses a peu de carrer (≤ 75 m)',
    cardCatastroTitle: 'Fitxa de l’edifici (Cadastre)',
    yearBuiltLabel: 'Any de construcció / reforma',
    residentialUnitsLabel: 'Habitatges',
    commercialUnitsLabel: 'Locals / altres',
    avgAreaLabel: 'Superfície mitjana',
    builtAreaLabel: 'Superfície construïda',
    cadastralRefLabel: 'Ref. cadastral',
    primaryUseLabel: 'Ús principal',
    catastroSedeLink: 'Veure a la Seu del Cadastre',
    catastroNoBuilding: 'No s’ha detectat cap parcel·la edificada a menys de 35 m d’aquest punt.',
    hutsBuildingShare: 'Pisos turístics estimats (≤ 18 m):',
    yearsOldShort: 'anys',
    inBuilding: 'A la finca (≤ 18 m)',
    in100m: 'A 100 m',
    places100m: 'Places turístiques',
    barrioTotal: 'Total al barri',
    in150m: 'A 150 m',
    in300m: 'A 300 m',
    stationLabel: 'Estació més propera',
    bikes250m: 'Bicicletes disponibles',
    ebikes250m: 'Elèctriques',
    docks250m: 'Ancoratges lliures',
    dayNoise: 'Dia',
    nightNoise: 'Nit',
    ldenNoise: 'Índex Lden',
    nightlifeNoise: 'Oci nocturn',
    terraces75m: 'Terrasses (≤ 75 m)',
    tablesCount: 'Taules',
    chairsCount: 'Cadires',
    tablesChairs: 'Taules / cadires',
    sourceLabel: 'Font',
    noNearbyItems: 'Cap registre rellevant en el radi analitzat.',
    unavailableNotice: 'Capa temporalment no disponible des de la font oficial.',
    staleNotice: 'Dada servida des de memòria cau recent per incidència temporal en origen.',
    partialServicesNotice: 'Algunes subcapes de serveis no estan disponibles temporalment des d’Open Data BCN.',
    errorOutsideBcn: 'El punt seleccionat està fora del terme municipal de Barcelona.',
    errorSearchEmpty: 'Escriu almenys 2 caràcters o selecciona un punt al mapa.',
    errorGeoUnsupported: 'El navegador no permet obtenir la ubicació.',
    errorNetwork: 'No s’ha pogut completar la consulta ara mateix. Torna-ho a provar.',
    levels: {
      low: 'Pressió baixa',
      moderate: 'Moderat',
      high: 'Alt',
      very_high: 'Molt alt',
      none: 'Sense obres',
      good: 'Bona',
      poor: 'Desfavorable',
      quiet: 'Tranquil',
      noisy: 'Sorollós',
      very_noisy: 'Molt sorollós',
      unavailable: 'No disponible'
    },
    statusBadges: {
      ok: 'En línia',
      stale: 'Memòria cau',
      unavailable: 'No disponible'
    },
    obrasLevels: {
      none: 'Sense obres',
      low: 'Impacte baix',
      high: 'Impacte alt',
      unavailable: 'No disponible'
    },
    terraceLevels: {
      none: 'Sense terrasses',
      moderate: 'Activitat moderada',
      high: 'Alta concentració',
      unavailable: 'No disponible'
    },
    catastroBands: {
      new: 'Finca recent',
      mid: 'Edifici consolidat',
      ite_required: 'ITE obligatòria (≥ 45 anys)',
      unavailable: 'No disponible'
    },
    servicesLevels: {
      excellent: 'Accés excel·lent',
      good: 'Bon accés',
      moderate: 'Accés moderat',
      unavailable: 'No disponible'
    },
    serviceKinds: {
      metro: 'Metro',
      fgc: 'FGC',
      rodalies: 'Rodalies',
      tram: 'Tramvia',
      cap: 'CAP',
      cuap: 'CUAP',
      park: 'Parc'
    },
    printHeaderSub: 'Informe objectiu de carrer · Dades oficials Open Data BCN · CREAWEBES',
    legendPoint: 'Punt consultat',
    legendHut: 'Pis turístic (HUT)',
    legendObra: 'Obra activa',
    legendBicing: 'Estació Bicing',
    legendTerrace: 'Terrassa (≤ 75 m)',
    legendTransport: 'Transport',
    legendHealth: 'CAP / CUAP',
    legendParks: 'Parcs',
    showOnMapBtn: 'Mostrar al mapa',
    hideFromMapBtn: 'Ocultar del mapa',
    popupPoint: 'Punt consultat',
    popupHut: 'Pis turístic',
    popupObra: 'Obra activa',
    popupBicing: 'Estació Bicing',
    popupTerrace: 'Terrassa autoritzada',
    popupServiceTransport: 'Transport públic',
    popupServiceHealth: 'CAP / CUAP',
    popupServicePark: 'Parc / Jardí',
    bikesLabel: 'bicis',
    ebikesShort: 'elèct.',
    docksShort: 'anc.',
    docksLabel: 'ancoratges',
    tablesLabel: 'taules',
    chairsLabel: 'cadires',
    placesLabel: 'places',
    sourcePublishers: {
      huts: 'Open Data BCN — Ajuntament de Barcelona',
      obras: 'Open Data BCN — Ajuntament de Barcelona',
      airQuality: 'Open Data BCN — Xarxa de Vigilància i Previsió de la Contaminació Atmosfèrica',
      bicing: 'Bicing / Open Data BCN (GBFS)',
      noise: 'Open Data BCN — Mapa Estratègic de Soroll',
      terraces: 'Open Data BCN — Terrasses en Via Pública',
      catastro: 'Seu Electrònica del Cadastre — Ministeri d’Hisenda',
      services: 'Open Data BCN — Transport públic, Sanitat i Parcs',
      servicesTransport: 'Open Data BCN — Transports públics (Metro, FGC, Rodalies, Tramvia)',
      servicesHealth: 'Open Data BCN — Centres d’Atenció Primària i Urgències (CAP / CUAP)',
      servicesParks: 'Open Data BCN — Parcs i jardins de Barcelona'
    },
    footerCouncilLink: 'Open Data BCN — Ajuntament de Barcelona',
    footerDisclaimer:
      'Avís: aquesta aplicació és independent i no edita ni actualitza manualment cap dada; mostra automàticament registres públics de l’Ajuntament de Barcelona (Open Data BCN), Cadastre, Bicing i ICGC, la vigència dels quals depèn exclusivament de cada organisme.',
    modalDisclaimerTitle: 'Responsabilitat i vigència de les dades',
    modalDisclaimerBody:
      'Radar Vivienda BCN és un visor independent i no oficial. Les dades es consulten automàticament dels portals oficials sense intervenció ni edició manual per part de l’autor. Qualsevol desfasament, dada històrica (com el Mapa Estratègic de Soroll) o registre pendent de revisió depèn exclusivament de l’Ajuntament de Barcelona (Open Data BCN), Cadastre, Bicing o l’ICGC. Els noms de carrers i títols d’obres es mostren tal com els publica la font original. Aquest informe és orientatiu i no substitueix una verificació registral o administrativa.',
    reportDisclaimer:
      'Dades obtingudes automàticament de l’Ajuntament de Barcelona (Open Data BCN), Cadastre, Bicing i ICGC. Aquesta aplicació no edita ni actualitza manualment els registres; si detectes dades desactualitzades, la seva correcció depèn exclusivament de la font oficial indicada a cada bloc.'
  },
  es: {
    skipToReport: 'Saltar a la radiografía',
    appTitle: 'Radar Vivienda BCN',
    appSubtitle: 'Radiografía oficial calle por calle antes de alquilar o comprar en Barcelona',
    searchLabel: 'Busca una dirección de Barcelona',
    searchPlaceholder: 'Ej.: Carrer de Balmes 100, Barcelona',
    searchButton: 'Analizar',
    geolocateBtn: 'Mi ubicación',
    sourcesBtn: 'Fuentes y metodología',
    printBtn: 'Exportar / Imprimir PDF',
    presetsLabel: 'Prueba rápida:',
    mapHint: 'Haz clic en cualquier punto de Barcelona o busca una dirección para ver la radiografía completa.',
    emptyTitle: 'Radiografía antes de firmar',
    emptyBody:
      'Selecciona una dirección en el buscador, elige un barrio de muestra o haz clic directamente sobre el mapa para consultar datos oficiales en tiempo real sobre viviendas turísticas, obras activas, calidad del aire, Bicing y ruido.',
    pillarHuts: 'Pisos turísticos legales (HUTs) en el edificio y a 100 m',
    pillarCatastro: 'Ficha del edificio (Catastro): año de construcción, viviendas e ITE',
    pillarObras: 'Obras activas a 150 m y 300 m con fecha prevista de fin',
    pillarAir: 'Calidad del aire oficial (NO₂, PM₁₀, PM₂.₅ y O₃)',
    pillarBicing: 'Estaciones Bicing en un radio de 250 m',
    pillarServices: 'Servicios esenciales a pie: Metro/FGC, CAP y parques',
    pillarNoise: 'Mapa estratégico de ruido y terrazas en 75 m',
    roadmapTitle: 'Próximamente · Roadmap abierto',
    roadmapBadge: 'Próxima versión · Enero',
    roadmapIntro: 'Proyecto open-source en evolución activa. Próximas mejoras previstas:',
    roadmapItemIncasol: 'Precio medio oficial del alquiler por barrio (Incasòl / Generalitat)',
    roadmapItemCompare: 'Comparador visual de dos direcciones lado a lado y enlace compartible',
    roadmapItemIteBoe: 'Evaluación de certificados ITE y datos abiertos del BOE',
    roadmapFooterPrefix: 'También disponible como servidor MCP público',
    roadmapGithubLink: 'Ver roadmap y proponer mejoras en GitHub →',
    loadingText: 'Cruzando datasets oficiales de Open Data BCN...',
    footerData: 'Datos oficiales:',
    footerCredit: 'Proyecto abierto y gratuito por CREAWEBES',
    modalTitle: 'Fuentes oficiales y metodología',
    closeBtn: 'Cerrar',
    modalIntro:
      'Todas las capas proceden de fuentes públicas oficiales sin claves privadas ni seguimiento de usuarios. Si una fuente falla temporalmente, el resto continúa operativa con aviso transparente.',
    reportHeading: 'Radiografía urbana',
    coordsLabel: 'Coordenadas',
    generatedLabel: 'Actualizado',
    summaryHuts: 'Pisos turísticos (100 m)',
    summaryObras: 'Obras (300 m)',
    summaryAir: 'Aire',
    summaryBicing: 'Bicing (250 m)',
    summaryNoise: 'Ruido nocturno',
    summaryTerraces: 'Terrazas (75 m)',
    cardHutsTitle: 'Pisos turísticos legales (HUTs)',
    cardObrasTitle: 'Obras activas en la vía pública',
    cardAirTitle: 'Calidad del aire en tiempo real',
    cardBicingTitle: 'Movilidad Bicing (radio 250 m)',
    cardServicesTitle: 'Servicios esenciales a pie',
    nearestTransportLabel: 'Transporte público más cercano',
    nearestHealthLabel: 'CAP / CUAP más cercano',
    nearestParkLabel: 'Parque / Jardín más cercano',
    walkMinShort: 'min',
    cardNoiseTitle: 'Entorno acústico (ruido urbano)',
    cardTerracesTitle: 'Terrazas a pie de calle (≤ 75 m)',
    cardCatastroTitle: 'Ficha del edificio (Catastro)',
    yearBuiltLabel: 'Año de construcción / reforma',
    residentialUnitsLabel: 'Viviendas',
    commercialUnitsLabel: 'Locales / otros',
    avgAreaLabel: 'Superficie media',
    builtAreaLabel: 'Superficie construida',
    cadastralRefLabel: 'Ref. catastral',
    primaryUseLabel: 'Uso principal',
    catastroSedeLink: 'Ver en Sede del Catastro',
    catastroNoBuilding: 'No se ha detectado ninguna parcela edificada a menos de 35 m de este punto.',
    hutsBuildingShare: 'Pisos turísticos estimados (≤ 18 m):',
    yearsOldShort: 'años',
    inBuilding: 'En la finca (≤ 18 m)',
    in100m: 'A 100 m',
    places100m: 'Plazas turísticas',
    barrioTotal: 'Total en el barrio',
    in150m: 'A 150 m',
    in300m: 'A 300 m',
    stationLabel: 'Estación más cercana',
    bikes250m: 'Bicicletas disponibles',
    ebikes250m: 'Eléctricas',
    docks250m: 'Anclajes libres',
    dayNoise: 'Día',
    nightNoise: 'Noche',
    ldenNoise: 'Índice Lden',
    nightlifeNoise: 'Ocio nocturno',
    terraces75m: 'Terrazas (≤ 75 m)',
    tablesCount: 'Mesas',
    chairsCount: 'Sillas',
    tablesChairs: 'Mesas / sillas',
    sourceLabel: 'Fuente',
    noNearbyItems: 'Ningún registro relevante en el radio analizado.',
    unavailableNotice: 'Capa temporalmente no disponible desde la fuente oficial.',
    staleNotice: 'Dato servido desde caché reciente por incidencia temporal en origen.',
    partialServicesNotice: 'Algunas subcapas de servicios no están disponibles temporalmente desde Open Data BCN.',
    errorOutsideBcn: 'El punto seleccionado está fuera del término municipal de Barcelona.',
    errorSearchEmpty: 'Escribe al menos 2 caracteres o selecciona un punto en el mapa.',
    errorGeoUnsupported: 'El navegador no permite obtener la ubicación.',
    errorNetwork: 'No se ha podido completar la consulta en este momento. Inténtalo de nuevo.',
    levels: {
      low: 'Presión baja',
      moderate: 'Moderado',
      high: 'Alto',
      very_high: 'Muy alto',
      none: 'Sin obras',
      good: 'Buena',
      poor: 'Desfavorable',
      quiet: 'Tranquilo',
      noisy: 'Ruidoso',
      very_noisy: 'Muy ruidoso',
      unavailable: 'No disponible'
    },
    statusBadges: {
      ok: 'En línea',
      stale: 'Caché',
      unavailable: 'No disponible'
    },
    obrasLevels: {
      none: 'Sin obras',
      low: 'Impacto bajo',
      high: 'Impacto alto',
      unavailable: 'No disponible'
    },
    terraceLevels: {
      none: 'Sin terrazas',
      moderate: 'Actividad moderada',
      high: 'Alta concentración',
      unavailable: 'No disponible'
    },
    catastroBands: {
      new: 'Finca reciente',
      mid: 'Edificio consolidado',
      ite_required: 'ITE obligatoria (≥ 45 años)',
      unavailable: 'No disponible'
    },
    servicesLevels: {
      excellent: 'Acceso excelente',
      good: 'Buen acceso',
      moderate: 'Acceso moderado',
      unavailable: 'No disponible'
    },
    serviceKinds: {
      metro: 'Metro',
      fgc: 'FGC',
      rodalies: 'Rodalies',
      tram: 'Tranvía',
      cap: 'CAP',
      cuap: 'CUAP',
      park: 'Parque'
    },
    printHeaderSub: 'Informe objetivo de calle · Datos oficiales Open Data BCN · CREAWEBES',
    legendPoint: 'Punto consultado',
    legendHut: 'Piso turístico (HUT)',
    legendObra: 'Obra activa',
    legendBicing: 'Estación Bicing',
    legendTerrace: 'Terraza (≤ 75 m)',
    legendTransport: 'Transporte',
    legendHealth: 'CAP / CUAP',
    legendParks: 'Parques',
    showOnMapBtn: 'Mostrar en el mapa',
    hideFromMapBtn: 'Ocultar del mapa',
    popupPoint: 'Punto consultado',
    popupHut: 'Piso turístico',
    popupObra: 'Obra activa',
    popupBicing: 'Estación Bicing',
    popupTerrace: 'Terraza autorizada',
    popupServiceTransport: 'Transporte público',
    popupServiceHealth: 'CAP / CUAP',
    popupServicePark: 'Parque / Jardín',
    bikesLabel: 'bicis',
    ebikesShort: 'eléct.',
    docksShort: 'anc.',
    docksLabel: 'anclajes',
    tablesLabel: 'mesas',
    chairsLabel: 'sillas',
    placesLabel: 'plazas',
    sourcePublishers: {
      huts: 'Open Data BCN — Ayuntamiento de Barcelona',
      obras: 'Open Data BCN — Ayuntamiento de Barcelona',
      airQuality: 'Open Data BCN — Red de Vigilancia y Previsión de la Contaminación Atmosférica',
      bicing: 'Bicing / Open Data BCN (GBFS)',
      noise: 'Open Data BCN — Mapa Estratégico de Ruido',
      terraces: 'Open Data BCN — Terrazas en la Vía Pública',
      catastro: 'Sede Electrónica del Catastro — Ministerio de Hacienda',
      services: 'Open Data BCN — Transporte público, Sanidad y Parques',
      servicesTransport: 'Open Data BCN — Transporte público (Metro, FGC, Rodalies, Tranvía)',
      servicesHealth: 'Open Data BCN — Centros de Atención Primaria y Urgencias (CAP / CUAP)',
      servicesParks: 'Open Data BCN — Parques y jardines de Barcelona'
    },
    footerCouncilLink: 'Open Data BCN — Ayuntamiento de Barcelona',
    footerDisclaimer:
      'Aviso: esta aplicación es independiente y no edita ni actualiza manualmente ningún dato; muestra automáticamente registros públicos del Ayuntamiento de Barcelona (Open Data BCN), Catastro, Bicing e ICGC, cuya vigencia depende exclusivamente de cada organismo.',
    modalDisclaimerTitle: 'Responsabilidad y vigencia de los datos',
    modalDisclaimerBody:
      'Radar Vivienda BCN es un visor independiente y no oficial. Los datos se consultan automáticamente desde los portales oficiales sin intervención ni edición manual por parte del autor. Cualquier desfase, dato histórico (como el Mapa Estratégico de Ruido) o registro pendiente de revisión depende exclusivamente del Ayuntamiento de Barcelona (Open Data BCN), Catastro, Bicing o el ICGC. Los nombres de calles y títulos de obras se muestran tal como los publica la fuente original. Este informe es orientativo y no sustituye una verificación registral o administrativa.',
    reportDisclaimer:
      'Datos obtenidos automáticamente del Ayuntamiento de Barcelona (Open Data BCN), Catastro, Bicing e ICGC. Esta aplicación no edita ni actualiza manualmente los registros; si se detecta información desactualizada, su corrección depende exclusivamente de la fuente oficial indicada en cada bloque.'
  }
};

const OBRA_STATUS_ES = {
  'en execució': 'En ejecución',
  'en execucio': 'En ejecución',
  aturada: 'Detenida',
  finalitzada: 'Finalizada'
};

export function translateObraStatus(status, lang) {
  if (!status || lang !== 'es') {
    return status || '';
  }
  return OBRA_STATUS_ES[String(status).trim().toLowerCase()] || status;
}

export function getPublisherName(lang, key, fallback) {
  const dict = DICTIONARIES[lang] || DICTIONARIES.ca;
  return dict.sourcePublishers?.[key] || fallback || '';
}

export function t(lang, key) {
  const dict = DICTIONARIES[lang] || DICTIONARIES.ca;
  return dict[key] ?? DICTIONARIES.ca[key] ?? key;
}

export function applyStaticTranslations(lang) {
  const dict = DICTIONARIES[lang] || DICTIONARIES.ca;
  document.documentElement.lang = lang === 'es' ? 'es' : 'ca';

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key]) {
      el.textContent = dict[key];
    }
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key && dict[key]) {
      el.setAttribute('placeholder', dict[key]);
    }
  }
}
