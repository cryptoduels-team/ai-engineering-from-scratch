(function () {
  "use strict";
  const controls = [
    { key: "query", label: "Consulta", type: "text", value: "cache policy" },
    {
      key: "text",
      label: "Texto de memoria",
      type: "text",
      value: "cache policy expires quickly",
    },
    {
      key: "revision",
      label: "Revisión almacenada",
      type: "range",
      value: 1,
      min: 0,
      max: 5,
      step: 1,
    },
    {
      key: "expected",
      label: "Revisión esperada por el llamador",
      type: "range",
      value: 1,
      min: 0,
      max: 5,
      step: 1,
    },
    {
      key: "namespace",
      label: "El namespace difiere",
      type: "checkbox",
      value: false,
    },
  ];
  const calculate = function (v, stepIndex) {
    const tokens = (s) => s.toLowerCase().match(/[a-z0-9]+/g) || [];
    const embed = (s) => {
      const out = Array(32).fill(0);
      for (const word of tokens(s)) {
        let h = 2166136261;
        for (const c of word) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
        out[(h >>> 0) % 32]++;
      }
      return out;
    };
    const a = embed(v.query),
      b = embed(v.text),
      dot = a.reduce((s, x, i) => s + x * b[i], 0),
      norm = Math.sqrt(
        a.reduce((s, x) => s + x * x, 0) * b.reduce((s, x) => s + x * x, 0),
      ),
      cos = norm ? dot / norm : 0;
    const terms = new Set(tokens(v.query)),
      words = new Set(tokens(v.text)),
      lex = terms.size
        ? [...terms].filter((x) => words.has(x)).length / terms.size
        : 0,
      score = v.namespace ? 0 : 0.6 * lex + 0.4 * cos;
    return {
      summary:
        v.expected === v.revision
          ? "La escritura puede añadir la revisión " + (v.revision + 1)
          : "Rechaza la escritura obsoleta antes de añadir",
      metrics: [
        { label: "Cobertura léxica", value: lex.toFixed(3) },
        { label: "Coseno de hashes de características", value: cos.toFixed(3) },
        { label: "Puntuación devuelta", value: score.toFixed(3) },
      ],
      bars: [
        {
          label: "Contribución léxica",
          value: v.namespace ? 0 : 0.6 * lex,
          max: 1,
        },
        {
          label: "Contribución del coseno",
          value: v.namespace ? 0 : 0.4 * cos,
          max: 1,
        },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-memory-server-1",
    Object.assign(
      {
        title: "Mantén texto, namespace y procedencia juntos",
        steps: [
          { label: "Contrato de entrada", detail: "validateMemory, embed" },
          {
            label: "Mantén texto, namespace y procedencia juntos",
            detail:
              "Cada memoria necesita un id acotado, namespace, texto y locator de fuente. Nunca devuelvas una cadena desprendida sin su procedencia. El pequeño embedding de feature-hashing mapea términos normalizados en un vector fijo; es una proyección léxica determinista, no un modelo semántico preentrenado. Las colisiones de hash son esperadas y explican por qué la evidencia léxica sigue siendo parte de la recuperación.",
          },
          {
            label: "Observar el resultado",
            detail:
              "El vector tiene 32 buckets, mientras que cada registro conserva un locator de fuente legible.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-memory-server-2",
    Object.assign(
      {
        title: "Serializa escrituras con revisión",
        steps: [
          {
            label: "Input contract",
            detail: "MemoryStore.put, MemoryStore.list",
          },
          {
            label: "Serializa escrituras con revisión",
            detail:
              "Carga un log de eventos versionado y reconstruye el registro más reciente para cada par namespace/id. Una actualización debe nombrar su revisión esperada. Serializa las escrituras para que dos llamadores compitiendo desde la revisión cero no puedan tener ambos éxito. Añade antes de mutar el mapa en memoria. Este es un almacén de un solo proceso: la completión del append no es una garantía de durabilidad ante pérdida de energía, y múltiples procesos de servidor requieren un lock externo o base de datos.",
          },
          {
            label: "Observar el resultado",
            detail:
              "Dos creaciones concurrentes devuelven un éxito y un conflicto de revisión; reabrir recupera el registro exitoso.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-memory-server-3",
    Object.assign(
      {
        title: "Puntúa vectores en un proceso Rust real",
        steps: [
          {
            label: "Input contract",
            detail: "cosineScores, MemoryStore.search",
          },
          {
            label: "Puntúa vectores en un proceso Rust real",
            detail:
              "Compila score.rs con la toolchain estándar de Rust y envía vectores de consulta y documento por stdin. Calcula la similitud del coseno, devolviendo cero para un vector de norma cero. Combina 60 por ciento de cobertura léxica de consulta con 40 por ciento de puntuación de coseno y usa ids para desempatar. Prueba dimensiones y valores finitos antes de cruzar la frontera del proceso. El binario de Rust se compila en un directorio temporal privado.",
          },
          {
            label: "Observar el resultado",
            detail:
              "El kernel de Rust puntúa vectores idénticos como 1,0 y la búsqueda devuelve la memoria coincidente con su fuente intacta.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-memory-server-4",
    Object.assign(
      {
        title: "Expone herramientas REST y MCP",
        steps: [
          { label: "Input contract", detail: "createMemoryServer" },
          {
            label: "Expone herramientas REST y MCP",
            detail:
              "Enlaza un servidor local, exige un bearer token, cuerpos de solicitud acotados, e implementa health, escrituras/búsquedas REST y el subconjunto initialization/tools de MCP sobre JSON-RPC POST. Los fallos de ejecución de herramientas usan isError dentro de una respuesta JSON-RPC exitosa; los métodos de protocolo desconocidos usan un error JSON-RPC. Este es un subconjunto didáctico sin sesiones, streaming ni autenticación de producción. Prueba bytes HTTP reales para que la serialización no pueda descartar fuente ni revisión.",
          },
          {
            label: "Observar el resultado",
            detail:
              "La demo realiza una escritura REST real y una búsqueda MCP por loopback, luego imprime fuente, revisión y puntuación.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
