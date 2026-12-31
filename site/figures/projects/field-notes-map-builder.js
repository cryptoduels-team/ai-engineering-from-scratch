window.AIFSProjectFigures.register("pj-field-notes-map-builder-1", {
  title: "Importa coordenadas, timestamps y evidencia",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Mantén cada ubicación y su evidencia original como una observación independiente.",
    },
    {
      label: "Calcular",
      detail: "importObservations(value: unknown): Observation[]",
    },
    {
      label: "Inspeccionar resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo didáctico calculado original. Los artefactos exportados reales vienen de la implementación TypeScript.",
  lab: {
    controls: [
      { key: "lon", label: "Longitud", type: "number", value: 77.59 },
      { key: "lat", label: "Latitud", type: "number", value: 12.97 },
    ],
    calculate(v) {
      const ok = Math.abs(v.lon) <= 180 && Math.abs(v.lat) <= 90;
      return {
        summary: ok
          ? "Coordenadas WGS84 válidas."
          : "Rechaza la ubicación fuera de rango.",
        columns: ["Arreglo de coordenadas GeoJSON"],
        rows: [[JSON.stringify([v.lon, v.lat])]],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-field-notes-map-builder-2", {
  title: "Calcula distancias y explica grupos cercanos",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Agrupar registros cercanos usando una regla de distancia reproducible y evidencia pairwise retenida.",
    },
    {
      label: "Calcular",
      detail:
        "distanceMeters(a,b): number; groupNearby(items:Observation[],radiusMeters:number):Groups",
    },
    {
      label: "Inspeccionar resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo didáctico calculado original. Los artefactos exportados reales vienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "delta",
        label: "Separación de longitud en el ecuador (grados)",
        type: "range",
        value: 0.001,
        min: 0,
        max: 0.01,
        step: 0.0001,
      },
      {
        key: "radius",
        label: "Radio de agrupación (metros)",
        type: "range",
        value: 120,
        min: 0,
        max: 1200,
        step: 10,
      },
    ],
    calculate(v) {
      const d = ((6371008.8 * Math.PI) / 180) * v.delta;
      return {
        summary:
          d <= v.radius
            ? "Añade una arista cercana."
            : "Mantén estos puntos desconectados.",
        metrics: [
          { label: "Distancia", value: d.toFixed(2) + " m" },
          { label: "Radio", value: v.radius + " m" },
        ],
        bars: [
          { label: "Distancia", value: d, max: 1200 },
          { label: "Umbral", value: v.radius, max: 1200 },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-field-notes-map-builder-3", {
  title: "Revisa grupos sin fusionar observaciones",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Permite a los revisores dividir un grupo calculado sin borrar ninguna observación.",
    },
    {
      label: "Calcular",
      detail:
        "reviewGroups(groups:Groups,value?:unknown):{schemaVersion:1;groups;decisions}",
    },
    {
      label: "Inspeccionar resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo didáctico calculado original. Los artefactos exportados reales vienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "members",
        label: "Miembros del componente",
        type: "range",
        value: 3,
        min: 1,
        max: 10,
        step: 1,
      },
      { key: "split", label: "Mantener separados", type: "checkbox", value: true },
    ],
    calculate(v) {
      return {
        summary: "Los cambios de revisión modifican grupos sin borrar evidencia.",
        metrics: [
          { label: "Grupos exportados", value: v.split ? v.members : 1 },
          { label: "Observaciones originales", value: v.members },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-field-notes-map-builder-4", {
  title: "Exporta GeoJSON y un reporte de mapa portable",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Produce un artefacto de intercambio de mapeo y un mapa offline revisable.",
    },
    {
      label: "Calcular",
      detail:
        "exportGeoJSON(items:Observation[],review):{type:string;features:any[]}; renderMap(items,groups,review):string",
    },
    {
      label: "Inspeccionar resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo didáctico calculado original. Los artefactos exportados reales vienen de la implementación TypeScript.",
  lab: {
    controls: [
      { key: "lon", label: "Longitud", type: "number", value: -179.999 },
      {
        key: "origin",
        label: "Longitud de la primera observación",
        type: "number",
        value: 179.999,
      },
    ],
    calculate(v) {
      const x = v.origin + ((v.lon - v.origin + 540) % 360) - 180;
      return {
        summary:
          "Desenvuelve alrededor del primer punto para la vista esquemática; conserva las coordenadas GeoJSON originales.",
        metrics: [
          { label: "Longitud de display", value: x.toFixed(3) },
          { label: "Longitud de exportación", value: v.lon },
        ],
      };
    },
  },
});
