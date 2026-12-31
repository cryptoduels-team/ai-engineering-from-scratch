window.AIFSProjectFigures.register("pj-glossary-hovercard-publisher-1", {
  title: "Valida términos, alias y definiciones originales",
  steps: [
    {
      label: "Leer la evidencia",
      detail: "Construye un diccionario revisado con identidades de frase inequívocas.",
    },
    { label: "Calcular", detail: "validateGlossary(value: unknown): Term[]" },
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
        key: "term",
        label: "Término canónico",
        type: "text",
        value: "escala del mapa",
      },
      {
        key: "alias",
        label: "Alias propuesto",
        type: "text",
        value: "ESCALA DEL MAPA",
      },
    ],
    calculate(v) {
      const same = v.term.toLowerCase() === v.alias.toLowerCase();
      return {
        summary: same
          ? "Rechaza la frase duplicada."
          : "Dos frases se mapean a una identidad de término.",
        metrics: [{ label: "Frases distintas", value: same ? 1 : 2 }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-glossary-hovercard-publisher-2", {
  title: "Empareja frases dentro de nodos de texto elegibles",
  steps: [
    {
      label: "Leer la evidencia",
      detail: "Localiza la frase elegible más larga en cada límite de palabra.",
    },
    {
      label: "Calcular",
      detail: "matchTerms(text: string, terms: Term[]): Match[]",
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
        key: "text",
        label: "Texto a escanear",
        type: "text",
        value: "Escala del mapa luego mapa",
      },
    ],
    calculate(v) {
      const hits = [...v.text.matchAll(/\b(escala del mapa|mapa)\b/gi)].map((x) => [
        x[0],
        x.index,
        x.index + x[0].length,
      ]);
      return {
        summary: "La frase más larga viene primero en el matcher.",
        columns: ["Frase", "Inicio", "Fin"],
        rows: hits,
        metrics: [{ label: "Matches", value: hits.length }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-glossary-hovercard-publisher-3", {
  title: "Renderiza definiciones accesibles en contexto",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Inserta definiciones operables por teclado sin cambiar código ni enlaces.",
    },
    {
      label: "Calcular",
      detail:
        "annotateLesson(html: string, terms: Term[]): {html: string; coverage: Coverage[]}",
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
        key: "paragraph",
        label: "Ocurrencias de párrafo",
        type: "range",
        value: 3,
        min: 0,
        max: 10,
        step: 1,
      },
      {
        key: "code",
        label: "Ocurrencias de código",
        type: "range",
        value: 2,
        min: 0,
        max: 10,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary: "El código es un ancestro no elegible.",
        metrics: [
          { label: "Anotados", value: v.paragraph },
          { label: "Preservados", value: v.code },
        ],
        bars: [
          { label: "Texto elegible", value: v.paragraph, max: 10 },
          { label: "Código", value: v.code, max: 10 },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-glossary-hovercard-publisher-4", {
  title: "Exporta la lección y el paquete de glosario reutilizable",
  steps: [
    {
      label: "Leer la evidencia",
      detail:
        "Envía una lección independiente con el glosario exacto que la produjo.",
    },
    {
      label: "Calcular",
      detail:
        "publishGlossary(lesson: string, terms: Term[]): {html: string; glossary: Term[]; coverage: Coverage[]}",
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
      { key: "counts", label: "Conteos de términos", type: "text", value: "2,0,1,4,0" },
    ],
    calculate(v) {
      const n = v.counts
        .split(",")
        .map(Number)
        .filter((x) => Number.isInteger(x) && x >= 0);
      return {
        summary: "Un conteo en cero es evidencia visible de cobertura.",
        metrics: [
          { label: "Términos", value: n.length },
          { label: "Usados", value: n.filter((x) => x > 0).length },
          { label: "Anotaciones totales", value: n.reduce((a, b) => a + b, 0) },
        ],
      };
    },
  },
});
