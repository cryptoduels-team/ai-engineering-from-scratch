window.AIFSProjectFigures.register("pj-vocabulary-autocomplete-pad-1", {
  title: "Tokeniza un corpus y cuenta historiales de palabras",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Cuenta palabras e historiales de una o dos palabras sin cruzar fronteras de oración.",
    },
    {
      label: "Calcular",
      detail: "tokenize(text: string): string[]; train(corpus: unknown): Model",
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
        key: "text",
        label: "Oración del corpus",
        type: "text",
        value: "garden club shares seeds garden club shares tools",
      },
    ],
    calculate(v) {
      const t = v.text.toLowerCase().match(/[a-z]+/g) || [],
        c = {};
      t.forEach((x) => (c[x] = (c[x] || 0) + 1));
      return {
        summary: "Los tokens repetidos incrementan la evidencia de unigrama.",
        columns: ["Token", "Conteo"],
        rows: Object.entries(c),
        metrics: [
          { label: "Tokens", value: t.length },
          { label: "Vocabulario", value: Object.keys(c).length },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-vocabulary-autocomplete-pad-2", {
  title: "Ranking de candidatos de prefijo y siguiente palabra",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Ordena candidatos por el historial observado más largo y muestra el conteo subyacente.",
    },
    {
      label: "Calcular",
      detail:
        "suggest(model: Model, prefix: string, history?: string[], limit?: number): Suggestion[]",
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
        key: "history",
        label: "Longitud de historial coincidente",
        type: "range",
        value: 2,
        min: 0,
        max: 2,
        step: 1,
      },
      {
        key: "count",
        label: "Conteo observado",
        type: "range",
        value: 3,
        min: 1,
        max: 20,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary: "Ordena primero por longitud de historial, luego por conteo.",
        metrics: [
          { label: "Puntuación de display", value: v.history * 1000000 + v.count },
          { label: "Orden de contexto", value: v.history },
        ],
        columns: ["Evidencia", "Valor"],
        rows: [
          ["Conteo condicional", v.count],
          ["Tokens de historial", v.history],
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-vocabulary-autocomplete-pad-3", {
  title: "Acepta sugerencias en un block de notas",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Distingue un token inconcluso de una palabra completa antes de insertar una sugerencia.",
    },
    {
      label: "Calcular",
      detail:
        "completeText(model: Model, text: string, limit?: number): {prefix:string;history:string[];suggestions:Suggestion[]}; acceptSuggestion(text:string,prefix:string,word:string):string",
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
        key: "text",
        label: "Texto actual",
        type: "text",
        value: "Garden club sh",
      },
    ],
    calculate(v) {
      const tail = v.text.split(/[.!?\n]/).at(-1),
        t = tail.toLowerCase().match(/[a-z]+/g) || [],
        prefix = /[a-z]$/i.test(tail) ? t.pop() || "" : "";
      return {
        summary: "El espacio en blanco final marca un token completado.",
        columns: ["Campo", "Valor"],
        rows: [
          ["Prefijo", prefix],
          ["Historial", JSON.stringify(t.slice(-2))],
          [
            "Aceptar shares",
            v.text.slice(0, v.text.length - prefix.length) + "shares ",
          ],
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-vocabulary-autocomplete-pad-4", {
  title: "Exporta el modelo aprendido y la función del editor",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Valida un modelo portable y envía un pad que llama las mismas funciones de sugerencia.",
    },
    {
      label: "Calcular",
      detail:
        "importModel(value: unknown): Model; renderPad(model: Model, initial?: string): string",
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
        key: "total",
        label: "Conteo de unigramas",
        type: "range",
        value: 5,
        min: 1,
        max: 20,
        step: 1,
      },
      {
        key: "conditional",
        label: "Conteo condicional",
        type: "range",
        value: 3,
        min: 1,
        max: 20,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary:
          v.conditional <= v.total
            ? "Los conteos pueden importarse."
            : "Rechazo: el conteo condicional excede su total.",
        metrics: [
          {
            label: "Contextos restantes",
            value: Math.max(0, v.total - v.conditional),
          },
        ],
      };
    },
  },
});
