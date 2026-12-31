(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-log-volume-reduction-lab-1", {
    title: "Plantillas de dígitos",
    steps: [
      {
        label: "Entradas",
        detail: "Reemplaza secuencias de dígitos ASCII; conserva el otro texto.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Reemplaza secuencias de dígitos ASCII; conserva el otro texto.",
    lab: {
      controls: [
        {
          key: "message",
          label: "Mensaje",
          type: "text",
          value: "retry request 137 after 50ms",
        },
      ],
      calculate(v) {
        const t = v.message.replace(/[0-9]+/g, "#");
        return {
          summary: t,
          metrics: [{ label: "Caracteres de entrada", value: v.message.length }],
          columns: ["Original", "Plantilla"],
          rows: [[v.message, t]],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-log-volume-reduction-lab-2", {
    title: "Evidencia de agrupación",
    steps: [
      {
        label: "Entradas",
        detail: "Una línea rara interrumpe una plantilla repetida.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Una línea rara interrumpe una plantilla repetida.",
    lab: {
      controls: [
        {
          key: "n",
          label: "Registros de reintento",
          type: "range",
          value: 199,
          min: 0,
          max: 300,
          step: 1,
        },
        {
          key: "rare",
          label: "Registros de disco lleno",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary:
            v.n +
            v.rare +
            " registros en " +
            ((v.n > 0 ? 1 : 0) + (v.rare > 0 ? 1 : 0)) +
            " plantillas",
          metrics: [
            { label: "Conteo de reintentos", value: v.n },
            { label: "Conteo de disco lleno", value: v.rare },
          ],
          bars: [
            { label: "Reintento", value: v.n, max: 305 },
            { label: "Disco lleno", value: v.rare, max: 305 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-log-volume-reduction-lab-3", {
    title: "Posiciones uniformes",
    steps: [
      {
        label: "Entradas",
        detail:
          "Un evento se pierde cuando su índice está fuera de las posiciones seleccionadas.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption:
      "Un evento se pierde cuando su índice está fuera de las posiciones seleccionadas.",
    lab: {
      controls: [
        {
          key: "budget",
          label: "Presupuesto",
          type: "range",
          value: 8,
          min: 0,
          max: 20,
          step: 1,
        },
        {
          key: "rare",
          label: "Índice raro basado en cero",
          type: "range",
          value: 137,
          min: 0,
          max: 199,
          step: 1,
        },
      ],
      calculate(v) {
        const ids = Array.from({ length: v.budget }, (_, i) =>
          Math.floor((i * 200) / Math.max(1, v.budget)),
        );
        const kept = ids.includes(v.rare);
        return {
          summary: kept
            ? "Uniforme retiene el evento raro"
            : "Uniforme pierde el evento raro",
          metrics: [{ label: "La rareza lo retiene", value: v.budget > 0 }],
          columns: ["Índice seleccionado"],
          rows: ids.map((x) => [x]),
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-log-volume-reduction-lab-4", {
    title: "Cobertura de raros",
    steps: [
      {
        label: "Entradas",
        detail: "La cobertura cuenta plantillas raras, no tokens.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "La cobertura cuenta plantillas raras, no tokens.",
    lab: {
      controls: [
        {
          key: "rare",
          label: "Plantillas raras",
          type: "range",
          value: 4,
          min: 0,
          max: 10,
          step: 1,
        },
        {
          key: "kept",
          label: "Plantillas raras retenidas",
          type: "range",
          value: 3,
          min: 0,
          max: 10,
          step: 1,
        },
      ],
      calculate(v) {
        const k = Math.min(v.rare, v.kept),
          cov = v.rare ? k / v.rare : 1;
        return {
          summary: (100 * cov).toFixed(1) + "% de cobertura de plantillas raras",
          metrics: [{ label: "Plantillas raras perdidas", value: v.rare - k }],
          bars: [{ label: "Retenidas", value: k, max: Math.max(1, v.rare) }],
        };
      },
    },
  });
})();
