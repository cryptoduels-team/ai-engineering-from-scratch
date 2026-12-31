window.AIFSProjectFigures.register("pj-api-tutorial-runner-1", {
  title: "Extrae solicitudes explícitas de un tutorial redactado",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Identifica ejemplos ejecutables del tutorial sin adivinar la intención a partir de bloques de código arbitrarios.",
    },
    {
      label: "Calcula",
      detail: "extractRequests(markdown:string):RequestStep[]",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "before",
        label: "Líneas antes del cercado de la solicitud",
        type: "range",
        value: 4,
        min: 0,
        max: 20,
        step: 1,
      },
      {
        key: "steps",
        label: "Bloques explícitos de solicitud",
        type: "range",
        value: 3,
        min: 1,
        max: 20,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary: "Las ubicaciones del origen identifican el ejemplo exacto a reparar.",
        metrics: [
          { label: "Línea del cercado de apertura", value: v.before + 1 },
          { label: "Número de solicitudes", value: v.steps },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-api-tutorial-runner-2", {
  title: "Resuelve variables tipadas entre pasos",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Haz explícitas las dependencias y preserva los tipos primitivos capturados.",
    },
    {
      label: "Calcula",
      detail:
        "resolveValue(value:unknown,variables:Record<string,string|number|boolean>):unknown; captureVariables(body,declarations,previous?):Record<string,string|number|boolean>",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "id",
        label: "ID numérico del préstamo capturado",
        type: "number",
        value: 41,
      },
    ],
    calculate(v) {
      return {
        summary:
          "La sustitución exacta conserva un número; la sustitución en URL codifica texto.",
        columns: ["Límite", "Valor"],
        rows: [
          ["Cuerpo JSON", JSON.stringify({ loan: v.id })],
          ["Ruta de la solicitud", "/loans/" + encodeURIComponent(String(v.id))],
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-api-tutorial-runner-3", {
  title: "Ejecuta solicitudes acotadas contra un servicio de pruebas",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Ejercita el cable HTTP real con solicitudes locales acotadas u explícitamente autorizadas.",
    },
    {
      label: "Calcula",
      detail:
        "runTutorial(steps:RequestStep[],baseURL:string,options?):Promise<Receipt[]>",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "bytes",
        label: "Bytes de la respuesta",
        type: "range",
        value: 80000,
        min: 0,
        max: 131072,
        step: 1024,
      },
      {
        key: "limit",
        label: "Límite de bytes",
        type: "range",
        value: 65536,
        min: 1024,
        max: 131072,
        step: 1024,
      },
    ],
    calculate(v) {
      return {
        summary:
          v.bytes > v.limit
            ? "Aborta la respuesta y omite las solicitudes restantes."
            : "La respuesta cabe en el límite configurado.",
        metrics: [
          { label: "Por encima del presupuesto", value: Math.max(0, v.bytes - v.limit) },
        ],
        bars: [
          { label: "Respuesta", value: v.bytes, max: 131072 },
          { label: "Límite", value: v.limit, max: 131072 },
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-api-tutorial-runner-4", {
  title: "Exporta fallos vinculados al origen y propuestas de corrección",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Produce evidencia de pruebas portátil y exige una corrección revisada en lugar de editar un tutorial en silencio.",
    },
    {
      label: "Calcula",
      detail:
        "exportResults(steps,receipts):{junit,html,corrections}; acceptedCorrections(receipts,value):{id,line,proposal}[]",
    },
    {
      label: "Inspecciona el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación en TypeScript.",
  lab: {
    controls: [
      {
        key: "failure",
        label: "Primer paso que falla",
        type: "range",
        value: 2,
        min: 1,
        max: 3,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary: "Detente tras el primer fallo, preservando la evidencia del origen.",
        metrics: [
          { label: "Aprobados", value: v.failure - 1 },
          { label: "Fallidos", value: 1 },
          { label: "Omitidos", value: 3 - v.failure },
        ],
        columns: ["Paso", "Estado"],
        rows: [1, 2, 3].map((n) => [
          n,
          n < v.failure ? "pasa" : n === v.failure ? "falla" : "omitido",
        ]),
      };
    },
  },
});
