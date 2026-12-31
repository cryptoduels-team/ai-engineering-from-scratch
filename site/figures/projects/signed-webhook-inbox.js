(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-signed-webhook-inbox-1", {
    title: "Bytes crudos",
    steps: [
      {
        label: "Entradas",
        detail:
          "Un espacio cambia la entrada firmada aunque el significado JSON no cambie.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption:
      "Un espacio cambia la entrada firmada aunque el significado JSON no cambie.",
    lab: {
      controls: [
        {
          key: "body",
          label: "Cuerpo JSON crudo",
          type: "text",
          value: '{"eventId":"business-42"}',
        },
      ],
      calculate(v) {
        const bytes = new TextEncoder().encode(v.body);
        return {
          summary: bytes.length + " bytes exactos entran a la firma",
          metrics: [
            { label: "Bytes tras añadir un espacio", value: bytes.length + 1 },
          ],
          columns: ["Entrada", "Conteo de bytes"],
          rows: [
            [v.body, bytes.length],
            [v.body + " ", bytes.length + 1],
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-signed-webhook-inbox-2", {
    title: "Ventana de timestamp",
    steps: [
      {
        label: "Entradas",
        detail: "Acota firmas viejas y futuras con un intervalo inclusivo.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Acota firmas viejas y futuras con un intervalo inclusivo.",
    lab: {
      controls: [
        {
          key: "age",
          label: "Segundos desde la firma",
          type: "range",
          value: 300,
          min: 0,
          max: 600,
          step: 1,
        },
        {
          key: "window",
          label: "Segundos de desviación permitidos",
          type: "range",
          value: 300,
          min: 0,
          max: 600,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary:
            v.age <= v.window ? "Timestamp aceptado" : "Timestamp rechazado",
          metrics: [
            {
              label: "Segundos fuera de la ventana",
              value: Math.max(0, v.age - v.window),
            },
          ],
          bars: [
            { label: "Antigüedad", value: v.age, max: 600 },
            { label: "Ventana", value: v.window, max: 600 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-signed-webhook-inbox-3", {
    title: "Identidad de entrega",
    steps: [
      {
        label: "Entradas",
        detail: "Los reintentos de transporte comparten un ID y el mismo cuerpo exacto.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Los reintentos de transporte comparten un ID y el mismo cuerpo exacto.",
    lab: {
      controls: [
        {
          key: "first",
          label: "ID aceptado",
          type: "text",
          value: "delivery-1",
        },
        {
          key: "next",
          label: "ID entrante",
          type: "text",
          value: "delivery-1",
        },
        { key: "body", label: "Cuerpo entrante", type: "text", value: "same" },
      ],
      calculate(v) {
        return {
          summary:
            v.next !== v.first
              ? "Entrega de transporte nueva"
              : v.body === "same"
                ? "Reintento duplicado: reutiliza la entrada"
                : "Conflicto de identidad: rechaza",
          metrics: [
            { label: "Entrega nueva almacenada", value: v.next !== v.first ? 1 : 0 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-signed-webhook-inbox-4", {
    title: "Repetición explícita",
    steps: [
      {
        label: "Entradas",
        detail: "Una ejecución nueva es distinta de una entrega de transporte nueva.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Una ejecución nueva es distinta de una entrega de transporte nueva.",
    lab: {
      controls: [
        {
          key: "runs",
          label: "IDs de ejecución de repetición",
          type: "text",
          value: "review-1,review-1,review-2",
        },
      ],
      calculate(v) {
        const runs = v.runs
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          unique = [...new Set(runs)];
        return {
          summary: unique.length + " recibos de procesamiento",
          metrics: [
            {
              label: "Ejecuciones repetidas reutilizadas",
              value: runs.length - unique.length,
            },
          ],
          columns: ["ID de ejecución almacenado"],
          rows: unique.map((x) => [x]),
        };
      },
    },
  });
})();
