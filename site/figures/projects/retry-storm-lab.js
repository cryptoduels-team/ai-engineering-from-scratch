(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-retry-storm-lab-1", {
    title: "Capacidad de ráfaga",
    steps: [
      {
        label: "Entradas",
        detail: "Un solo bucket exacto de reloj limita las llamadas iniciales aceptadas.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Un solo bucket exacto de reloj limita las llamadas iniciales aceptadas.",
    lab: {
      controls: [
        {
          key: "clients",
          label: "Clientes",
          type: "range",
          value: 20,
          min: 0,
          max: 50,
          step: 1,
        },
        {
          key: "capacity",
          label: "Capacidad por milisegundo",
          type: "range",
          value: 5,
          min: 0,
          max: 50,
          step: 1,
        },
      ],
      calculate(v) {
        const ok = Math.min(v.clients, v.capacity);
        return {
          summary: ok + " tienen éxito; " + (v.clients - ok) + " fallan",
          bars: [
            { label: "Aceptadas", value: ok, max: 50 },
            { label: "Rechazadas", value: v.clients - ok, max: 50 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-retry-storm-lab-2", {
    title: "Backoff acotado",
    steps: [
      {
        label: "Entradas",
        detail: "Esperas exponenciales con tope antes de cada reintento.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Esperas exponenciales con tope antes de cada reintento.",
    lab: {
      controls: [
        {
          key: "base",
          label: "Milisegundos base",
          type: "range",
          value: 10,
          min: 0,
          max: 50,
          step: 1,
        },
        {
          key: "cap",
          label: "Tope en milisegundos",
          type: "range",
          value: 80,
          min: 0,
          max: 200,
          step: 1,
        },
      ],
      calculate(v) {
        const cap = Math.max(v.base, v.cap);
        return {
          summary: "Tope " + cap + "ms",
          columns: ["Reintento", "Espera ms"],
          rows: [1, 2, 3, 4].map((i) => [
            i,
            Math.min(cap, v.base * 2 ** (i - 1)),
          ]),
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-retry-storm-lab-3", {
    title: "Amplificación compartida",
    steps: [
      { label: "Entradas", detail: "Llamadas iniciales más reintentos admitidos." },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Llamadas iniciales más reintentos admitidos.",
    lab: {
      controls: [
        {
          key: "clients",
          label: "Clientes",
          type: "range",
          value: 20,
          min: 0,
          max: 50,
          step: 1,
        },
        {
          key: "budget",
          label: "Tope compartido de reintentos",
          type: "range",
          value: 12,
          min: 0,
          max: 100,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary: "A lo más " + (v.clients + v.budget) + " intentos",
          metrics: [
            {
              label: "Amplificación máxima",
              value: v.clients
                ? ((v.clients + v.budget) / v.clients).toFixed(2)
                : 0,
            },
          ],
          bars: [
            { label: "Iniciales", value: v.clients, max: 150 },
            { label: "Reintentos", value: v.budget, max: 150 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-retry-storm-lab-4", {
    title: "Recibo observado",
    steps: [
      {
        label: "Entradas",
        detail: "Cuenta las llamadas reales independientemente de los contadores declarados.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Cuenta las llamadas reales independientemente de los contadores declarados.",
    lab: {
      controls: [
        {
          key: "initial",
          label: "Llamadas iniciales",
          type: "range",
          value: 20,
          min: 0,
          max: 50,
          step: 1,
        },
        {
          key: "retried",
          label: "Reintentos observados",
          type: "range",
          value: 12,
          min: 0,
          max: 50,
          step: 1,
        },
        {
          key: "success",
          label: "Clientes con éxito",
          type: "range",
          value: 12,
          min: 0,
          max: 50,
          step: 1,
        },
      ],
      calculate(v) {
        const s = Math.min(v.initial, v.success),
          calls = v.initial + v.retried;
        return {
          summary: calls + " intentos HTTP reales",
          metrics: [
            { label: "Éxitos", value: s },
            {
              label: "Amplificación",
              value: v.initial ? (calls / v.initial).toFixed(2) : 0,
            },
          ],
          bars: [
            {
              label: "Clientes recuperados",
              value: s,
              max: Math.max(1, v.initial),
            },
          ],
        };
      },
    },
  });
})();
