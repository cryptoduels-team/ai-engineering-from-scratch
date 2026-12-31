(function () {
  "use strict";
  const controls = [
    {
      key: "reads",
      label: "Acciones de lectura repetida solicitadas",
      type: "range",
      value: 3,
      min: 1,
      max: 10,
      step: 1,
    },
    {
      key: "steps",
      label: "Presupuesto de pasos",
      type: "range",
      value: 5,
      min: 0,
      max: 10,
      step: 1,
    },
    {
      key: "bytes",
      label: "Caracteres del resultado serializado",
      type: "range",
      value: 60,
      min: 1,
      max: 500,
      step: 1,
    },
    {
      key: "budget",
      label: "Presupuesto de caracteres del contexto",
      type: "range",
      value: 180,
      min: 0,
      max: 2000,
      step: 1,
    },
    {
      key: "failures",
      label: "Timeouts antes del éxito",
      type: "range",
      value: 1,
      min: 0,
      max: 4,
      step: 1,
    },
    {
      key: "retries",
      label: "Margen de reintentos",
      type: "range",
      value: 2,
      min: 0,
      max: 3,
      step: 1,
    },
    {
      key: "scope",
      label: "Recurso fuera del alcance",
      type: "checkbox",
      value: false,
    },
  ];
  const calculate = function (v, stepIndex) {
    const retained = Math.min(v.reads, v.steps, Math.floor(v.budget / v.bytes)),
      success = v.failures <= v.retries;
    const calls =
      v.scope || v.steps === 0 ? 0 : Math.min(v.failures + 1, v.retries + 1);
    return {
      summary: v.scope
        ? "Rechaza el plan antes del proveedor"
        : !success
          ? "Reintentos de timeout agotados"
          : retained < v.reads
            ? "Resultados parciales retenidos: presupuesto agotado"
            : "Completado con caché local de la solicitud",
      metrics: [
        { label: "Llamadas al proveedor", value: calls },
        { label: "Aciertos de caché", value: success ? Math.max(0, retained - 1) : 0 },
      ],
      bars: [
        {
          label: "Resultados retenidos",
          value: success && !v.scope ? retained : 0,
          max: v.reads,
        },
        {
          label: "Caracteres retenidos",
          value: success && !v.scope ? retained * v.bytes : 0,
          max: v.budget || 1,
        },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-cloud-agent-with-aws-strands-1",
    Object.assign(
      {
        title: "Valida un plan de inspección en la nube con alcance definido",
        steps: [
          {
            label: "Entrada",
            detail:
              "El modelo propone la intención; un validador determinista otorga la autoridad.",
          },
          {
            label: "Transformar",
            detail:
              "El modelo propone la intención; un validador determinista otorga la autoridad. Acepta solo operaciones de lectura y ids de recursos nombrados explícitamente del alcance del solicitante. Rechaza claves desconocidas y planes sobredimensionados para que instrucciones adicionales generadas por el modelo no se conviertan en silencio en parámetros ejecutables.",
          },
          {
            label: "Verificar",
            detail:
              "Una operación de eliminación o un recurso fuera del alcance falla antes de cualquier llamada al proveedor.",
          },
        ],
        caption:
          "Una operación de eliminación o un recurso fuera del alcance falla antes de cualquier llamada al proveedor.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-cloud-agent-with-aws-strands-2",
    Object.assign(
      {
        title: "Ejecuta lecturas dentro de los presupuestos de pasos y de respuesta",
        steps: [
          {
            label: "Entrada",
            detail:
              "Cobra los pasos antes de iniciar una operación y cobra la salida serializada antes de retenerla.",
          },
          {
            label: "Transformar",
            detail:
              "Cobra los pasos antes de iniciar una operación y cobra la salida serializada antes de retenerla. Los límites de salida no pueden deshacer el costo de una llamada, pero evitan que un resultado grande inunde el contexto posterior. Conserva resultados parciales y un estado terminal explícito para que una detención por presupuesto siga siendo diagnosticable.",
          },
          {
            label: "Verificar",
            detail:
              "Un presupuesto de cero pasos no realiza llamadas al proveedor y devuelve budget_exhausted.",
          },
        ],
        caption:
          "Un presupuesto de cero pasos no realiza llamadas al proveedor y devuelve budget_exhausted.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-cloud-agent-with-aws-strands-3",
    Object.assign(
      {
        title: "Reintenta lecturas transitorias y reutiliza solicitudes completadas",
        steps: [
          {
            label: "Entrada",
            detail:
              "Reintenta solo fallos transitorios de timeout y cachea las lecturas exitosas por una identidad de acción canónica.",
          },
          {
            label: "Transformar",
            detail:
              "Reintenta solo fallos transitorios de timeout y cachea las lecturas exitosas por una identidad de acción canónica. Un fallo de permisos no es transitorio y debe escapar de inmediato. Esta caché es local de la solicitud: el estado real de la nube cambia, así que una caché de larga vida necesita un TTL o una versión explícita en lugar de reutilizar en silencio datos antiguos.",
          },
          {
            label: "Verificar",
            detail:
              "Un timeout transitorio se reintenta, mientras que un fallo de permisos se propaga después de una llamada.",
          },
        ],
        caption:
          "Un timeout transitorio se reintenta, mientras que un fallo de permisos se propaga después de una llamada.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-cloud-agent-with-aws-strands-4",
    Object.assign(
      {
        title: "Controla el bucle real de Strands con un modelo local",
        steps: [
          {
            label: "Entrada",
            detail:
              "El Agente Strands real consume eventos de streaming de una subclase Model inyectada.",
          },
          {
            label: "Transformar",
            detail:
              "El Agente Strands real consume eventos de streaming de una subclase Model inyectada. Esto ejercita el bucle del framework sin credenciales ni llamadas a la nube. El modelo sigue solo proponiendo un plan; analiza y verifica el alcance de su resultado con el validador anterior. Un constructor de Bedrock separado es explícito y no es invocado por las demos sin conexión ni las pruebas.",
          },
          {
            label: "Verificar",
            detail:
              "El framework produce un plan JSON registrado en una llamada al modelo, y luego el validador independiente lo comprueba.",
          },
        ],
        caption:
          "El framework produce un plan JSON registrado en una llamada al modelo, y luego el validador independiente lo comprueba.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
