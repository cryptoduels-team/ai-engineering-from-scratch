window.AIFSProjectFigures.register("pj-ui-string-localization-workbench-1", {
  title: "Lee claves de mensaje, marcadores de posición y contexto",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Registra claves estables y contratos exactos de interpolación antes de la traducción.",
    },
    {
      label: "Calcula",
      detail:
        "placeholders(text:string):string[]; readCatalog(value:unknown):Message[]",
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
        label: "Plantilla de mensaje",
        type: "text",
        value: "{count} of {count} tools",
      },
    ],
    calculate(v) {
      const p = v.text.match(/\{[a-zA-Z_][a-zA-Z0-9_]*\}/g) || [];
      return {
        summary: "La multiplicidad es parte del contrato.",
        columns: ["Marcador de posición"],
        rows: p.sort().map((x) => [x]),
        metrics: [{ label: "Ocurrencias", value: p.length }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-ui-string-localization-workbench-2", {
  title: "Genera propuestas de traducción acotadas",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Acota las propuestas de traducción registradas e informa problemas del contrato antes de la revisión.",
    },
    {
      label: "Calcula",
      detail:
        "proposeTranslations(messages:Message[],recorded:unknown,locale:string):Proposal[]",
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
        key: "source",
        label: "Plantilla de origen",
        type: "text",
        value: "{count} tools",
      },
      {
        key: "proposal",
        label: "Propuesta de traducción",
        type: "text",
        value: "Herramientas",
      },
    ],
    calculate(v) {
      const p = (s) => (s.match(/\{[a-zA-Z_][a-zA-Z0-9_]*\}/g) || []).sort(),
        a = p(v.source),
        b = p(v.proposal);
      return {
        summary:
          JSON.stringify(a) === JSON.stringify(b)
            ? "Contrato de marcadores preservado."
            : "Bloquea la aprobación: el multiconjunto de marcadores cambió.",
        columns: ["Origen", "Propuesta"],
        rows: [[JSON.stringify(a), JSON.stringify(b)]],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-ui-string-localization-workbench-3", {
  title: "Previsualiza cadenas con valores de interpolación suministrados",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Renderiza la interpolación como texto para que los revisores vean contenido real del diseño.",
    },
    {
      label: "Calcula",
      detail:
        "previewMessage(template:string,values:Record<string,string|number>):string",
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
      { key: "name", label: "Nombre del miembro", type: "text", value: "Lina" },
      {
        key: "count",
        label: "Herramientas seleccionadas",
        type: "range",
        value: 3,
        min: 0,
        max: 20,
        step: 1,
      },
    ],
    calculate(v) {
      return {
        summary: "Las variables se renderizan como texto en la previsualización.",
        columns: ["Mensaje", "Previsualización"],
        rows: [
          ["Saludo", "Hola, " + v.name],
          ["Conteo", v.count + " herramientas"],
        ],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-ui-string-localization-workbench-4", {
  title: "Exporta el locale aprobado y las preguntas sin resolver",
  steps: [
    {
      label: "Lee la evidencia",
      detail:
        "Exporta solo las traducciones explícitamente aprobadas con sus comprobaciones de contexto.",
    },
    {
      label: "Calcula",
      detail:
        "reviewTranslations(messages,proposals,value?):{catalog,unresolved,review}; renderWorkbench(messages,proposals,state,locale,values?):string",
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
        key: "approve",
        label: "Aprobar traducción",
        type: "checkbox",
        value: true,
      },
      {
        key: "ack",
        label: "Reconocer contexto ambiguo",
        type: "checkbox",
        value: false,
      },
    ],
    calculate(v) {
      const accepted = v.approve && v.ack;
      return {
        summary: accepted ? "Exporta esta clave." : "Mantén esta clave sin resolver.",
        metrics: [
          { label: "Claves aprobadas", value: accepted ? 1 : 0 },
          { label: "Claves sin resolver", value: accepted ? 0 : 1 },
        ],
      };
    },
  },
});
