(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-streaming-answer-recovery-1", {
    title: "Framing UTF-8",
    steps: [
      {
        label: "Entradas",
        detail: "Un evento completo necesita el separador en blanco.",
      },
      {
        label: "Calcula",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Un evento completo necesita el separador en blanco.",
    lab: {
      controls: [
        {
          key: "data",
          label: "Texto SSE",
          type: "text",
          value: "id: 1\ndata: Caf\u00e9\n\n",
        },
      ],
      calculate(v) {
        const n = v.data.split(/\r?\n\r?\n/).length - 1;
        return {
          summary: n + " separadores de evento completo",
          metrics: [
            {
              label: "Bytes UTF-8",
              value: new TextEncoder().encode(v.data).length,
            },
            { label: "Caracteres", value: v.data.length },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-streaming-answer-recovery-2", {
    title: "Identidad estable",
    steps: [
      {
        label: "Entradas",
        detail: "Los eventos idénticos repetidos no se añaden dos veces.",
      },
      {
        label: "Calcula",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Los eventos idénticos repetidos no se añaden dos veces.",
    lab: {
      controls: [
        { key: "ids", label: "IDs entregados", type: "text", value: "1,2,2,3" },
      ],
      calculate(v) {
        const ids = v.ids
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          unique = [...new Set(ids)];
        return {
          summary: unique.length + " eventos únicos aceptados",
          metrics: [{ label: "Duplicados", value: ids.length - unique.length }],
          columns: ["ID aceptado"],
          rows: unique.map((x) => [x]),
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-streaming-answer-recovery-3", {
    title: "Cursor de reanudación",
    steps: [
      {
        label: "Entradas",
        detail: "La reconexión comienza después del último evento aceptado.",
      },
      {
        label: "Calcula",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "La reconexión comienza después del último evento aceptado.",
    lab: {
      controls: [
        {
          key: "last",
          label: "Último ID aceptado",
          type: "range",
          value: 1,
          min: 0,
          max: 4,
          step: 1,
        },
      ],
      calculate(v) {
        const ids = [1, 2, 3, 4].filter((x) => x > v.last);
        return {
          summary: ids.length
            ? "Reanuda con los IDs " + ids.join(", ")
            : "No quedan eventos",
          metrics: [{ label: "Last-Event-ID", value: v.last }],
          columns: ["Siguiente evento"],
          rows: ids.map((x) => [x]),
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-streaming-answer-recovery-4", {
    title: "Estado de la respuesta",
    steps: [
      {
        label: "Entradas",
        detail: "El texto y una cita no prueban la finalización.",
      },
      {
        label: "Calcula",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "El texto y una cita no prueban la finalización.",
    lab: {
      controls: [
        {
          key: "accepted",
          label: "Eventos aceptados",
          type: "range",
          value: 2,
          min: 0,
          max: 4,
          step: 1,
        },
      ],
      calculate(v) {
        const status = v.accepted === 4 ? "completado" : "interrumpido";
        return {
          summary: status,
          metrics: [
            { label: "Cita disponible", value: v.accepted >= 3 },
            { label: "Evento completo disponible", value: v.accepted === 4 },
          ],
          columns: ["Campo", "Valor"],
          rows: [
            [
              "text",
              v.accepted >= 2
                ? "Café admite respuestas interrumpidas."
                : v.accepted === 1
                  ? "Caf"
                  : "",
            ],
            ["lastID", v.accepted],
          ],
        };
      },
    },
  });
})();
