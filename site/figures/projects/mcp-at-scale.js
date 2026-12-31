(function () {
  "use strict";
  const controls = [
    { key: "query", label: "Consulta de herramientas", type: "text", value: "pods count" },
    {
      key: "budget",
      label: "Presupuesto del array de herramientas serializado",
      type: "range",
      value: 700,
      min: 0,
      max: 3000,
      step: 1,
    },
    {
      key: "families",
      label: "Familias de recursos",
      type: "range",
      value: 3,
      min: 1,
      max: 50,
      step: 1,
    },
    {
      key: "initialized",
      label: "Cliente inicializado",
      type: "checkbox",
      value: true,
    },
  ];
  const calculate = function (v, stepIndex) {
    const resources = ["pods", "logs", "metrics", "jobs", "nodes", "services"];
    const terms = new Set(v.query.toLowerCase().match(/[a-z0-9]+/g) || []);
    const tools = [];
    for (const r of resources.slice(0, Math.min(v.families, 6)))
      for (const op of ["list", "get", "count", "search", "describe"]) {
        const tool = {
          name: r + "_" + op,
          description: op + " " + r,
          inputSchema: {
            type: "object",
            properties:
              op === "get"
                ? { name: { type: "string" } }
                : op === "search"
                  ? { query: { type: "string" } }
                  : {},
          },
        };
        const score = [r, op].filter((x) => terms.has(x)).length;
        if (score) tools.push({ tool, score });
      }
    tools.sort(
      (a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name),
    );
    const selected = [];
    for (const { tool } of tools) {
      if (
        JSON.stringify([...selected, tool]).length <= v.budget &&
        selected.length < 5
      )
        selected.push(tool);
    }
    const used = selected.length ? JSON.stringify(selected).length : 0;
    return {
      summary: v.initialized
        ? "Metadatos seleccionados antes de la invocación de herramientas"
        : "Error de protocolo -32002: inicializa antes de las herramientas",
      metrics: [
        { label: "Herramientas del registro generado", value: v.families * 5 },
        { label: "Páginas de 32 herramientas", value: Math.ceil((v.families * 5) / 32) },
        { label: "Caracteres de esquema seleccionados", value: used },
      ],
      bars: [
        { label: "Presupuesto de caracteres usado", value: used, max: v.budget || 1 },
      ],
      columns: ["herramienta seleccionada", "caracteres de esquema"],
      rows: selected.map((x) => [x.name, JSON.stringify(x).length]),
    };
  };
  window.AIFSProjectFigures.register(
    "pj-mcp-at-scale-1",
    Object.assign(
      {
        title: "Construye un catálogo de 250 herramientas de solo lectura",
        steps: [
          {
            label: "Entrada",
            detail:
              "Crea cinco operaciones de lectura de alcance estrecho para cada una de 50 clases de recursos.",
          },
          {
            label: "Transformar",
            detail:
              "Crea cinco operaciones de lectura de alcance estrecho para cada una de 50 clases de recursos. Los nombres y los esquemas son estables; la ejecución lee un inventario inyectado en lugar de contactar un clúster. Un esquema de herramienta define las claves y los valores aceptados con exactitud, así que un argumento desconocido nunca llega por accidente a un handler.",
          },
          {
            label: "Verificar",
            detail: "El catálogo generado contiene exactamente 250 herramientas únicas.",
          },
        ],
        caption: "El catálogo generado contiene exactamente 250 herramientas únicas.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-mcp-at-scale-2",
    Object.assign(
      {
        title: "Selecciona herramientas bajo un presupuesto de contexto explícito",
        steps: [
          {
            label: "Entrada",
            detail: "Ordena los metadatos antes de enviar herramientas a una ventana de contexto.",
          },
          {
            label: "Transformar",
            detail:
              "Ordena los metadatos antes de enviar herramientas a una ventana de contexto. Cuenta los caracteres JSON compactos reales de cada esquema seleccionado y detente en el presupuesto explícito. Este es un presupuesto de caracteres, no una estimación de tokens del modelo; mantén las unidades honestas. Los empates estables por nombre hacen que el descubrimiento sea reproducible.",
          },
          {
            label: "Verificar",
            detail:
              "La consulta pods count selecciona pods_count primero y nunca excede el presupuesto serializado.",
          },
        ],
        caption:
          "La consulta pods count selecciona pods_count primero y nunca excede el presupuesto serializado.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-mcp-at-scale-3",
    Object.assign(
      {
        title: "Implementa JSON-RPC inicializado sobre stdio",
        steps: [
          {
            label: "Entrada",
            detail:
              "El protocolo tiene un ciclo de vida: negocia una versión, recibe la notificación initialized, y luego lista o llama herramientas.",
          },
          {
            label: "Transformar",
            detail:
              "El protocolo tiene un ciclo de vida: negocia una versión, recibe la notificación initialized, y luego lista o llama herramientas. Las notificaciones no tienen respuesta. Separa los errores de transporte de los errores de ejecución de herramientas, preserva el id de la solicitud y pagina el catálogo en lugar de devolver los 250 esquemas a la vez.",
          },
          {
            label: "Verificar",
            detail:
              "Una llamada antes de la inicialización devuelve -32002; un tools/list inicializado devuelve 32 herramientas y un cursor.",
          },
        ],
        caption:
          "Una llamada antes de la inicialización devuelve -32002; un tools/list inicializado devuelve 32 herramientas y un cursor.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-mcp-at-scale-4",
    Object.assign(
      {
        title: "Audita la cobertura del catálogo a través de páginas del protocolo",
        steps: [
          {
            label: "Entrada",
            detail: "Trata la paginación como un contrato visible del cliente.",
          },
          {
            label: "Transformar",
            detail:
              "Trata la paginación como un contrato visible del cliente. Recorre cada página a través del handler y rastrea nombres duplicados entre límites de página. Un guard de páginas finito captura bucles de cursor accidentales. Esta auditoría valida el inventario del protocolo, mientras que el cliente tipado final ejercitará el límite de proceso separado del sistema operativo.",
          },
          {
            label: "Verificar",
            detail:
              "Un recorrido exhaustivo devuelve 250 nombres únicos en 8 páginas.",
          },
        ],
        caption:
          "Un recorrido exhaustivo devuelve 250 nombres únicos en 8 páginas.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-mcp-at-scale-5",
    Object.assign(
      {
        title: "Límite stdio tipado",
        steps: [
          {
            label: "Codificar",
            detail: "Escribe solicitudes delimitadas por nueva línea con ids únicos.",
          },
          {
            label: "Procesar",
            detail:
              "Python maneja la inicialización y las llamadas a herramientas en un proceso separado.",
          },
          {
            label: "Correlacionar",
            detail:
              "Analiza y valida ids, notificaciones, timeout y presupuestos de salida.",
          },
        ],
        caption: "Las pruebas de Node ejercitan el límite de proceso realmente construido.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
