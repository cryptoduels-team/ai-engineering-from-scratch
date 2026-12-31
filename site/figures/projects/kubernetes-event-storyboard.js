(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-kubernetes-event-storyboard-1", {
    title: "Retardo de captura",
    steps: [
      {
        label: "Entradas",
        detail: "La ocurrencia y la observación son timestamps distintos.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "La ocurrencia y la observación son timestamps distintos.",
    lab: {
      controls: [
        {
          key: "occur",
          label: "Minuto de la última ocurrencia",
          type: "range",
          value: 3,
          min: 0,
          max: 10,
          step: 1,
        },
        {
          key: "observe",
          label: "Minuto observado",
          type: "range",
          value: 5,
          min: 0,
          max: 10,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary:
            v.observe >= v.occur
              ? "Retardo de captura " + (v.observe - v.occur) + " minutos"
              : "El orden del reloj necesita investigación",
          columns: ["Reloj", "Minuto"],
          rows: [
            ["ocurrencia", v.occur],
            ["observación", v.observe],
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-kubernetes-event-storyboard-2", {
    title: "Deduplicación de series",
    steps: [
      { label: "Entradas", detail: "Los snapshots de un UID usan el conteo máximo." },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Los snapshots de un UID usan el conteo máximo.",
    lab: {
      controls: [
        {
          key: "a",
          label: "Conteo del snapshot anterior",
          type: "range",
          value: 2,
          min: 0,
          max: 10,
          step: 1,
        },
        {
          key: "b",
          label: "Conteo del snapshot posterior",
          type: "range",
          value: 4,
          min: 0,
          max: 10,
          step: 1,
        },
        {
          key: "other",
          label: "Conteo de eventos distintos",
          type: "range",
          value: 1,
          min: 0,
          max: 10,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary: "Conteo agrupado " + (Math.max(v.a, v.b) + v.other),
          metrics: [
            { label: "Conteo retenido del mismo UID", value: Math.max(v.a, v.b) },
            { label: "Sobreconteo ingenuo", value: v.a + v.b + v.other },
          ],
          bars: [
            {
              label: "Total correcto",
              value: Math.max(v.a, v.b) + v.other,
              max: 20,
            },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-kubernetes-event-storyboard-3", {
    title: "Coincidencia de UID",
    steps: [
      { label: "Entradas", detail: "Los nombres no son identidad de objeto estable." },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Los nombres no son identidad de objeto estable.",
    lab: {
      controls: [
        {
          key: "event",
          label: "UID del objeto de evento",
          type: "text",
          value: "pod-old",
        },
        {
          key: "workload",
          label: "UID del snapshot",
          type: "text",
          value: "pod-new",
        },
        {
          key: "revision",
          label: "Revisión del snapshot",
          type: "text",
          value: "8",
        },
      ],
      calculate(v) {
        return {
          summary:
            v.event === v.workload
              ? "Revisión " + v.revision
              : "Revisión desconocida: UID no coincide",
          metrics: [{ label: "Coincidencia de identidad", value: v.event === v.workload }],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-kubernetes-event-storyboard-4", {
    title: "Redacción de contexto",
    steps: [
      {
        label: "Entradas",
        detail: "Solo un subconjunto explícito llega al asistente.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Solo un subconjunto explícito llega al asistente.",
    lab: {
      controls: [
        {
          key: "events",
          label: "Eventos crudos",
          type: "range",
          value: 5,
          min: 0,
          max: 20,
          step: 1,
        },
        {
          key: "repeated",
          label: "Snapshots repetidos",
          type: "range",
          value: 2,
          min: 0,
          max: 20,
          step: 1,
        },
      ],
      calculate(v) {
        const n = Math.max(0, v.events - v.repeated);
        return {
          summary: n + " identidades de evento distintas antes de agrupar",
          metrics: [
            { label: "Mensajes exportados", value: 0 },
            { label: "Campos spec exportados", value: 0 },
          ],
          bars: [{ label: "Identidades retenidas", value: n, max: 20 }],
        };
      },
    },
  });
})();
