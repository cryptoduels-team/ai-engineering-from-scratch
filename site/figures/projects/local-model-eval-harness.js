(function () {
  "use strict";
  const controls = [
    {
      key: "total",
      label: "Casos etiquetados",
      type: "range",
      value: 10,
      min: 1,
      max: 30,
      step: 1,
    },
    {
      key: "answered",
      label: "Predicciones registradas",
      type: "range",
      value: 8,
      min: 0,
      max: 30,
      step: 1,
    },
    {
      key: "hits",
      label: "Predicciones correctas",
      type: "range",
      value: 6,
      min: 0,
      max: 30,
      step: 1,
    },
    {
      key: "confidence",
      label: "Confianza reportada compartida",
      type: "range",
      value: 0.9,
      min: 0,
      max: 1,
      step: 0.05,
    },
    {
      key: "latencies",
      label: "Latencia en milisegundos",
      type: "text",
      value: "80,100,120,300,900",
    },
  ];
  const calculate = function (v, stepIndex) {
    if (v.answered > v.total || v.hits > v.answered)
      return {
        summary: "Rechaza conteos de predicciones imposibles",
        metrics: [],
        bars: [],
      };
    const latency = v.latencies
      .split(",")
      .map(Number)
      .sort((a, b) => a - b);
    if (latency.some((n) => !Number.isFinite(n) || n < 0))
      return { summary: "Rechaza latencia inválida", metrics: [], bars: [] };
    const accuracy = v.hits / v.total,
      coverage = v.answered / v.total,
      ece = v.answered ? Math.abs(v.confidence - v.hits / v.answered) : 0;
    return {
      summary:
        "Las predicciones faltantes siguen en el denominador de la exactitud. La confianza es auto-reportada.",
      metrics: [
        { label: "Exactitud", value: accuracy.toFixed(3) },
        { label: "Cobertura", value: coverage.toFixed(3) },
        { label: "ECE de un bin", value: ece.toFixed(3) },
        {
          label: "p95 ms por rank más cercano",
          value: latency[Math.ceil(latency.length * 0.95) - 1],
        },
      ],
      bars: [
        { label: "Correctas", value: v.hits, max: v.total },
        { label: "Incorrectas", value: v.answered - v.hits, max: v.total },
        { label: "Sin responder", value: v.total - v.answered, max: v.total },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-local-model-eval-harness-1",
    Object.assign(
      {
        title: "Valida registros de predicción",
        steps: [
          {
            label: "Registrar",
            detail: "Mantén juntos la respuesta, la confianza y la latencia.",
          },
          { label: "Validar", detail: "Rechaza campos no finitos o inválidos." },
          { label: "Alinear", detail: "Usa ids estables para unir etiquetas." },
        ],
        caption:
          "Valida ids únicos, respuestas string, confianza en [0,1], y latency_ms no negativa..",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-local-model-eval-harness-2",
    Object.assign(
      {
        title: "Mide la exactitud de respuesta exacta normalizada",
        steps: [
          { label: "Unir", detail: "Empareja predicciones con ids de etiqueta." },
          { label: "Comparar", detail: "Normaliza solo mayúsculas y espacios." },
          {
            label: "Denominador",
            detail: "Incluye etiquetas sin responder como fallos.",
          },
        ],
        caption:
          "Devuelve correctas, totales, exactitud y cobertura contra un mapeo de etiquetas completo..",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-local-model-eval-harness-3",
    Object.assign(
      {
        title: "Mide la calibración de confianza",
        steps: [
          {
            label: "Agrupar en bins",
            detail: "Agrupa valores de confianza en bins de ancho fijo.",
          },
          {
            label: "Comparar",
            detail: "Confianza media versus corrección observada.",
          },
          { label: "Ponderar", detail: "Promedia las brechas por conteo de muestra." },
        ],
        caption:
          "Calcula el ECE de bins de ancho fijo ponderado por conteo de bin, conservando la evidencia por bin..",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-local-model-eval-harness-4",
    Object.assign(
      {
        title: "Publica exactitud y latencia juntas",
        steps: [
          {
            label: "Calidad",
            detail: "Calcula la exactitud y la calibración de confianza.",
          },
          {
            label: "Latencia",
            detail: "Ordena mediciones finitas para los ranks más cercanos.",
          },
          { label: "Reportar", detail: "Mantén la procedencia junto a la tarjeta de puntuación." },
        ],
        caption:
          "Combina métricas con percentiles de latencia por rank más cercano y una etiqueta de fuente de medición..",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
