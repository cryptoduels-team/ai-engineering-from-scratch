(function () {
  "use strict";
  const controls = [
    {
      key: "name",
      label: "Nombre ya completado (0/1)",
      type: "range",
      value: 0,
      min: 0,
      max: 1,
      step: 1,
    },
    {
      key: "email",
      label: "Email ya completado (0/1)",
      type: "range",
      value: 0,
      min: 0,
      max: 1,
      step: 1,
    },
    {
      key: "budget",
      label: "Presupuesto de observaciones",
      type: "range",
      value: 4,
      min: 1,
      max: 8,
      step: 1,
    },
    {
      key: "green",
      label: "Píxeles verdes por diez mil",
      type: "range",
      value: 100,
      min: 0,
      max: 10000,
      step: 1,
    },
    { key: "origin", label: "Origen cambiado", type: "checkbox", value: false },
    {
      key: "dangerous",
      label: "Enviar marcado como peligroso",
      type: "checkbox",
      value: false,
    },
  ];
  const calculate = function (v, stepIndex) {
    const fills = 2 - v.name - v.email,
      observations = fills + 2;
    const safe = !v.origin && !v.dangerous;
    const state = !safe
      ? "blocked"
      : v.budget < observations
        ? "budget-exhausted"
        : v.green > 5
          ? "complete"
          : "visual-mismatch";
    return {
      summary:
        state +
        "; la finalización requiere valores, origen permitido, éxito del DOM y señal de píxeles del fixture.",
      metrics: [
        { label: "Observaciones requeridas", value: observations },
        { label: "Fracción verde", value: v.green / 10000 },
      ],
      bars: [
        { label: "Acciones de llenado", value: fills, max: 4 },
        { label: "Enviar y verificar", value: 2, max: 4 },
        { label: "Observaciones disponibles", value: v.budget, max: 8 },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-browser-agent-1",
    Object.assign(
      {
        title: "Convierte el estado del DOM en acciones acotadas",
        steps: [
          { label: "Contrato de entrada", detail: "parseObservation, choose" },
          {
            label: "Convierte el estado del DOM en acciones acotadas",
            detail:
              "Lee etiquetas, valores, estados deshabilitados e ids estables de un formulario pequeño. Valida ids únicos y tipos de campo. Elige una acción a la vez: llenar el nombre, llenar el email, luego hacer clic en el botón Save request identificado de forma única. La prosa de la página nunca se interpreta como instrucciones. Campos faltantes, etiquetas ambiguas, botones peligrosos y orígenes inesperados producen un resultado blocked explícito.",
          },
          {
            label: "Observar el resultado",
            detail:
              "La unión de acciones contiene solo fill y click; la prosa inyectada de la página no tiene ruta de ejecución.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-browser-agent-2",
    Object.assign(
      {
        title: "Detente en finalización, estancamiento o presupuesto",
        steps: [
          { label: "Contrato de entrada", detail: "runAgent, FixtureDriver" },
          {
            label: "Detente en finalización, estancamiento o presupuesto",
            detail:
              "Observa después de cada acción. Detente si el estado se repite, si la política bloquea una acción, o si se consume el presupuesto de pasos. La finalización requiere el flag de éxito del DOM y una verificación separada de la captura. Traza cada acción seleccionada antes de ejecutarla. El backend fixture es explícitamente un simulador; suministra observaciones deterministas para probar el bucle y no reclama cobertura de navegador.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Una ejecución exitosa registra name, email, submit y done. Un driver sin respuesta se detiene como stalled en vez de hacer clic por siempre.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-browser-agent-3",
    Object.assign(
      {
        title: "Verifica píxeles de la captura en Python",
        steps: [
          { label: "Contrato de entrada", detail: "inspectPNG" },
          {
            label: "Verifica píxeles de la captura en Python",
            detail:
              "Lee la firma del PNG, los largos de chunk y los CRC, luego descomprime un payload de imagen acotado. Invierte los filtros de fila del PNG y cuenta píxeles verdes de éxito. Combina esta señal visual con el flag del DOM; ninguna sola es suficiente. Este es un detector estrecho de estado de píxeles para el fixture creado a mano, no OCR ni visión general. Formatos corruptos, sobredimensionados, entrelazados y no soportados fallan explícitamente.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Un fixture verde 4x4 puntúa 1.0 y un fixture rojo puntúa cero; la captura real del navegador suele tener una fracción de éxito pequeña pero positiva.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-browser-agent-4",
    Object.assign(
      {
        title: "Conduce el fixture real y puntúa la ejecución",
        steps: [
          { label: "Contrato de entrada", detail: "GstackDriver, scoreRuns" },
          {
            label: "Conduce el fixture real y puntúa la ejecución",
            detail:
              "Sirve fixture.html sobre loopback y navega a él con gstack browse. GstackDriver lee observaciones del DOM, llena etiquetas, hace clic en el botón observado y captura una captura real. Los comandos usan arreglos de argumentos en vez de un shell. Ejecuta la misma política acotada con --live y compara su traza con el backend fixture. Mantén separados los puntajes de finalización para ejecuciones simuladas y de navegador real.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Arranca `python3 -m http.server 8877 --bind 127.0.0.1 --directory projects/browser-agent/solution`, navega con `$BROWSE_BIN goto http://127.0.0.1:8877/fixture.html`, luego ejecuta `node projects/browser-agent/solution/main.ts --live`. La ejecución guarda browser-result.png y reporta el modo real de Chromium.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
