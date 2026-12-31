(function () {
  "use strict";
  const controls = [
    {
      key: "votes",
      label: "Apoyos distintos",
      type: "range",
      value: 2,
      min: 0,
      max: 5,
      step: 1,
    },
    {
      key: "quorum",
      label: "Quórum requerido",
      type: "range",
      value: 2,
      min: 1,
      max: 5,
      step: 1,
    },
    {
      key: "budget",
      label: "Presupuesto de revisores",
      type: "range",
      value: 3,
      min: 0,
      max: 5,
      step: 1,
    },
    {
      key: "predicted",
      label: "Predicciones únicas",
      type: "range",
      value: 3,
      min: 0,
      max: 10,
      step: 1,
    },
    {
      key: "expected",
      label: "Hallazgos esperados",
      type: "range",
      value: 2,
      min: 1,
      max: 10,
      step: 1,
    },
    {
      key: "hits",
      label: "Verdaderos positivos",
      type: "range",
      value: 2,
      min: 0,
      max: 10,
      step: 1,
    },
  ];
  const calculate = function (v, stepIndex) {
    if (v.hits > Math.min(v.predicted, v.expected))
      return {
        summary: "Rechaza intersección imposible con ground truth",
        metrics: [],
        bars: [],
      };
    const support = Math.min(v.votes, v.budget),
      precision = v.predicted ? v.hits / v.predicted : 0,
      recall = v.hits / v.expected;
    return {
      summary:
        support >= v.quorum
          ? "Consenso alcanzado; la corrección aún requiere ground truth"
          : "Necesita revisión: apoyo independiente insuficiente",
      metrics: [
        { label: "Apoyos admitidos", value: support },
        { label: "Precisión", value: precision.toFixed(3) },
        { label: "Recall", value: recall.toFixed(3) },
      ],
      bars: [
        { label: "Verdaderos positivos", value: v.hits, max: 10 },
        { label: "Falsos positivos", value: v.predicted - v.hits, max: 10 },
        { label: "Hallazgos perdidos", value: v.expected - v.hits, max: 10 },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-multi-agent-code-review-panel-1",
    Object.assign(
      {
        title: "Valida evidencia del revisor",
        steps: [
          { label: "Contrato de entrada", detail: "validateFinding" },
          {
            label: "Valida evidencia del revisor",
            detail:
              "Exige un archivo presente en el snapshot suministrado, una línea positiva basada en uno, una cita exacta no vacía, un id de regla estable y una severidad de uno a tres. La validación de evidencia es compartida por todos los revisores. Protege la frontera de agregación contra ubicaciones fabricadas, pero el acuerdo y el texto citado aún no prueban que un hallazgo sea correcto.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Una cita apoyada entra al panel. Un hallazgo plausible en una línea inexistente se rechaza.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-multi-agent-code-review-panel-2",
    Object.assign(
      {
        title: "Agrega apoyo independiente",
        steps: [
          { label: "Contrato de entrada", detail: "aggregate" },
          {
            label: "Agrega apoyo independiente",
            detail:
              "Agrupa hallazgos válidos por archivo, línea y regla. Cuenta un voto por revisor por grupo, rechaza identidades de revisor duplicadas, y conserva cada voto de severidad. Un quórum produce consenso; un singleton permanece visible como needs-review. Un flag de desacuerdo sobrevive al consenso para que el usuario inspeccione juicios de severidad en conflicto.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Un revisor que repite un hallazgo se queda en un voto; dos revisores con valores de severidad distintos muestran consenso y desacuerdo.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-multi-agent-code-review-panel-3",
    Object.assign(
      {
        title: "Reserva costos y hace cumplir plazos",
        steps: [
          { label: "Contrato de entrada", detail: "runPanel" },
          {
            label: "Reserva costos y hace cumplir plazos",
            detail:
              "Reserva cada costo de revisor antes de lanzarlo. Omite el trabajo que no cabe en el presupuesto restante y registra la decisión. Corre a cada revisor contra un plazo y aborta su señal cuando el tiempo expira. Los fallos permanecen en la traza mientras las revisiones completadas aún pueden agregarse. Los adaptadores deben honrar AbortSignal para detener trabajo externo; el runner no puede forzar a un servicio remoto a cancelar.",
          },
          {
            label: "Observar el resultado",
            detail:
              "La demo lanza dos revisores, omite el tercero bajo presupuesto, y preserva el desacuerdo de severidad.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-multi-agent-code-review-panel-4",
    Object.assign(
      {
        title: "Mide precisión y recall del panel",
        steps: [
          { label: "Contrato de entrada", detail: "evaluate" },
          {
            label: "Mide precisión y recall del panel",
            detail:
              "Evalúa ids de hallazgo únicos contra un conjunto esperado. La precisión mide cuántos hallazgos predichos son esperados; el recall mide cuánto del conjunto esperado fue encontrado. Deduplica ambos conjuntos para que revisores repetidos no inflen la métrica. Cero predicciones producen precisión cero en vez de un puntaje perfecto engañoso. Prueba entradas retenidas antes de ajustar el quórum.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Los falsos positivos reducen la precisión mientras los hallazgos esperados perdidos reducen el recall; el quórum es un compromiso que medir.",
          },
        ],
        caption: "Avanza para inspeccionar la frontera antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
