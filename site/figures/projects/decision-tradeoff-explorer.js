(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-decision-tradeoff-explorer-1", {
    title: "Evidencia desconocida",
    steps: [
      { label: "Entradas", detail: "Un valor nulo permanece desconocido." },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Un valor nulo permanece desconocido.",
    lab: {
      controls: [
        { key: "value", label: "Valor JSON", type: "text", value: "null" },
      ],
      calculate(v) {
        const x = JSON.parse(v.value);
        return {
          summary:
            x === null
              ? "Desconocido: la opción no es elegible"
              : Number.isFinite(x)
                ? "Valor numérico medido"
                : "Evidencia inválida",
          metrics: [{ label: "Conocido", value: Number.isFinite(x) }],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-decision-tradeoff-explorer-2", {
    title: "Puntuaciones ponderadas",
    steps: [
      {
        label: "Entradas",
        detail: "Compara valores de acceso y costo normalizados fijos.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Compara valores de acceso y costo normalizados fijos.",
    lab: {
      controls: [
        {
          key: "access",
          label: "Peso de acceso",
          type: "range",
          value: 5,
          min: 0,
          max: 10,
          step: 1,
        },
      ],
      calculate(v) {
        const w = v.access / 10;
        const a = 0.9 * w + 0.2 * (1 - w),
          b = 0.6 * w + 0.8 * (1 - w);
        return {
          summary: a > b ? "Galería abierta lidera" : "Pods lidera",
          metrics: [
            { label: "Puntuación abierta", value: a.toFixed(3) },
            { label: "Puntuación Pods", value: b.toFixed(3) },
          ],
          bars: [
            { label: "Abierta", value: a, max: 1 },
            { label: "Pods", value: b, max: 1 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-decision-tradeoff-explorer-3", {
    title: "Cruce de preferencias",
    steps: [
      {
        label: "Entradas",
        detail: "Resuelve la puntuación de dos criterios en once pesos.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Resuelve la puntuación de dos criterios en once pesos.",
    lab: {
      controls: [
        {
          key: "cost",
          label: "Horas de configuración abierta",
          type: "range",
          value: 8,
          min: 0,
          max: 10,
          step: 1,
        },
      ],
      calculate(v) {
        const rows = Array.from({ length: 11 }, (_, i) => {
          const w = i / 10,
            a = 0.9 * w + (1 - v.cost / 10) * (1 - w),
            b = 0.6 * w + 0.8 * (1 - w);
          return [
            w.toFixed(1),
            a.toFixed(2),
            b.toFixed(2),
            a > b ? "Abierta" : "Pods",
          ];
        });
        return {
          summary: "Barrido de sensibilidad de rango fijo",
          columns: ["Peso de acceso", "Abierta", "Pods", "Líder"],
          rows,
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-decision-tradeoff-explorer-4", {
    title: "Registro elegido",
    steps: [
      {
        label: "Entradas",
        detail: "Una elección deliberada puede diferir de la puntuación máxima.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Una elección deliberada puede diferir de la puntuación máxima.",
    lab: {
      controls: [
        {
          key: "chosen",
          label: "ID elegible elegido",
          type: "text",
          value: "open",
        },
        {
          key: "access",
          label: "Peso de acceso",
          type: "range",
          value: 8,
          min: 0,
          max: 10,
          step: 1,
        },
      ],
      calculate(v) {
        const w = v.access / 10,
          a = 0.9 * w + 0.2 * (1 - w),
          b = 0.6 * w + 0.8 * (1 - w),
          winner = a > b ? "open" : "pods";
        return {
          summary: ["open", "pods"].includes(v.chosen)
            ? "El escenario versión 1 puede exportarse"
            : "ID elegido inválido",
          columns: ["Campo", "Valor"],
          rows: [
            ["chosen", v.chosen],
            ["winner", winner],
            ["access weight", w],
          ],
        };
      },
    },
  });
})();
