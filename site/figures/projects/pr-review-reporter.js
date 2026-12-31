(function () {
  "use strict";
  const controls = [
    {
      key: "start",
      label: "Línea de inicio del hunk nuevo",
      type: "range",
      value: 10,
      min: 1,
      max: 100,
      step: 1,
    },
    {
      key: "context",
      label: "Filas de contexto antes de la adición",
      type: "range",
      value: 2,
      min: 0,
      max: 8,
      step: 1,
    },
    {
      key: "removed",
      label: "Filas eliminadas antes de la adición",
      type: "range",
      value: 3,
      min: 0,
      max: 8,
      step: 1,
    },
    {
      key: "line",
      label: "Línea de origen añadida",
      type: "text",
      value: "eval(input);",
    },
    {
      key: "quote",
      label: "Cita del revisor",
      type: "text",
      value: "eval(input)",
    },
    {
      key: "comment",
      label: "La línea es un comentario",
      type: "checkbox",
      value: false,
    },
  ];
  const calculate = function (v, stepIndex) {
    const source = (v.comment ? "// " : "") + v.line,
      anchored = !!v.quote.trim() && source.includes(v.quote),
      detected =
        !/^\s*(?:\/\/|\*|#)/.test(source) && /\beval\s*\(/.test(source);
    return {
      summary: !anchored
        ? "Rechaza la cita fabricada"
        : detected
          ? "Candidato léxico anclado para revisión humana"
          : "Ningún candidato de eval dinámico en esta línea",
      metrics: [
        { label: "Línea de adición del archivo nuevo", value: v.start + v.context },
        { label: "Eliminaciones que afectan la línea nueva", value: 0 },
        { label: "Cita respaldada", value: anchored },
      ],
      bars: [
        { label: "Filas antiguas consumidas", value: v.context + v.removed, max: 16 },
        {
          label: "Filas nuevas consumidas antes de la adición",
          value: v.context,
          max: 16,
        },
      ],
      columns: ["campo", "valor"],
      rows: [
        ["ubicación", "src/run.ts:" + (v.start + v.context)],
        ["origen", source],
        ["cita", v.quote],
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-pr-review-reporter-1",
    Object.assign(
      {
        title: "Recupera números de línea del archivo nuevo",
        steps: [
          { label: "Contrato de entrada", detail: "parseDiff" },
          {
            label: "Recupera números de línea del archivo nuevo",
            detail:
              "Analiza las cabeceras de hunk en contadores antiguo y nuevo. El contexto consume ambos contadores, las eliminaciones consumen solo el contador antiguo, y las adiciones consumen el contador nuevo mientras producen una ubicación revisable. Rechaza hunks truncados y rutas que atraviesan hacia el padre. El analizador es deliberadamente para diffs unificados de texto; los parches binarios y los diffs de fusión combinados quedan fuera del contrato. Conecta Python con TypeScript usando execFileSync y stdin, nunca un comando de shell interpolado.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Un reemplazo se mantiene en la línea del archivo nuevo incluso cuando el lado antiguo elimina varias líneas.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-pr-review-reporter-2",
    Object.assign(
      {
        title: "Genera candidatos de revisión acotados",
        steps: [
          { label: "Contrato de entrada", detail: "inspect" },
          {
            label: "Genera candidatos de revisión acotados",
            detail:
              "Construye detectores estáticos explícitos para eval dinámico, exec de shell, validación TLS desactivada y controladores catch vacíos. Inspecciona solo las líneas añadidas. Estos patrones producen candidatos de revisión, no prueba de un comportamiento explotable. Mantener estables los ids de reglas hace posible la deduplicación cuando un revisor modelo posterior reporta la misma preocupación.",
          },
          {
            label: "Observa el resultado",
            detail:
              "El fixture emite un candidato de eval de severidad alta con una cita exacta y la línea 2 del archivo nuevo.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-pr-review-reporter-3",
    Object.assign(
      {
        title: "Verifica y fusiona hallazgos",
        steps: [
          { label: "Contrato de entrada", detail: "verify, merge" },
          {
            label: "Verifica y fusiona hallazgos",
            detail:
              "Exige una ubicación de línea añadida existente y una subcadena exacta del origen no vacía para cada candidato. Rechaza archivos fabricados, ubicaciones de líneas eliminadas, citas vacías y valores de severidad inválidos. Fusiona hallazgos por archivo, línea y regla; conserva la severidad más fuerte cuando los revisores discrepan. La compuerta de citas establece el respaldo de la ubicación, no la verdad de una afirmación de seguridad, que aún necesita revisión.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Los candidatos no respaldados quedan en una colección rechazada; los candidatos respaldados duplicados colapsan en un solo hallazgo.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-pr-review-reporter-4",
    Object.assign(
      {
        title: "Publica un informe local escapado",
        steps: [
          { label: "Contrato de entrada", detail: "escapeHTML, render" },
          {
            label: "Publica un informe local escapado",
            detail:
              "Renderiza un informe autocontenido con ubicaciones del origen, evidencia entrecomillada, severidad y mensaje. Escapa el texto del origen con tanto cuidado como la prosa: un diff puede contener HTML ejecutable. Mantén la publicación externa fuera de la herramienta. La CLI escribe review.html localmente e imprime un resumen legible por máquina para la automatización.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Abre review.html para inspeccionar el hallazgo anclado. La cita del origen se renderiza como texto incluso cuando contiene HTML.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
