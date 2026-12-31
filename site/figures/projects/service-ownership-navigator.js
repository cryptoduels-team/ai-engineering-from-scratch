window.AIFSProjectFigures.register("pj-service-ownership-navigator-1", {
  title: "Carga metadatos de servicio y reglas de propiedad",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Conserva las posiciones de origen mientras combinas metadatos de servicio y reglas del repositorio.",
    },
    {
      label: "Calcular",
      detail:
        "parseOwnershipRules(text:string,source?:string):Rule[]; loadCatalog(value:unknown):Catalog",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "line",
        label: "Regla de propiedad",
        type: "text",
        value: "/services/images/ @team/media @team/oncall",
      },
    ],
    calculate(v) {
      const p = v.line.trim().split(/\s+/);
      return {
        summary: "Retén la regla por separado de la propiedad del catálogo.",
        columns: ["Patrón", "Propietarios"],
        rows: [[p[0], p.slice(1).join(", ")]],
        metrics: [{ label: "Conteo de propietarios", value: Math.max(0, p.length - 1) }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-service-ownership-navigator-2", {
  title: "Resuelve rutas y evidencia de propiedad en conflicto",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Resuelve un archivo concreto usando precedencia determinista de reglas y expón el desacuerdo.",
    },
    {
      label: "Calcular",
      detail:
        "matchesRule(pattern:string,path:string):boolean; resolveOwnership(catalog:Catalog,path:string):Ownership",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "specific",
        label: "Regla de cache específica presente",
        type: "checkbox",
        value: true,
      },
    ],
    calculate(v) {
      return {
        summary:
          "Gana la última regla que coincide; el desacuerdo anterior sigue siendo evidencia.",
        columns: ["Regla", "Propietarios", "Efectiva"],
        rows: [
          ["/services/", "@platform", "no"],
          ["/services/images/", "@media", v.specific ? "no" : "sí"],
          ...(v.specific
            ? [["/services/images/cache/**", "@cache", "sí"]]
            : []),
        ],
        metrics: [{ label: "Reglas que coinciden", value: v.specific ? 3 : 2 }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-service-ownership-navigator-3", {
  title: "Comprueba referencias del runbook local",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Comprueba que un handoff apunte a un runbook suministrado y a referencias locales resolvibles.",
    },
    {
      label: "Calcular",
      detail:
        "checkRunbook(catalog:Catalog,service:Service):{path,exists,headings,links,issues}",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "linked",
        label: "Enlaces locales declarados",
        type: "range",
        value: 4,
        min: 0,
        max: 10,
        step: 1,
      },
      {
        key: "available",
        label: "Archivos enlazados disponibles",
        type: "range",
        value: 3,
        min: 0,
        max: 10,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary: "Solo los archivos locales suministrados cuentan como evidencia comprobada.",
        metrics: [
          { label: "Resueltos", value: Math.min(v.linked, v.available) },
          { label: "Faltantes", value: Math.max(0, v.linked - v.available) },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-service-ownership-navigator-4", {
  title: "Exporta un directorio buscable y un paquete de handoff citado",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Exporta un handoff local con cada respuesta de propiedad enlazada a evidencia.",
    },
    {
      label: "Calcular",
      detail:
        "handoffPacket(catalog:Catalog,path:string):{schemaVersion:1,ownership,runbook,dependencies}; renderDirectory(catalog,packet):string",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "path",
        label: "Archivo solicitado",
        type: "text",
        value: "services/images/cache/store.ts",
      },
    ],
    calculate(v) {
      const found =
        v.path === "services/images" || v.path.startsWith("services/images/");
      return {
        summary: found
          ? "Incluye la evidencia del catálogo del servicio de imágenes."
          : "Sin coincidencia de root del servicio de imágenes.",
        columns: ["Campo de búsqueda", "Valor"],
        rows: [
          ["Ruta", v.path],
          ["Servicio", found ? "images" : "sin resolver"],
          ["Fuente de evidencia", found ? "catalog.json" : "ninguna"],
        ],
      };
    },
  },
});
