(function () {
  "use strict";
  const steps = [
    {
      label: "Fuente",
      detail: "Mantén visibles el pasaje y la política creada a mano.",
    },
    { label: "Decisión", detail: "Aplica el contrato determinista enunciado." },
    { label: "Revisión", detail: "Explica el resultado con evidencia." },
  ];
  const norm = (s) =>
    s
      .normalize("NFKC")
      .toLocaleLowerCase("en-US")
      .trim()
      .replace(/[.!?]+$/u, "")
      .replace(/\s+/gu, " ");
  window.AIFSProjectFigures.register("pj-source-grounded-study-coach-1", {
    title: "Una respuesta necesita una cita de respaldo",
    steps,
    caption:
      "El mazo valida evidencia exacta de respuesta antes de preguntar una cuestión.",
    lab: {
      controls: [
        {
          key: "source",
          label: "Pasaje de origen",
          type: "text",
          value: "Cada paquete registra el año de cosecha.",
        },
        {
          key: "answer",
          label: "Respuesta canónica",
          type: "text",
          value: "año de cosecha",
        },
        {
          key: "start",
          label: "Inicio de la evidencia",
          type: "number",
          value: 0,
          min: 0,
          max: 1000,
        },
        {
          key: "end",
          label: "Fin de la evidencia",
          type: "number",
          value: 40,
          min: 0,
          max: 1000,
        },
      ],
      calculate(v) {
        const bounds =
          Number.isInteger(v.start) &&
          Number.isInteger(v.end) &&
          v.start >= 0 &&
          v.end > v.start &&
          v.end <= v.source.length;
        const quote = bounds ? v.source.slice(v.start, v.end) : "";
        const valid = bounds && v.answer.trim() && quote.includes(v.answer);
        return {
          summary: valid
            ? "La respuesta canónica tiene una ubicación de origen válida."
            : "Rechaza esta tarjeta: repara sus offsets o la evidencia de respuesta.",
          metrics: [
            { label: "Longitud UTF-16 del origen", value: v.source.length },
            { label: "Offsets válidos", value: bounds ? "sí" : "no" },
          ],
          rows: [
            ["Cita", quote || "(rango inválido)"],
            ["Respuesta esperada", v.answer],
          ],
          columns: ["Campo", "Texto"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-source-grounded-study-coach-2", {
    title: "Califica el contrato de respuesta exacta",
    steps,
    caption:
      "Una paráfrasis correcta puede necesitar revisión manual. Esta línea base no califica significado arbitrario.",
    lab: {
      controls: [
        {
          key: "answer",
          label: "Respuesta canónica",
          type: "text",
          value: "sobres de papel",
        },
        {
          key: "response",
          label: "Respuesta del aprendiz",
          type: "text",
          value: " SOBRES   DE PAPEL! ",
        },
        {
          key: "variant",
          label: "Variante aprobada por el autor",
          type: "text",
          value: "un sobre de papel",
        },
      ],
      calculate(v) {
        const response = norm(v.response);
        const correct =
          Boolean(response) &&
          (response === norm(v.answer) ||
            (Boolean(v.variant.trim()) && response === norm(v.variant)));
        return {
          summary: correct
            ? "Aceptada por la política explícita de coincidencia de cadenas."
            : "Revisa el origen y compara la respuesta esperada.",
          metrics: [{ label: "Aceptada", value: correct ? "sí" : "no" }],
          rows: [
            ["Esperada", norm(v.answer)],
            ["Respuesta", response],
            ["Variante aprobada", norm(v.variant)],
          ],
          columns: ["Comparación", "Texto normalizado"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-source-grounded-study-coach-3", {
    title: "Calcula la próxima fecha de repaso",
    steps,
    caption:
      "Esta es una política de enseñanza visible. La corrección cambia el intervalo; no establece calidad de aprendizaje.",
    lab: {
      controls: [
        {
          key: "box",
          label: "Caja actual",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
        },
        {
          key: "correct",
          label: "Respuesta aceptada",
          type: "checkbox",
          value: true,
        },
        {
          key: "date",
          label: "Fecha del intento",
          type: "text",
          value: "2026-09-02",
        },
      ],
      calculate(v) {
        const time = Date.parse(v.date + "T00:00:00Z");
        const valid =
          /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
          Number.isFinite(time) &&
          new Date(time).toISOString().slice(0, 10) === v.date;
        if (!valid)
          return { summary: "Rechaza una fecha de calendario inválida.", metrics: [] };
        const box = v.correct ? Math.min(5, v.box + 1) : 0;
        const interval = v.correct ? 2 ** (box - 1) : 1;
        return {
          summary:
            "Próximo vencimiento: " +
            new Date(time + interval * 86400000).toISOString().slice(0, 10),
          metrics: [
            { label: "Caja siguiente", value: box },
            { label: "Intervalo en días", value: interval },
          ],
          bars: [{ label: "Intervalo de repaso", value: interval, max: 16 }],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-source-grounded-study-coach-4", {
    title: "Elige la cola vencida para un reporte",
    steps,
    caption:
      "El pasaje de origen sigue disponible en cada tarjeta de práctica. La página registra las respuestas tecleadas reales localmente y descarga el registro de intentos para la próxima ejecución de CLI.",
    lab: {
      controls: [
        {
          key: "day",
          label: "Día del reporte en septiembre",
          type: "range",
          value: 3,
          min: 1,
          max: 10,
        },
      ],
      calculate(v) {
        const rows = [
          ["sorting", 1],
          ["harvest-year", 3],
          ["storage", 4],
        ].map(([id, day]) => [
          id,
          "2026-09-" + String(day).padStart(2, "0"),
          v.day >= day ? "vence" : "después",
        ]);
        const count = rows.filter((r) => r[2] === "vence").length;
        return {
          summary: `Muestra ${count} tarjetas vencidas para el ${v.day} de septiembre.`,
          metrics: [
            { label: "Tarjetas vencidas", value: count },
            { label: "Tarjetas futuras", value: 3 - count },
          ],
          rows,
          columns: ["Tarjeta", "Fecha de vencimiento", "Cola"],
        };
      },
    },
  });
})();
