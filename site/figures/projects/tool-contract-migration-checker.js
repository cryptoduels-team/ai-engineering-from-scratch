(function () {
  "use strict";

  const sampleCalls = [
    { id: "call_001", query: "laptop stand", category: "electronics", limit: 15 },
    { id: "call_002", query: "cotton crewneck", category: "apparel", limit: 5, client_tag: "summer_sale" },
    { id: "call_003", query: "dining table", category: "home", limit: 2 },
    { id: "call_004", query: "distributed systems in rust", limit: 85 },
    { id: "call_005", query: "", limit: 10 }
  ];

  const controls = [
    {
      key: "addRequiredApiKey",
      label: "Añadir parámetro obligatorio 'api_key'",
      type: "checkbox",
      value: true
    },
    {
      key: "removeHomeCategory",
      label: "Quitar 'home' del enum de categorías",
      type: "checkbox",
      value: true
    },
    {
      key: "narrowLimitMax",
      label: "Máximo permitido de 'limit'",
      type: "range",
      value: 50,
      min: 10,
      max: 100,
      step: 10
    },
    {
      key: "closeSchema",
      label: "Rechazar propiedades no declaradas (additionalProperties: false)",
      type: "checkbox",
      value: true
    },
    {
      key: "strictGate",
      label: "Exigir la compuerta estricta de compatibilidad de CI",
      type: "checkbox",
      value: true
    }
  ];

  const calculate = function (v) {
    const breakingRules = [];
    if (v.addRequiredApiKey) breakingRules.push("se añadió el parámetro obligatorio 'api_key'");
    if (v.removeHomeCategory) breakingRules.push("se quitó la categoría 'home' del enum");
    if (v.narrowLimitMax < 100) breakingRules.push("se bajó el límite máximo a " + v.narrowLimitMax);
    if (v.closeSchema) breakingRules.push("se rechazan propiedades adicionales");

    const counts = { preserved: 0, broken: 0, alreadyInvalid: 0 };
    const rows = sampleCalls.map(function (call) {
      if (!call.query) {
        counts.alreadyInvalid += 1;
        return [call.id, "ya inválida", "consulta más corta que minLength 1"];
      }
      const reasons = [];
      if (v.addRequiredApiKey && !call.api_key) reasons.push("falta el 'api_key' obligatorio");
      if (v.removeHomeCategory && call.category === "home") reasons.push("la categoría 'home' no está en el enum");
      if (call.limit > v.narrowLimitMax) reasons.push("límite " + call.limit + " > " + v.narrowLimitMax);
      if (v.closeSchema && call.client_tag) reasons.push("propiedad inesperada 'client_tag'");
      if (reasons.length) {
        counts.broken += 1;
        return [call.id, "rompida", reasons.join("; ")];
      }
      counts.preserved += 1;
      return [call.id, "conservada", "válida bajo ambos contratos"];
    });

    const validOld = counts.preserved + counts.broken;
    const compatible = breakingRules.length === 0 && counts.broken === 0;
    let gateStatus = "DESACTIVADA";
    let gateDetail = "Sin --strict la CLI sale con 0 diga lo que diga el informe.";
    if (v.strictGate) {
      gateStatus = compatible ? "PASA" : "FALLA";
      gateDetail = compatible ? "La compuerta estricta pasa con código de salida 0." : "La compuerta estricta falla con código de salida 1.";
    }

    const summaryText = compatible
      ? "Las " + validOld + " llamadas que eran válidas bajo el contrato antiguo siguen pasando."
      : counts.broken + " de " + validOld + " llamadas que eran válidas bajo el contrato antiguo ahora fallan, por " + breakingRules.length + " cambios incompatibles. " + counts.alreadyInvalid + " llamada guardada ya era inválida y no se reejecuta como rota.";

    return {
      summary: summaryText + " " + gateDetail,
      metrics: [
        { label: "Llamadas guardadas", value: sampleCalls.length },
        { label: "Conservadas", value: counts.preserved },
        { label: "Rompidas", value: counts.broken },
        { label: "Ya inválidas", value: counts.alreadyInvalid },
        { label: "Compuerta de CI", value: gateStatus }
      ],
      bars: [
        { label: "Conservadas", value: counts.preserved, max: sampleCalls.length },
        { label: "Rompidas", value: counts.broken, max: sampleCalls.length },
        { label: "Ya inválidas", value: counts.alreadyInvalid, max: sampleCalls.length }
      ],
      columns: ["Llamada", "Resultado", "Motivo"],
      rows: rows
    };
  };

  const steps1 = [
    { label: "Contratos de entrada", detail: "load_contract, validate_call" },
    { label: "Validar contratos y llamadas", detail: "Analiza los diccionarios de esquemas y asegura que las llamadas guardadas se ajusten a la especificación base." },
    { label: "Observa el resultado", detail: "Los esquemas mal formados y las cargas históricas inválidas se rechazan antes de hacer el diff." }
  ];

  const steps2 = [
    { label: "Comparación de contratos", detail: "classify_changes" },
    { label: "Clasificar cambios", detail: "Diferencia entre cambios incompatibles (obligatorios añadidos, tipos/enums estrechados) y extensiones compatibles." },
    { label: "Observa el resultado", detail: "Clasificación estructurada de cambios etiquetada con severidad y rutas de propiedades afectadas." }
  ];

  const steps3 = [
    { label: "Pruebas generativas", detail: "generate_counterexamples, replay_calls" },
    { label: "Sintetizar contraejemplos", detail: "Produce cargas mínimas que satisfacen el contrato antiguo pero fallan el nuevo, y reejecuta las llamadas guardadas." },
    { label: "Observa el resultado", detail: "Fixtures de rotura concretos y tasa exacta de fallos históricos." }
  ];

  const steps4 = [
    { label: "Compuerta de CI y exportación", detail: "build_report, export_fixtures, cli" },
    { label: "Generar informe de CI", detail: "Emite informes de migración JSON legibles por máquina y sale con estado 0 o 1 según la compatibilidad." },
    { label: "Observa el resultado", detail: "Evita que migraciones de esquema incompatibles se desplieguen sin adaptadores de migración explícitos." }
  ];

  window.AIFSProjectFigures.register("pj-tool-contract-migration-checker-1", {
    title: "Carga contratos de herramientas versionados y llamadas guardadas",
    steps: steps1,
    caption: "Valida contratos y llamadas históricas antes de hacer el diff.",
    lab: { controls, calculate }
  });

  window.AIFSProjectFigures.register("pj-tool-contract-migration-checker-2", {
    title: "Clasifica cambios de esquema soportados",
    steps: steps2,
    caption: "Clasifica modificaciones de esquema incompatibles vs compatibles.",
    lab: { controls, calculate }
  });

  window.AIFSProjectFigures.register("pj-tool-contract-migration-checker-3", {
    title: "Genera y reejecuta contraejemplos de llamadas rotas",
    steps: steps3,
    caption: "Sintetiza contraejemplos y reejecuta trazas históricas.",
    lab: { controls, calculate }
  });

  window.AIFSProjectFigures.register("pj-tool-contract-migration-checker-4", {
    title: "Exporta fixtures de migración y una compuerta de compatibilidad",
    steps: steps4,
    caption: "Automatiza comprobaciones de migración dentro de pipelines de CI.",
    lab: { controls, calculate }
  });
})();
