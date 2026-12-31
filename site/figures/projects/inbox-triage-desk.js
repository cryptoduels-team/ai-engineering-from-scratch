(function () {
  "use strict";
  const steps = [
    { label: "Entrada", detail: "Inspecciona los datos del mensaje original." },
    { label: "Regla", detail: "Aplica un contrato explícito." },
    { label: "Evidencia", detail: "Mantén el resultado inspeccionable." },
  ];
  window.AIFSProjectFigures.register("pj-inbox-triage-desk-1", {
    title: "¿Qué sobrevive al análisis de correo?",
    steps,
    caption:
      "Edita los campos del mensaje en texto plano. El decodificado MIME está implementado en Python; este laboratorio inspecciona el registro resultante.",
    lab: {
      controls: [
        {
          key: "sender",
          label: "Dirección del remitente",
          type: "text",
          value: "mira@example.invalid",
        },
        {
          key: "body",
          label: "Cuerpo en texto plano",
          type: "text",
          value: "¿Puedes imprimir seis etiquetas de mesa?",
        },
        {
          key: "hasId",
          label: "El mensaje tiene un ID",
          type: "checkbox",
          value: true,
        },
      ],
      calculate(v) {
        const valid = /^[^\s@]+@[^\s@]+$/.test(v.sender);
        return {
          summary: valid
            ? "Conserva el cuerpo junto a la identidad de su mensaje."
            : "Rechaza el registro antes de clasificarlo.",
          metrics: [
            {
              label: "Bytes del cuerpo",
              value: new TextEncoder().encode(v.body).length,
            },
            {
              label: "Identidad",
              value: v.hasId
                ? "Message-ID proporcionado"
                : "Se requiere respaldo por digest",
            },
          ],
          rows: [
            ["sender", v.sender],
            ["text", v.body],
            ["body_status", v.body.trim() ? "plain" : "no-plain-body"],
          ],
          columns: ["Campo", "Valor analizado"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-inbox-triage-desk-2", {
    title: "Una coincidencia de regla es evidencia, no certeza",
    steps,
    caption:
      "Las categorías en conflicto se vuelven inciertas. Cambia el mensaje e inspecciona las frases exactas.",
    lab: {
      controls: [
        {
          key: "text",
          label: "Cuerpo del mensaje",
          type: "text",
          value: "Confirma. Para tu información, la sala cambió.",
        },
      ],
      calculate(v) {
        const rules = {
          action: ["por favor", "puedes", "podrías", "confirma"],
          information: ["para tu información", "boletín", "recibo"],
        };
        const hits = [];
        for (const [category, phrases] of Object.entries(rules))
          for (const phrase of phrases) {
            const match = new RegExp("(?<!\\w)" + phrase + "(?!\\w)", "i").exec(
              v.text,
            );
            if (match) hits.push([category, match[0], String(match.index)]);
          }
        const categories = new Set(hits.map((h) => h[0]));
        const category =
          categories.size === 1 ? [...categories][0] : "uncertain";
        return {
          summary:
            category + " en cola; toda clasificación aún necesita revisión.",
          metrics: [
            { label: "Categorías coincidentes", value: categories.size },
            {
              label: "Prioridad",
              value: { action: 0, uncertain: 1, information: 2 }[category],
            },
          ],
          rows: hits.length ? hits : [["uncertain", "Ninguna frase coincidió", ""]],
          columns: ["Categoría", "Cita de origen", "Desplazamiento de inicio"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-inbox-triage-desk-3", {
    title: "Valida la cita antes de redactar",
    steps,
    caption:
      "Un borrador deja el compromiso en manos de una persona para que escriba. Una cita inventada detiene la propuesta.",
    lab: {
      controls: [
        {
          key: "source",
          label: "Cuerpo de origen",
          type: "text",
          value: "Por favor, trae dos sillas plegables.",
        },
        {
          key: "quote",
          label: "Cita de evidencia propuesta",
          type: "text",
          value: "dos sillas plegables",
        },
        {
          key: "sameMessage",
          label: "La decisión tiene un ID de mensaje coincidente",
          type: "checkbox",
          value: true,
        },
      ],
      calculate(v) {
        const found = v.quote.length > 0 && v.source.includes(v.quote);
        const valid = found && v.sameMessage;
        return {
          summary: valid
            ? "Crea un borrador no enviado con un marcador de respuesta editable."
            : "Rechaza la decisión; la identidad y la evidencia exacta deben coincidir ambas.",
          metrics: [
            { label: "Cita encontrada", value: found ? "sí" : "no" },
            { label: "Mensajes enviados", value: 0 },
          ],
          rows: [
            ["Origen", v.source],
            ["Respuesta del borrador", "[Escribe y revisa tu respuesta aquí.]"],
          ],
          columns: ["Registro", "Texto"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-inbox-triage-desk-4", {
    title: "Construye la cola de revisión",
    steps,
    caption:
      "Los conteos cambian la cola y el total de borradores. Las categorías permanecen separadas de la identidad del hilo.",
    lab: {
      controls: [
        {
          key: "action",
          label: "Mensajes de acción",
          type: "range",
          value: 3,
          min: 0,
          max: 20,
        },
        {
          key: "uncertain",
          label: "Mensajes inciertos",
          type: "range",
          value: 2,
          min: 0,
          max: 20,
        },
        {
          key: "information",
          label: "Mensajes de información",
          type: "range",
          value: 5,
          min: 0,
          max: 20,
        },
      ],
      calculate(v) {
        const rows = ["action", "uncertain", "information"].map((key, i) => [
          String(i),
          key,
          String(v[key]),
        ]);
        const count = v.action + v.uncertain + v.information;
        return {
          summary: `Exporta ${count} entradas de revisión y ${count} borradores no enviados.`,
          metrics: [
            { label: "Archivos de borrador", value: count },
            { label: "Mensajes enviados", value: 0 },
          ],
          bars: rows.map((r) => ({
            label: r[1],
            value: Number(r[2]),
            max: 20,
          })),
          rows,
          columns: ["Prioridad", "Categoría", "Mensajes"],
        };
      },
    },
  });
})();
