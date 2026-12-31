(function () {
  "use strict";
  const steps = [
    { label: "Validar", detail: "Aplica el límite determinista compartido." },
    { label: "Elige", detail: "Mantén separados la ruta y la capacidad." },
    {
      label: "Conserva",
      detail: "Almacena evidencia inspeccionable y estado de la respuesta.",
    },
  ];
  window.AIFSProjectFigures.register("pj-support-agent-with-google-adk-1", {
    title: "Redacta antes de cualquier solicitud al modelo",
    steps,
    caption:
      "Los dos patrones documentados son un ejemplo limitado, no un filtro de privacidad completo.",
    lab: {
      controls: [
        {
          key: "text",
          label: "Texto del ticket",
          type: "text",
          value: "factura para learner@example.invalid api_key=EXAMPLE_VALUE",
        },
      ],
      calculate(v) {
        const clean = v.text
          .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
          .replace(/(api[_ -]?key\s*[:=]\s*)\S+/gi, "$1[redacted]");
        const valid = v.text.trim() && v.text.length <= 10000;
        return {
          summary: valid
            ? "Solo el texto limpiado puede entrar a la sesión."
            : "Rechaza el ticket.",
          metrics: [
            { label: "Caracteres de entrada", value: v.text.length },
            {
              label: "Cambiado por el filtro",
              value: clean === v.text ? "no" : "sí",
            },
          ],
          rows: [["Ticket limpiado", clean]],
          columns: ["Límite", "Texto"],
        };
      },
    },
  });
  const routes = {
    billing: ["factura", "reembolso", "pago"],
    access: ["clave", "acceso", "cuenta"],
    platform: ["latencia", "error", "indisponibilidad"],
  };
  const tools = {
    billing: "read_invoice",
    access: "read_account",
    platform: "read_status",
  };
  function route(text) {
    const words = new Set(text.toLowerCase().match(/\w+/g) || []),
      scores = Object.entries(routes)
        .map(([key, terms]) => [key, terms.filter((t) => words.has(t)).length])
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return {
      scores,
      selected:
        !scores[0][1] || scores[0][1] === scores[1][1] ? "humano" : scores[0][0],
    };
  }
  window.AIFSProjectFigures.register("pj-support-agent-with-google-adk-2", {
    title: "Separa la puntuación de enrutamiento del permiso",
    steps,
    caption:
      "En caso de empate, escala. Un especialista válido no puede usar la herramienta de otro especialista.",
    lab: {
      controls: [
        {
          key: "text",
          label: "Texto del ticket",
          type: "text",
          value: "factura acceso",
        },
        {
          key: "tool",
          label: "Capacidad solicitada",
          type: "select",
          value: "read_invoice",
          options: Object.values(tools).map((value) => ({
            value,
            label: value,
          })),
        },
      ],
      calculate(v) {
        const r = route(v.text),
          allowed = tools[r.selected] === v.tool;
        let summary = "Rechaza la capacidad solicitada.";
        if (r.selected === "humano")
          summary = "Escala antes de que se ejecute un modelo o una capacidad de lectura.";
        else if (allowed) summary = "Autoriza " + v.tool;
        return {
          summary,
          metrics: [
            { label: "Ruta", value: r.selected },
            { label: "Permitido", value: allowed ? "sí" : "no" },
          ],
          bars: r.scores.map(([label, value]) => ({ label, value, max: 3 })),
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-support-agent-with-google-adk-3", {
    title: "Una respuesta debe sobrevivir la transición",
    steps,
    caption:
      "Los estados terminales no pueden aceptar otro evento. El enrutamiento humano permite escalación, no una respuesta automática.",
    lab: {
      controls: [
        {
          key: "state",
          label: "Estado actual",
          type: "select",
          value: "routed",
          options: ["received", "routed", "answered", "escalated"].map(
            (value) => ({ value, label: value }),
          ),
        },
        {
          key: "event",
          label: "Evento",
          type: "select",
          value: "respond",
          options: ["classify", "respond", "escalate"].map((value) => ({
            value,
            label: value,
          })),
        },
        { key: "human", label: "Ruta humana", type: "checkbox", value: false },
        {
          key: "text",
          label: "Texto de la respuesta",
          type: "text",
          value: "Usa la referencia de la factura del recibo.",
        },
      ],
      calculate(v) {
        const next = {
          received: { classify: "routed" },
          routed: { respond: "answered", escalate: "escalated" },
        }[v.state]?.[v.event];
        const valid =
          next && !(v.event === "respond" && (v.human || !v.text.trim()));
        return {
          summary: valid
            ? "Transición a " + next
            : "Rechaza la transición y preserva el estado anterior.",
          metrics: [{ label: "Estado siguiente", value: valid ? next : v.state }],
          rows: [
            [
              "Respuesta conservada",
              valid && v.event === "respond" ? v.text.trim() : "ninguno",
            ],
          ],
          columns: ["Campo de sesión", "Valor"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-support-agent-with-google-adk-4", {
    title: "Aplica la misma compuerta antes de ADK",
    steps,
    caption:
      "Las pruebas reales del SDK establecen el comportamiento del grafo. Un modelo fixture determinista está etiquetado; no establece la calidad del modelo de lenguaje.",
    lab: {
      controls: [
        {
          key: "text",
          label: "Tema del ticket",
          type: "text",
          value: "cuenta de acceso",
        },
        {
          key: "proposed",
          label: "Ruta propuesta por el modelo",
          type: "select",
          value: "access",
          options: ["billing", "access", "platform"].map((value) => ({
            value,
            label: value,
          })),
        },
      ],
      calculate(v) {
        const r = route(v.text);
        const valid = r.selected !== "humano" && r.selected === v.proposed;
        let summary = "Rechaza la sobrescritura de ruta antes de ejecutar ADK.";
        if (r.selected === "humano")
          summary = "Escalación humana: sin llamadas al modelo ADK.";
        else if (valid)
          summary =
            "Ejecuta triage y especialista con texto limpiado y orientación autorizada.";
        return {
          summary,
          metrics: [
            { label: "Ruta permitida", value: r.selected },
            { label: "Llamadas al modelo", value: valid ? 2 : 0 },
          ],
          rows: [
            ["Capacidad de lectura", valid ? tools[r.selected] : "ninguno"],
            [
              "Estado de la respuesta",
              valid ? "respondido con borrador conservado" : "sin respuesta automática",
            ],
          ],
          columns: ["Resultado de la compuerta", "Valor"],
        };
      },
    },
  });
})();
