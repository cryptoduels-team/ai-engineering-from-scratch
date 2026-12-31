(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-configuration-drift-explainer-1", {
    title: "Validación de escalares",
    steps: [
      {
        label: "Entradas",
        detail: "Los valores anidados necesitan un contrato de fusión explícito.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Los valores anidados necesitan un contrato de fusión explícito.",
    lab: {
      controls: [
        { key: "value", label: "Escalar JSON", type: "text", value: "30" },
      ],
      calculate(v) {
        const x = JSON.parse(v.value);
        const ok =
          x === null || ["string", "number", "boolean"].includes(typeof x);
        return {
          summary: ok ? "Escalar aceptado" : "Valor anidado rechazado",
          metrics: [{ label: "Aceptado", value: ok }],
          columns: ["Valor", "Tipo"],
          rows: [[JSON.stringify(x), x === null ? "null" : typeof x]],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-configuration-drift-explainer-2", {
    title: "Precedencia de capas",
    steps: [
      {
        label: "Entradas",
        detail: "Gana la última capa mientras el historial permanece visible.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Gana la última capa mientras el historial permanece visible.",
    lab: {
      controls: [
        {
          key: "base",
          label: "Timeout predeterminado",
          type: "range",
          value: 30,
          min: 0,
          max: 60,
          step: 1,
        },
        {
          key: "override",
          label: "Timeout que anula",
          type: "range",
          value: 5,
          min: 0,
          max: 60,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary: "Timeout efectivo " + v.override,
          metrics: [{ label: "Timeout sobrescrito", value: v.base }],
          columns: ["Fuente", "Valor"],
          rows: [
            ["defaults.json", v.base],
            ["env:TIMEOUT", v.override],
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-configuration-drift-explainer-3", {
    title: "Deriva observada",
    steps: [
      {
        label: "Entradas",
        detail: "Los valores ausentes y los explícitos tienen significados separados.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "Los valores ausentes y los explícitos tienen significados separados.",
    lab: {
      controls: [
        {
          key: "expected",
          label: "Timeout esperado",
          type: "range",
          value: 5,
          min: 0,
          max: 60,
          step: 1,
        },
        {
          key: "actual",
          label: "Timeout observado",
          type: "range",
          value: 30,
          min: 0,
          max: 60,
          step: 1,
        },
      ],
      calculate(v) {
        return {
          summary: v.expected === v.actual ? "igual" : "cambiado",
          metrics: [{ label: "Diferencia", value: v.actual - v.expected }],
          bars: [
            { label: "Esperado", value: v.expected, max: 60 },
            { label: "Observado", value: v.actual, max: 60 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-configuration-drift-explainer-4", {
    title: "Exportación redactada",
    steps: [
      {
        label: "Entradas",
        detail: "La clasificación ocurre antes de ocultar datos en pantalla.",
      },
      {
        label: "Calcular",
        detail: "Cambia una entrada para inspeccionar el resultado calculado.",
      },
    ],
    caption: "La clasificación ocurre antes de ocultar datos en pantalla.",
    lab: {
      controls: [
        { key: "key", label: "Clave", type: "text", value: "api_token" },
        { key: "old", label: "Esperado", type: "text", value: "before" },
        { key: "now", label: "Observado", type: "text", value: "after" },
      ],
      calculate(v) {
        const hide = /(password|secret|token|api[_-]?key|credential)/i.test(
          v.key,
        );
        return {
          summary: v.old === v.now ? "igual" : "cambiado",
          metrics: [{ label: "Redactado", value: hide }],
          columns: ["Clave", "Esperado", "Observado"],
          rows: [
            [v.key, hide ? "[REDACTADO]" : v.old, hide ? "[REDACTADO]" : v.now],
          ],
        };
      },
    },
  });
})();
