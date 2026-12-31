(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-hedged-request-lab-1", {
    title: "Percentiles de rango más cercano",
    steps: [
      {
        label: "Entradas",
        detail: "Las muestras pequeñas hacen gruesos los percentiles de cola.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Las muestras pequeñas hacen gruesos los percentiles de cola.",
    lab: {
      controls: [
        {
          key: "samples",
          label: "Muestras de latencia ms",
          type: "text",
          value: "2,4,10,20,80",
        },
      ],
      calculate(v) {
        const a = v.samples
          .split(",")
          .map(Number)
          .sort((a, b) => a - b);
        if (a.some((x) => !Number.isFinite(x) || x < 0))
          throw Error("Muestra inválida");
        return {
          summary: a.length + " muestras",
          metrics: [
            { label: "P50 ms", value: a[Math.ceil(a.length * 0.5) - 1] },
            { label: "P95 ms", value: a[Math.ceil(a.length * 0.95) - 1] },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-hedged-request-lab-2", {
    title: "Temporizador de hedge",
    steps: [
      {
        label: "Entradas",
        detail: "Un segundo intento comienza solo si el primero no ha ganado.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Un segundo intento comienza solo si el primero no ha ganado.",
    lab: {
      controls: [
        {
          key: "primary",
          label: "Latencia primaria ms",
          type: "range",
          value: 80,
          min: 0,
          max: 200,
          step: 1,
        },
        {
          key: "secondary",
          label: "Latencia secundaria ms",
          type: "range",
          value: 5,
          min: 0,
          max: 200,
          step: 1,
        },
        {
          key: "delay",
          label: "Retardo de hedge ms",
          type: "range",
          value: 10,
          min: 0,
          max: 200,
          step: 1,
        },
      ],
      calculate(v) {
        const launched = v.primary > v.delay,
          win = launched
            ? Math.min(v.primary, v.delay + v.secondary)
            : v.primary;
        return {
          summary: "Ganador en " + win + "ms",
          metrics: [{ label: "Llamadas lanzadas", value: launched ? 2 : 1 }],
          bars: [
            { label: "Línea base", value: v.primary, max: 400 },
            { label: "Con hedge", value: win, max: 400 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-hedged-request-lab-3", {
    title: "Evidencia de cancelación",
    steps: [
      {
        label: "Entradas",
        detail: "La cancelación del cliente y el trabajo del servidor completado son separados.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "La cancelación del cliente y el trabajo del servidor completado son separados.",
    lab: {
      controls: [
        {
          key: "started",
          label: "Peticiones de servicio iniciadas",
          type: "range",
          value: 2,
          min: 0,
          max: 5,
          step: 1,
        },
        {
          key: "cancelled",
          label: "Cancelaciones del cliente",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
          step: 1,
        },
      ],
      calculate(v) {
        const c = Math.min(v.started, v.cancelled);
        return {
          summary: "El servidor aún puede completar las " + v.started + " peticiones",
          metrics: [
            { label: "Observaciones de cancelación del cliente", value: c },
            { label: "Trabajo probado salvado", value: 0 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-hedged-request-lab-4", {
    title: "Ratio de trabajo",
    steps: [
      {
        label: "Entradas",
        detail: "Cuenta todos los intentos lanzados antes de comparar latencia.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Cuenta todos los intentos lanzados antes de comparar latencia.",
    lab: {
      controls: [
        {
          key: "baseline",
          label: "Llamadas de línea base",
          type: "range",
          value: 3,
          min: 0,
          max: 20,
          step: 1,
        },
        {
          key: "hedged",
          label: "Llamadas con hedge",
          type: "range",
          value: 6,
          min: 0,
          max: 40,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary: v.baseline
            ? (v.hedged / v.baseline).toFixed(2) + "x de trabajo de petición"
            : "Sin denominador de línea base",
          metrics: [
            { label: "Peticiones adicionales", value: v.hedged - v.baseline },
          ],
          bars: [
            { label: "Línea base", value: v.baseline, max: 40 },
            { label: "Con hedge", value: v.hedged, max: 40 },
          ],
        };
      },
    },
  });
})();
