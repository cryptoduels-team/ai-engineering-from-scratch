window.AIFSProjectFigures.register("pj-plain-language-rewrite-desk-1", {
  title: "Segmenta la prosa y registra términos y hechos protegidos",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Separa los párrafos mientras registras los hechos que las revisiones posteriores deben preservar.",
    },
    {
      label: "Calcula",
      detail: "segmentProse(text:string,protectedTerms?:string[]):Paragraph[]",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "text",
        label: "Hechos numéricos protegidos",
        type: "text",
        value: "A map uses 15% and 2 cm.",
      },
    ],
    calculate(v) {
      const n =
        v.text.match(
          /[-+]?\d+(?:[.,]\d+)*(?:%|\s*(?:km|cm|mm|ms|kg|m|s)\b)?/g,
        ) || [];
      return {
        summary: "Conserva las expresiones numéricas repetidas como evidencia separada.",
        columns: ["Expresión numérica"],
        rows: n.map((x) => [x]),
        metrics: [{ label: "Hechos registrados", value: n.length }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-plain-language-rewrite-desk-2", {
  title: "Produce párrafos candidatos más simples",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Hace visible el origen de la propuesta en lugar de presentar la edición determinista como razonamiento del modelo.",
    },
    {
      label: "Calcula",
      detail:
        "proposeParagraphs(paragraphs:Paragraph[],recorded?:Record<string,string>):{id,candidate,method}[]",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "text",
        label: "Frase original",
        type: "text",
        value: "In order to utilize a map prior to walking.",
      },
    ],
    calculate(v) {
      const out = v.text
        .replace(/\bin order to\b/gi, "to")
        .replace(/\butilize\b/gi, "use")
        .replace(/\bprior to\b/gi, "before");
      return {
        summary: "Sustitución visible de frases, no una afirmación del modelo.",
        columns: ["Original", "Candidato"],
        rows: [[v.text, out]],
        metrics: [
          { label: "Caracteres eliminados", value: v.text.length - out.length },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-plain-language-rewrite-desk-3", {
  title: "Compara omisiones, números y medidas de legibilidad",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Compara los cambios de edición observables y muestra las violaciones de hechos registrados.",
    },
    {
      label: "Calcula",
      detail:
        "measures(text:string):{words,sentences,averageWords,longWords}; compareParagraphs(paragraphs,proposals,definitions?):Comparison[]",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      { key: "original", label: "Porcentaje original", type: "number", value: 15 },
      {
        key: "candidate",
        label: "Porcentaje candidato",
        type: "number",
        value: 10,
      },
    ],
    calculate(v) {
      return {
        summary:
          v.original === v.candidate
            ? "Literal numérico preservado."
            : "Bloquea la aceptación: el hecho numérico cambió.",
        metrics: [
          { label: "Original", value: v.original + "%" },
          { label: "Candidato", value: v.candidate + "%" },
          { label: "Diferencia", value: v.candidate - v.original },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-plain-language-rewrite-desk-4", {
  title: "Exporta revisiones aceptadas y un registro de cambios",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Aplica solo propuestas explícitamente aceptadas y verificadas en hechos, y conserva todo el texto original restante.",
    },
    {
      label: "Calcula",
      detail:
        "exportRevisions(comparisons,value?):{markdown,changeRecord,decisions,unresolved}; renderDesk(comparisons,state):string",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "decision",
        label: "Decisión del autor",
        type: "select",
        value: "pending",
        options: [
          { value: "pending", label: "Pendiente" },
          { value: "accept", label: "Aceptar" },
          { value: "reject", label: "Rechazar" },
        ],
      },
      {
        key: "issue",
        label: "Problema de hecho sin resolver",
        type: "checkbox",
        value: false,
      },
    ],
    calculate(v) {
      return {
        summary:
          v.decision === "accept" && v.issue
            ? "Rechaza el archivo de revisión."
            : "Exporta el párrafo " +
              (v.decision === "accept" ? "candidato" : "original") + ".",
        metrics: [
          {
            label: "Revisión sin resolver",
            value: v.decision === "pending" ? 1 : 0,
          },
        ],
      };
    },
  },
});
