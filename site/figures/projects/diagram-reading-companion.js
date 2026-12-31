window.AIFSProjectFigures.register("pj-diagram-reading-companion-1", {
  title: "Carga un SVG y valida nodos y aristas declarados",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Verifica que cada explicación creada a mano apunte a un elemento SVG real.",
    },
    {
      label: "Calcular",
      detail:
        "loadDiagram(svg: string, value: unknown): {svg:string;graph:Graph}",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "declared",
        label: "IDs declarados",
        type: "text",
        value: "collect,check,share",
      },
      { key: "svg", label: "IDs del SVG", type: "text", value: "collect,check" },
    ],
    calculate(v) {
      const a = v.declared.split(",").map((x) => x.trim()),
        b = v.svg.split(",").map((x) => x.trim()),
        missing = a.filter((x) => !b.includes(x));
      return {
        summary: missing.length
          ? "Rechaza elementos SVG faltantes."
          : "Cada nodo declarado resuelve.",
        columns: ["ID faltante"],
        rows: missing.map((x) => [x]),
        metrics: [{ label: "Resueltos", value: a.length - missing.length }],
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-diagram-reading-companion-2", {
  title: "Calcula ramas, ciclos y orden de lectura candidato",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Mantén ramas y ciclos visibles en vez de aplanar un grafo en una lista engañosa.",
    },
    { label: "Calcular", detail: "analyzeGraph(graph: Graph): Analysis" },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "branch",
        label: "Incluir rama de aclaración",
        type: "checkbox",
        value: true,
      },
      {
        key: "cycle",
        label: "La aclaración regresa a check",
        type: "checkbox",
        value: false,
      },
    ],
    calculate(v) {
      return {
        summary:
          v.cycle && v.branch
            ? "Una arista hacia atrás expone el ciclo de aclaración."
            : "El recorrido candidato termina sin una arista hacia atrás.",
        metrics: [
          {
            label: "Aristas",
            value: 2 + (v.branch ? 1 : 0) + (v.branch && v.cycle ? 1 : 0),
          },
          { label: "Ramas", value: v.branch ? 1 : 0 },
          { label: "Ciclos de arista hacia atrás", value: v.branch && v.cycle ? 1 : 0 },
        ],
        columns: ["Orden"],
        rows: (v.branch
          ? ["collect", "check", "share", "clarify"]
          : ["collect", "check", "share"]
        ).map((x) => [x]),
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-diagram-reading-companion-3", {
  title: "Revisa explicaciones y orden de lectura",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Aplica una revisión del autor sin perder las relaciones originales del grafo.",
    },
    {
      label: "Calcular",
      detail:
        "reviewGraph(graph: Graph, value?: unknown): {schemaVersion:1;graph:Graph;order:string[];reviewed:boolean}",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "order",
        label: "Orden revisado",
        type: "text",
        value: "collect,check,clarify,share",
      },
    ],
    calculate(v) {
      const ids = v.order.split(",").map((x) => x.trim()),
        known = ["collect", "check", "share", "clarify"],
        ok =
          ids.length === 4 &&
          new Set(ids).size === 4 &&
          ids.every((x) => known.includes(x));
      return {
        summary: ok
          ? "Permutación válida: acepta la revisión."
          : "Rechaza nodo faltante, duplicado o desconocido.",
        columns: ["Paso", "Nodo"],
        rows: ids.map((x, i) => [i + 1, x]),
      };
    },
  },
});

window.AIFSProjectFigures.register("pj-diagram-reading-companion-4", {
  title: "Exporta el recorrido navegable y los datos del grafo",
  steps: [
    {
      label: "Leer evidencia",
      detail:
        "Conecta botones de nodo enfocables con la imagen creada a mano y exporta una revisión reutilizable.",
    },
    {
      label: "Calcular",
      detail:
        "renderWalkthrough(svg:string, review:ReturnType<typeof reviewGraph>):string",
    },
    {
      label: "Inspeccionar el resultado",
      detail: "Cambia una entrada y explica la decisión resultante.",
    },
  ],
  caption:
    "Mecanismo de enseñanza calculado original. Los artefactos exportados reales provienen de la implementación TypeScript.",
  lab: {
    controls: [
      {
        key: "index",
        label: "Paso enfocado",
        type: "range",
        value: 2,
        min: 1,
        max: 4,
        step: 1,
      },
    ],
    calculate(v) {
      const order = ["collect", "check", "share", "clarify"];
      return {
        summary: "La navegación por teclado elige un id SVG declarado.",
        metrics: [
          { label: "Nodo seleccionado", value: order[v.index - 1] },
          { label: "Disponible anterior", value: v.index > 1 ? "sí" : "no" },
          { label: "Disponible siguiente", value: v.index < 4 ? "sí" : "no" },
        ],
      };
    },
  },
});
