(function () {
  "use strict";
  const steps = [
    {
      label: "Instantánea",
      detail: "Conserva la fuente declarada y la política de extracción.",
    },
    { label: "Calcular", detail: "Aplica transformaciones acotadas e inspeccionables." },
    { label: "Reporte", detail: "Preserva evidencia exacta del cambio." },
  ];
  const blocks = (s) =>
    s
      .split("|")
      .map((x) => x.trim().replace(/\s+/g, " "))
      .filter(Boolean);
  const diff = (a, b) => {
    const left = new Map(),
      right = new Map();
    for (const x of a) left.set(x, (left.get(x) || 0) + 1);
    for (const x of b) right.set(x, (right.get(x) || 0) + 1);
    let common = 0;
    const rows = [];
    for (const x of [...new Set([...a, ...b])].sort()) {
      const l = left.get(x) || 0,
        r = right.get(x) || 0;
      common += Math.min(l, r);
      rows.push([
        x,
        String(l),
        String(r),
        r > l ? "añadidos " + (r - l) : l > r ? "eliminados " + (l - r) : "sin cambio",
      ]);
    }
    return { rows, common };
  };
  window.AIFSProjectFigures.register("pj-web-change-brief-1", {
    title: "Filtra bloques legibles explícitamente",
    steps,
    caption:
      "Usa | entre bloques ya extraídos. Este laboratorio muestra filtrado de frases tras el escaneo HTML.",
    lab: {
      controls: [
        {
          key: "text",
          label: "Bloques extraídos separados por |",
          type: "text",
          value: "Community workshop | Updated today 15:00 | Bring a mug",
        },
        {
          key: "ignore",
          label: "Frase a ignorar",
          type: "text",
          value: "updated today",
        },
      ],
      calculate(v) {
        const input = blocks(v.text),
          phrase = v.ignore.trim().toLowerCase();
        const kept = input.filter(
          (x) => !phrase || !x.toLowerCase().includes(phrase),
        );
        return {
          summary: `Conserva ${kept.length} de ${input.length} bloques legibles.`,
          metrics: [
            { label: "Bloques eliminados", value: input.length - kept.length },
          ],
          rows: input.map((x) => [x, kept.includes(x) ? "conservado" : "filtrado"]),
          columns: ["Bloque", "Decisión"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-web-change-brief-2", {
    title: "Cuenta ocurrencias de texto, no solo pertenencia",
    steps,
    caption:
      "Usa | entre bloques. Reordenar no cuenta como cambio de texto, pero sí cuentan los conteos duplicados.",
    lab: {
      controls: [
        {
          key: "before",
          label: "Bloques antes",
          type: "text",
          value: "A | A | B",
        },
        {
          key: "after",
          label: "Bloques después",
          type: "text",
          value: "A | B | C",
        },
      ],
      calculate(v) {
        const a = blocks(v.before),
          b = blocks(v.after),
          r = diff(a, b);
        return {
          summary: `${r.common} ocurrencias de bloque sin cambio.`,
          metrics: [
            { label: "Bloques antes", value: a.length },
            { label: "Bloques después", value: b.length },
          ],
          rows: r.rows,
          columns: ["Texto exacto", "Conteo antes", "Conteo después", "Cambio"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-web-change-brief-3", {
    title: "No aceptes un fetch fallido como línea base",
    steps,
    caption:
      "Éxito HTTP, media soportada, tamaño y cancelación son puertas independientes.",
    lab: {
      controls: [
        {
          key: "status",
          label: "Estado HTTP",
          type: "select",
          value: "200",
          options: [
            { value: "200", label: "200 OK" },
            { value: "503", label: "503 No disponible" },
            { value: "404", label: "404 No encontrado" },
          ],
        },
        {
          key: "bytes",
          label: "Bytes de la respuesta",
          type: "number",
          value: 125000,
          min: 0,
          max: 4000000,
          step: 1000,
        },
        {
          key: "html",
          label: "Content-Type HTML",
          type: "checkbox",
          value: true,
        },
        {
          key: "cancelled",
          label: "Petición cancelada",
          type: "checkbox",
          value: false,
        },
      ],
      calculate(v) {
        const checks = [
          ["Estado 200", v.status === "200"],
          ["Tipo HTML", v.html],
          ["A lo más 2 MB", v.bytes <= 2000000],
          ["Sin cancelar", !v.cancelled],
        ];
        const accepted = checks.every((x) => x[1]);
        return {
          summary: accepted
            ? "El fetch es elegible para extracción. El reemplazo de la línea base sigue siendo explícito."
            : "Conserva la línea base anterior y reporta el fallo del fetch.",
          metrics: [
            { label: "Puertas superadas", value: checks.filter((x) => x[1]).length },
            { label: "Reemplazos de línea base", value: 0 },
          ],
          rows: checks.map(([k, ok]) => [k, ok ? "pasa" : "falla"]),
          columns: ["Puerta", "Resultado"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-web-change-brief-4", {
    title: "Muestra el enunciado cambiado en sí",
    steps,
    caption:
      "El reporte lleva texto exacto y conteos. No infiere la intención del publicador.",
    lab: {
      controls: [
        {
          key: "before",
          label: "Enunciado anterior",
          type: "text",
          value: "El taller comienza a las 14:00.",
        },
        {
          key: "after",
          label: "Enunciado actual",
          type: "text",
          value: "El taller comienza a las 15:00.",
        },
      ],
      calculate(v) {
        const r = diff(blocks(v.before), blocks(v.after));
        return {
          summary:
            v.before.trim() === v.after.trim()
              ? "Sin cambio de texto."
              : "Revisa lado a lado los enunciados eliminados y añadidos.",
          metrics: [{ label: "Ocurrencias sin cambio", value: r.common }],
          rows: r.rows,
          columns: ["Evidencia exacta", "Antes", "Después", "Acción del reporte"],
        };
      },
    },
  });
})();
