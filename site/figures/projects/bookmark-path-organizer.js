window.AIFSProjectFigures.register("pj-bookmark-path-organizer-1", {
  title: "Importa marcadores con su jerarquía original",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Achata un árbol de carpetas conservando las URLs originales y toda carpeta ancestro.",
    },
    { label: "Calcular", detail: "importBookmarks(input: unknown): Bookmark[]" },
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
        key: "folder",
        label: "Ruta ancestro",
        type: "text",
        value: "Mapas/Fundamentos",
      },
      {
        key: "title",
        label: "Título del marcador",
        type: "text",
        value: "Coordenadas",
      },
    ],
    calculate(v) {
      const p = v.folder.split("/").filter(Boolean);
      return {
        summary: "El achatado retiene cada ancestro.",
        metrics: [{ label: "Profundidad", value: p.length }],
        columns: ["Campo", "Valor"],
        rows: [
          ["title", v.title],
          ["folders", JSON.stringify(p)],
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-bookmark-path-organizer-2", {
  title: "Normaliza enlaces y explica grupos de duplicados",
  steps: [
    {
      label: "Leer la evidencia",
      detail: "Explica exactamente por qué dos enlaces guardados apuntan al mismo documento.",
    },
    {
      label: "Calcular",
      detail:
        "normalizeURL(value: string): string; groupDuplicates(items: Bookmark[]): Group[]",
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
        key: "url",
        label: "URL guardada",
        type: "text",
        value: "https://EXAMPLE.invalid:443/maps#intro",
      },
    ],
    calculate(v) {
      try {
        const u = new URL(v.url);
        if (
          !["http:", "https:"].includes(u.protocol) ||
          u.username ||
          u.password
        )
          throw Error();
        u.hash = "";
        return {
          summary:
            "Solo se descarta el fragmento más allá de la normalización del parser de URL.",
          columns: ["Original", "Clave de grupo"],
          rows: [[v.url, u.href]],
        };
      } catch {
        return { summary: "Rechaza esta URL." };
      }
    },
  },
});

window.AIFSProjectFigures.register("pj-bookmark-path-organizer-3", {
  title: "Rankea temas y arma una ruta de lectura",
  steps: [
    {
      label: "Leer la evidencia",
      detail: "Rankea una colección de lectura con evidencia visible de palabras clave.",
    },
    {
      label: "Calcular",
      detail:
        "readingPath(groups: Group[], topics: Record<string,string[]>): Reading[]",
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
      { key: "title", label: "Título", type: "text", value: "Fundamentos del mapa" },
      {
        key: "notes",
        label: "Notas",
        type: "text",
        value: "Lee este mapa primero",
      },
    ],
    calculate(v) {
      const has = (s) =>
        (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).includes("mapa");
      const a = has(v.title) ? 3 : 0,
        b = has(v.notes) ? 1 : 0;
      return {
        summary: "Palabra clave del tema: mapa",
        metrics: [{ label: "Puntuación", value: a + b }],
        bars: [
          { label: "Título", value: a, max: 4 },
          { label: "Notas", value: b, max: 4 },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-bookmark-path-organizer-4", {
  title: "Exporta una colección editable y un archivo de progreso",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Lleva el orden de lectura y el completado entre una revisión del navegador y el siguiente comando.",
    },
    {
      label: "Calcular",
      detail:
        "applyProgress(items: Reading[], value?: unknown): {items: Reading[]; progress: Progress}; renderCollection(items: Reading[], progress: Progress): string",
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
        key: "completed",
        label: "IDs completados (separados por coma)",
        type: "text",
        value: "a,b",
      },
    ],
    calculate(v) {
      const ids = v.completed
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        ok =
          new Set(ids).size === ids.length &&
          ids.every((x) => ["a", "b", "c"].includes(x));
      return {
        summary: ok ? "Progreso aceptado." : "Rechaza IDs desconocidos o duplicados.",
        metrics: [
          { label: "Completados", value: ok ? ids.length : 0 },
          { label: "Restantes", value: ok ? 3 - ids.length : 3 },
        ],
      };
    },
  },
});
