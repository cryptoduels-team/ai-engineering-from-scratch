(function () {
  "use strict";
  const steps = [
    { label: "Contrato", detail: "Valida la entrada y las acciones seleccionadas." },
    { label: "Estado", detail: "Mantén esperando distinto de fallo." },
    { label: "Efecto", detail: "Invoca tools solo después de la puerta requerida." },
  ];
  window.AIFSProjectFigures.register("pj-typed-workflow-agent-with-mastra-1", {
    title: "Los tipos necesitan validación en runtime",
    steps,
    caption:
      "Este clasificador de palabras clave es una línea base inspeccionable; no es un sistema de autorización.",
    lab: {
      controls: [
        { key: "id", label: "ID del ticket", type: "text", value: "workshop-42" },
        {
          key: "text",
          label: "Mensaje",
          type: "text",
          value: "Actualiza la etiqueta del equipo del taller",
        },
      ],
      calculate(v) {
        const valid = v.id.trim() && v.text.trim() && v.text.length <= 10000;
        const intent = /\b(actualiza|elimina|cambia|cancela)\b/i.test(v.text)
          ? "escritura"
          : "lectura";
        return {
          summary: valid
            ? "Ticket validado con intención de " + intent + "."
            : "Rechaza el ticket mal formado antes de planar.",
          metrics: [
            { label: "Caracteres", value: v.text.length },
            { label: "Intención", value: valid ? intent : "ninguna" },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-typed-workflow-agent-with-mastra-2", {
    title: "La aprobación sigue a la tool seleccionada",
    steps,
    caption:
      "Un checkpoint guardado no puede desactivar la aprobación cambiando solo su flag.",
    lab: {
      controls: [
        {
          key: "tool",
          label: "Acción seleccionada",
          type: "select",
          value: "update",
          options: [
            { value: "lookup", label: "lookup" },
            { value: "update", label: "update" },
          ],
        },
        {
          key: "required",
          label: "flag requiresApproval",
          type: "checkbox",
          value: true,
        },
      ],
      calculate(v) {
        const expected = v.tool === "update",
          valid = expected === v.required;
        return {
          summary: valid
            ? "El contrato del plan es internamente consistente."
            : "Rechaza el checkpoint editado.",
          metrics: [
            { label: "Flag esperado", value: String(expected) },
            { label: "Flag almacenado", value: String(v.required) },
          ],
          rows: [[v.tool, expected ? "revisión antes de efectos" : "solo lectura"]],
          columns: ["Acción", "Política"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-typed-workflow-agent-with-mastra-3", {
    title: "Presupuesta llamadas fallidas además de exitosas",
    steps,
    caption:
      "El runtime scratch suspende antes de la mutación. Reintentar una escritura real aún necesita idempotencia.",
    lab: {
      controls: [
        {
          key: "write",
          label: "El plan contiene update",
          type: "checkbox",
          value: true,
        },
        {
          key: "approved",
          label: "Aprobación suministrada",
          type: "checkbox",
          value: false,
        },
        {
          key: "failures",
          label: "Fallos antes del éxito",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
        },
        {
          key: "budget",
          label: "Presupuesto compartido de llamadas",
          type: "range",
          value: 3,
          min: 1,
          max: 5,
        },
      ],
      calculate(v) {
        const paused = v.write && !v.approved;
        const calls = paused ? 0 : Math.min(v.failures + 1, 2, v.budget);
        const ok = !paused && v.failures < 2 && v.failures + 1 <= v.budget;
        let summary = "Falló tras el límite de intentos o llamadas.";
        if (paused) summary = "Suspendido antes de la primera llamada de tool.";
        else if (ok) summary = "Completa con un resultado utilizable.";
        return {
          summary,
          metrics: [
            { label: "Llamadas observadas", value: calls },
            { label: "Intentos por acción", value: 2 },
          ],
          bars: [{ label: "Llamadas consumidas", value: calls, max: v.budget }],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-typed-workflow-agent-with-mastra-4", {
    title: "Reanuda el plan almacenado, no una petición nueva",
    steps,
    caption:
      "El SDK real almacena la suspensión en SQLite. Estos controles modelan la puerta de aprobación alrededor del plan restaurado.",
    lab: {
      controls: [
        {
          key: "approved",
          label: "El revisor aprobó",
          type: "checkbox",
          value: false,
        },
        {
          key: "ticket",
          label: "El ID del ticket coincide",
          type: "checkbox",
          value: true,
        },
        {
          key: "digest",
          label: "El digest del plan coincide",
          type: "checkbox",
          value: true,
        },
        {
          key: "stored",
          label: "La run existe en el almacén local",
          type: "checkbox",
          value: true,
        },
      ],
      calculate(v) {
        let status = "éxito";
        if (!v.stored) status = "run faltante";
        else if (!v.approved) status = "suspendido";
        else if (!v.ticket || !v.digest) status = "falló";
        let summary = "Rechaza la recuperación o una aprobación que no coincida.";
        if (status === "éxito")
          summary = "Reanuda execute con la acción y la consulta originales.";
        else if (status === "suspendido")
          summary = "Mantén la aprobación pendiente y no ejecutes ningún efecto.";
        return {
          summary,
          metrics: [
            { label: "Resultado del SDK", value: status },
            { label: "Llamadas de tool", value: status === "éxito" ? 1 : 0 },
          ],
          rows: [
            ["Contexto persistente", "runId, ticketId, planHash, plan"],
            [
              "Identidad del revisor",
              "Debe ser autenticada por la aplicación integradora",
            ],
          ],
          columns: ["Frontera", "Datos almacenados o requeridos"],
        };
      },
    },
  });
})();
