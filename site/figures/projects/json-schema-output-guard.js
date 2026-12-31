(function () {
  "use strict";
  const controls = [
    {
      key: "raw",
      label: "Respuesta cruda del modelo",
      type: "text",
      value: '{"answer":"retry","confidence":1.5}',
    },
    {
      key: "maximum",
      label: "Confianza máxima",
      type: "range",
      value: 1,
      min: 0,
      max: 2,
      step: 0.1,
    },
    {
      key: "attempts",
      label: "Presupuesto de intentos",
      type: "range",
      value: 2,
      min: 1,
      max: 5,
      step: 1,
    },
    {
      key: "keyword",
      label: "Esquema opcional no usado contiene un $ref no soportado",
      type: "checkbox",
      value: false,
    },
  ];
  const calculate = function (v, stepIndex) {
    let obj;
    try {
      obj = JSON.parse(v.raw);
    } catch (e) {
      return {
        summary: "Fallo de análisis: " + e.message,
        metrics: [
          {
            label: "Bytes UTF-8",
            value: new TextEncoder().encode(v.raw).length,
          },
        ],
        bars: [],
      };
    }
    if (v.keyword)
      return {
        summary:
          "Error de configuración: rechaza $ref incluso cuando el valor opcional está ausente",
        metrics: [],
        bars: [],
      };
    const issues = [];
    if (!obj || Array.isArray(obj) || typeof obj !== "object")
      issues.push("$/ se esperaba un objeto");
    else {
      if (typeof obj.answer !== "string" || !obj.answer.length)
        issues.push("$/answer se requiere una cadena no vacía");
      if (
        typeof obj.confidence !== "number" ||
        obj.confidence < 0 ||
        obj.confidence > v.maximum
      )
        issues.push("$/confidence fuera del rango permitido");
      for (const key of Object.keys(obj))
        if (!["answer", "confidence"].includes(key))
          issues.push("$/" + key + " propiedad desconocida");
    }
    return {
      summary: issues.length
        ? "Rechazado; alimenta estos problemas al siguiente intento acotado"
        : "Salida estructurada aceptada",
      metrics: [
        { label: "Número de problemas", value: issues.length },
        {
          label: "Llamadas de reintento restantes después de esta respuesta",
          value: issues.length ? v.attempts - 1 : 0,
        },
      ],
      bars: [
        {
          label: "Confianza",
          value:
            typeof obj?.confidence === "number"
              ? Math.max(0, obj.confidence)
              : 0,
          max: 2,
        },
      ],
      columns: ["ruta del problema y motivo"],
      rows: issues.map((x) => [x]),
    };
  };
  window.AIFSProjectFigures.register(
    "pj-json-schema-output-guard-1",
    Object.assign(
      {
        title: "Analiza el límite no confiable",
        steps: [
          { label: "Contrato de entrada", detail: "parseJSON" },
          {
            label: "Analiza el límite no confiable",
            detail:
              "Una respuesta del modelo es una cadena de bytes. Analiza la cadena completa como JSON, rechaza envolturas de markdown y texto al final, y limita su tamaño en bytes UTF-8 antes de analizar. Acepta primitivos JSON además de objetos: el esquema, no el analizador, determina si un primitivo es útil. No elimines texto hasta que casualmente se analice, porque eso oculta el contrato de salida real.",
          },
          {
            label: "Observa el resultado",
            detail:
              "El analizador devuelve un valor para JSON válido y lanza una excepción para instrucciones al final o una respuesta demasiado grande.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-json-schema-output-guard-2",
    Object.assign(
      {
        title: "Recorre un esquema recursivamente",
        steps: [
          { label: "Contrato de entrada", detail: "validate" },
          {
            label: "Recorre un esquema recursivamente",
            detail:
              "Implementa la validación de objetos, arreglos y primitivos. Las propiedades obligatorias se comprueban con semántica de propiedad propia. Una propiedad heredada no satisface el contrato. Trata integer como un refinamiento de number, rechaza números no finitos y preserva una ruta para cada fallo. Acota el descenso recursivo a profundidad 32 para que un esquema y un valor no puedan consumir la pila infinitamente.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Un tipo incorrecto anidado produce una ruta como `$/a/0`; quien llama puede pedir una corrección dirigida.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-json-schema-output-guard-3",
    Object.assign(
      {
        title: "Rechaza contratos ambiguos y no soportados",
        steps: [
          { label: "Contrato de entrada", detail: "validate, guard" },
          {
            label: "Rechaza contratos ambiguos y no soportados",
            detail:
              "Agrega límites numéricos, pertenencia a enum, longitud mínima de cadena Unicode, límites de arreglos y objetos cerrados. Escapa barra y tilde dentro de las rutas de propiedades. Una palabra clave fuera de este subconjunto educativo es un error de configuración, no un éxito silencioso. Esta implementación intencionalmente no reclama conformidad completa con JSON Schema: las referencias, los formatos y los combinadores requieren trabajo adicional.",
          },
          {
            label: "Observa el resultado",
            detail:
              "La guarda devuelve problemas estructurados para una salida inválida, mientras que las funciones de esquema no soportadas lanzan un error de configuración.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-json-schema-output-guard-4",
    Object.assign(
      {
        title: "Repara con un presupuesto finito",
        steps: [
          { label: "Contrato de entrada", detail: "repair" },
          {
            label: "Repara con un presupuesto finito",
            detail:
              "Alimenta en un callback de generación solo la retroalimentación de validación estructurada. Cuenta cada llamada antes de interpretar su salida. Detente inmediatamente después de la aceptación y devuelve un estado de agotamiento explícito tras el último intento rechazado. Los fallos del proveedor se propagan en lugar de disfrazarse de fallos de esquema. La traza registra cada intento para que una tercera respuesta exitosa no oculte dos violaciones anteriores del contrato.",
          },
          {
            label: "Observa el resultado",
            detail:
              "La demo rechaza la confianza 1,5, pasa un problema por encima del máximo al siguiente intento, y luego acepta la confianza 0,9.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
