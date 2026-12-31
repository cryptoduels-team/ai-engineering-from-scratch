(function () {
  "use strict";
  const controls = [
    { key: "owner", label: "Responsable", type: "text", value: "Mira" },
    { key: "due", label: "Fecha de vencimiento", type: "text", value: "2026-10-01" },
    { key: "today", label: "Fecha de revisión", type: "text", value: "2026-09-29" },
    {
      key: "task",
      label: "Tarea",
      type: "text",
      value: "Actualiza la guía de migración",
    },
    {
      key: "approved",
      label: "El revisor aprobó explícitamente",
      type: "checkbox",
      value: false,
    },
    {
      key: "copies",
      label: "Menciones repetidas de la fuente",
      type: "range",
      value: 2,
      min: 1,
      max: 5,
      step: 1,
    },
  ];
  const calculate = function (v, stepIndex) {
    const dateOk = (s) =>
      /^\d{4}-\d{2}-\d{2}$/.test(s) &&
      !isNaN(Date.parse(s + "T00:00:00Z")) &&
      new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
    const missing = v.owner === "?" || v.due === "?",
      invalid = v.due !== "?" && !dateOk(v.due),
      ready = !missing && !invalid && v.task.trim().length > 0,
      exported = ready && v.approved;
    return {
      summary: invalid
        ? "Rechaza una fecha de calendario imposible"
        : missing
          ? "Mantén el compromiso pendiente con marcas de campo faltante"
          : exported
            ? "Un compromiso aprobado puede entrar al CSV"
            : "Listo para revisión; aún se requiere aprobación",
      metrics: [
        { label: "Citaciones de la fuente conservadas", value: v.copies },
        {
          label: "Vencido",
          value: dateOk(v.due) && dateOk(v.today) && v.due < v.today,
        },
      ],
      bars: [
        { label: "Menciones", value: v.copies, max: 5 },
        { label: "Compromisos deduplicados", value: 1, max: 5 },
        { label: "Filas aprobadas exportadas", value: exported ? 1 : 0, max: 5 },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-meeting-notes-to-actions-1",
    Object.assign(
      {
        title: "Analiza registros de acción explícitos con procedencia de línea",
        steps: [
          { label: "Líneas", detail: "Enumera las líneas originales de la nota." },
          { label: "Marcador", detail: "Acepta solo registros ACTION explícitos." },
          {
            label: "Procedencia",
            detail: "Conserva la línea cruda y su número.",
          },
        ],
        caption:
          "Analiza líneas ACTION, conserva los números de línea del origen y rechaza líneas marcadas mal formadas..",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-meeting-notes-to-actions-2",
    Object.assign(
      {
        title: "Valida responsables y fechas de calendario",
        steps: [
          {
            label: "Campos",
            detail: "Comprueba el texto de la tarea y los marcadores explícitos de desconocido.",
          },
          { label: "Calendario", detail: "Analiza la fecha ISO real." },
          { label: "Marcas", detail: "Mantén visibles los compromisos faltantes." },
        ],
        caption: "Valida responsable, tarea y fecha ISO.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-meeting-notes-to-actions-3",
    Object.assign(
      {
        title: "Deduplica compromisos exactos sin perder citaciones",
        steps: [
          { label: "Clave", detail: "Normaliza los tres campos del compromiso." },
          { label: "Grupo", detail: "Fusiona solo claves exactas." },
          { label: "Citaciones", detail: "Conserva cada línea original." },
        ],
        caption:
          "Fusiona duplicados normalizados exactos y ordena los números de línea de procedencia.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-meeting-notes-to-actions-4",
    Object.assign(
      {
        title: "Publica una lista de verificación HTML escapada y un resumen",
        steps: [
          { label: "Clasifica", detail: "Calcula marcas de revisión y vencimiento." },
          { label: "Escapa", detail: "Trata el texto importado como datos." },
          { label: "Publica", detail: "Escribe una lista de verificación HTML portátil." },
        ],
        caption:
          "Devuelve HTML y conteos de acciones listas, en revisión y vencidas.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
