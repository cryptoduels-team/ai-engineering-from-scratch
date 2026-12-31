(function () {
  "use strict";
  const controls = [
    {
      key: "a",
      label: "Fin del hijo A (inicio 10)",
      type: "range",
      value: 60,
      min: 10,
      max: 100,
      step: 1,
    },
    {
      key: "start",
      label: "Inicio del hijo B",
      type: "range",
      value: 40,
      min: 0,
      max: 100,
      step: 1,
    },
    {
      key: "end",
      label: "Fin del hijo B",
      type: "range",
      value: 90,
      min: 0,
      max: 100,
      step: 1,
    },
    {
      key: "tokens",
      label: "Tokens del span fallido",
      type: "range",
      value: 300,
      min: 0,
      max: 1000,
      step: 1,
    },
  ];
  const calculate = function (v, stepIndex) {
    if (v.end < v.start)
      return {
        summary: "Rechaza una duración de hijo negativa",
        metrics: [],
        bars: [],
      };
    const overlap = Math.max(0, Math.min(v.a, v.end) - Math.max(10, v.start));
    const sum = v.a - 10 + v.end - v.start,
      union = sum - overlap;
    return {
      summary:
        "Resta la unión de intervalos de los hijos del padre de 100 ms. La superposición no se cobra dos veces.",
      metrics: [
        { label: "Hijos sumados ingenuos en ms", value: sum },
        { label: "Superposición en ms", value: overlap },
        { label: "Tokens en el span fallido", value: v.tokens },
      ],
      bars: [
        { label: "Unión de hijos en ms", value: union, max: 100 },
        { label: "Padre exclusivo en ms", value: 100 - union, max: 100 },
      ],
      columns: ["span", "start", "end"],
      rows: [
        ["parent", 0, 100],
        ["A", 10, v.a],
        ["B", v.start, v.end],
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-agent-trace-debugger-1",
    Object.assign(
      {
        title: "Lee una traza JSONL",
        steps: [
          { label: "Contrato de entrada", detail: "parseTrace" },
          {
            label: "Lee una traza JSONL",
            detail:
              "Analiza un objeto JSON por línea no vacía. Exige ids, nombres estables, tiempos de inicio y fin finitos, conteos de tokens no negativos y un estado ok o error explícito. Una línea con formato incorrecto detiene el procesamiento con su número de línea. Omitir en silencio los spans defectuosos distorsionaría las conclusiones de tiempo y costo. Los tiempos son milisegundos relativos, no marcas de reloj.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Un JSONL válido se convierte en spans tipados; una duración negativa falla antes del análisis.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-agent-trace-debugger-2",
    Object.assign(
      {
        title: "Valida las relaciones padre-hijo",
        steps: [
          { label: "Contrato de entrada", detail: "validateTree" },
          {
            label: "Valida las relaciones padre-hijo",
            detail:
              "Un span hijo debe referenciar un padre existente y caber dentro del intervalo del padre. Comprueba cada cadena de ancestros en busca de ciclos y rechaza ids duplicados. Se permiten múltiples raíces porque una traza puede contener ejecuciones independientes superpuestas. La validación ocurre antes de la agregación para que los gráficos corruptos no puedan producir resultados convincentes.",
          },
          {
            label: "Observa el resultado",
            detail:
              "El gráfico rechaza un hijo de aspecto plausible que termina después de su padre.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-agent-trace-debugger-3",
    Object.assign(
      {
        title: "Separa el tiempo de trabajo del tiempo de espera",
        steps: [
          { label: "Contrato de entrada", detail: "unionDuration, analyze" },
          {
            label: "Separa el tiempo de trabajo del tiempo de espera",
            detail:
              "La duración inclusiva es el fin menos el inicio. La duración exclusiva resta la unión de los intervalos de los hijos inmediatos, no su suma, porque los hijos en paralelo se superponen. La unión del intervalo raíz aporta el tiempo de reloj entre ejecuciones. Los tokens son locales por span y se suman una vez. El resultado más lento nombra el span con la mayor duración exclusiva, evitando una raíz que está sobre todo esperando a los hijos.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Los spans hijos superpuestos cuentan una vez, y la llamada al modelo se convierte en el mayor dueño del trabajo transcurrido.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-agent-trace-debugger-4",
    Object.assign(
      {
        title: "Genera una línea de tiempo inspeccionable",
        steps: [
          { label: "Contrato de entrada", detail: "render" },
          {
            label: "Genera una línea de tiempo inspeccionable",
            detail:
              "Genera una línea de tiempo HTML independiente con una fila por span, barras escaladas y coloreado de errores. Escapa los nombres de los spans antes de insertarlos en el marcado. Incluye tiempo propio, tiempo total, tiempo de reloj, tokens y conteo de errores. Las trazas vacías aún producen un artefacto legible. La salida es un informe estático local y no carga scripts de terceros.",
          },
          {
            label: "Observa el resultado",
            detail:
              "Abre trace.html para ver en rojo el span del modelo que falló y compara el tiempo propio con el tiempo inclusivo.",
          },
        ],
        caption: "Avanza para inspeccionar el límite antes del siguiente efecto.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
