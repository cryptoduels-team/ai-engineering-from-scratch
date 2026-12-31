(function () {
  "use strict";
  const controls = [
    { key: "question", label: "Pregunta", type: "text", value: "expira la caché" },
    {
      key: "text",
      label: "Texto de origen",
      type: "text",
      value: "Las entradas de caché expiran tras sesenta segundos. Los plátanos son amarillos.",
    },
    {
      key: "quote",
      label: "Cita propuesta",
      type: "text",
      value: "Los plátanos son amarillos.",
    },
    {
      key: "size",
      label: "Caracteres por fragmento",
      type: "range",
      value: 35,
      min: 10,
      max: 150,
      step: 1,
    },
    {
      key: "overlap",
      label: "Solape de fragmentos",
      type: "range",
      value: 5,
      min: 0,
      max: 30,
      step: 1,
    },
  ];
  const calculate = function (v, stepIndex) {
    const words = (s) => new Set(s.toLowerCase().match(/\w+/g) || []);
    const terms = words(v.question),
      qwords = words(v.quote),
      matches = [...terms].filter((x) => qwords.has(x)).length;
    const offset = v.text.indexOf(v.quote),
      valid = offset >= 0 && v.quote.trim().length > 0;
    if (v.overlap >= v.size)
      return {
        summary: "Rechaza el solape igual o mayor al tamaño de fragmento",
        metrics: [],
        bars: [],
      };
    const chunks = [];
    for (let start = 0; start < v.text.length; start += v.size - v.overlap) {
      const end = Math.min(v.text.length, start + v.size);
      chunks.push([start, end, v.text.slice(start, end)]);
      if (end === v.text.length) break;
    }
    return {
      summary: !valid
        ? "Rechaza la cita no respaldada"
        : matches === 0
          ? "La cita exacta existe, pero la relevancia de la consulta necesita revisión"
          : "Cita exacta con solape léxico de la consulta",
      metrics: [
        { label: "Inicio de la cita", value: offset },
        { label: "Términos de la consulta respaldados", value: matches },
      ],
      bars: [
        { label: "Términos de consulta coincidentes", value: matches, max: terms.size || 1 },
      ],
      columns: ["inicio", "fin", "fragmento"],
      rows: chunks,
    };
  };
  window.AIFSProjectFigures.register(
    "pj-doc-qa-with-citations-1",
    Object.assign(
      {
        title: "Carga documentos locales con procedencia estable",
        steps: [
          {
            label: "Entrada",
            detail:
              "Conserva la identidad del origen, el hash del contenido y los desplazamientos exactos antes de recuperar nada.",
          },
          {
            label: "Transformar",
            detail:
              "Conserva la identidad del origen, el hash del contenido y los desplazamientos exactos antes de recuperar nada. Las ventanas de caracteres son una línea base intencionalmente simple: el solape preserva el contexto cerca de los límites pero no crea evidencia nueva. El cargador rechaza los enlaces simbólicos que escapan de su raíz, así que un escaneo de documentos no puede leer en silencio otro directorio.",
          },
          {
            label: "Verificar",
            detail:
              "El segundo fragmento solapado de abcdef comienza en el desplazamiento 3 cuando size=4 y overlap=1.",
          },
        ],
        caption:
          "El segundo fragmento solapado de abcdef comienza en el desplazamiento 3 cuando size=4 y overlap=1.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-doc-qa-with-citations-2",
    Object.assign(
      {
        title: "Ordena fragmentos con una puntuación de palabras clave inspeccionable",
        steps: [
          {
            label: "Entrada",
            detail:
              "La frecuencia de término se satura mediante un logaritmo, y la frecuencia de documento reduce el peso de las palabras comunes.",
          },
          {
            label: "Transformar",
            detail:
              "La frecuencia de término se satura mediante un logaritmo, y la frecuencia de documento reduce el peso de las palabras comunes. Devuelve el contrato completo del fragmento con su puntuación, no solo el texto, porque la siguiente etapa necesita los desplazamientos del origen. Esta línea base léxica perderá sinónimos; mídela antes de agregar un servicio de embeddings.",
          },
          {
            label: "Verificar",
            detail:
              "Una consulta por socket selecciona el fragmento del socket, mientras que un término desconocido se abstiene.",
          },
        ],
        caption:
          "Una consulta por socket selecciona el fragmento del socket, mientras que un término desconocido se abstiene.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-doc-qa-with-citations-3",
    Object.assign(
      {
        title: "Acepta solo respuestas fundamentadas en fragmentos recuperados",
        steps: [
          {
            label: "Entrada",
            detail:
              "Pide al modelo que seleccione una cita exacta y un id de origen, y luego valida ambos.",
          },
          {
            label: "Transformar",
            detail:
              "Pide al modelo que seleccione una cita exacta y un id de origen, y luego valida ambos. Un subcadena entrecomillada da un fragmento verificable; no garantiza que el origen sea verdadero. Una recuperación vacía devuelve una abstención explícita sin llamar al modelo. Un redactor de paráfrasis posterior necesitaría una compuerta de respaldo diferente.",
          },
          {
            label: "Verificar",
            detail:
              "Se rechaza una respuesta del modelo que contenga palabras ausentes del fragmento citado.",
          },
        ],
        caption:
          "Se rechaza una respuesta del modelo que contenga palabras ausentes del fragmento citado.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-doc-qa-with-citations-4",
    Object.assign(
      {
        title: "Usa un splitter de framework sin perder desplazamientos",
        steps: [
          {
            label: "Entrada",
            detail:
              "El adaptador conserva la recuperación y el validador de respuestas hechos desde cero.",
          },
          {
            label: "Transformar",
            detail:
              "El adaptador conserva la recuperación y el validador de respuestas hechos desde cero. La ruta opcional de LangChain aporta la división recursiva y una interfaz de modelo falsa, y luego convierte cada fragmento de vuelta a desplazamientos exactos del origen. Si un splitter reescribe texto, recházalo en lugar de inventar procedencia. Las subcadenas solapadas repetidas deben avanzar el cursor de búsqueda una posición, no la longitud completa del fragmento.",
          },
          {
            label: "Verificar",
            detail:
              "Los fragmentos del framework se convierten al mismo contrato de fragmento de origen que usa la línea base.",
          },
        ],
        caption:
          "Los fragmentos del framework se convierten al mismo contrato de fragmento de origen que usa la línea base.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
