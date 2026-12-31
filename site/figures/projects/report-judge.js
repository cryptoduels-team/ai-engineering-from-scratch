(function () {
  "use strict";
  const number = (key, label, value, min = 0, max = 100, step = 1) => ({
    key,
    label,
    type: "range",
    value,
    min,
    max,
    step,
  });
  const text = (key, label, value) => ({ key, label, type: "text", value });
  const check = (key, label, value) => ({
    key,
    label,
    type: "checkbox",
    value,
  });
  const select = (key, label, value, options) => ({
    key,
    label,
    type: "select",
    value,
    options: options.map((x) => ({ value: x, label: x })),
  });
  const metric = (label, value) => ({ label, value });
  const bar = (label, value, max) => ({ label, value, max });
  const words = (s) =>
    s
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{N}_]+/gu) || [];
  const unique = (xs) => [...new Set(xs)];
  const finiteList = (s) =>
    s.split(",").map((x) => {
      const n = Number(x.trim());
      if (!Number.isFinite(n))
        throw Error("Usa números finitos separados por coma");
      return n;
    });

  const buildLab = (stage) => ({
    controls: [
      text("source", "Evidencia", "Alice derrotó a Bob tras 2 reintentos"),
      text("claim", "Aserción", "Bob derrotó a Alice tras 2 reintentos"),
      check("cited", "La cita resuelve", true),
      number("threshold", "Umbral léxico", 0.8, 0, 1, 0.05),
      text("deltas", "Deltas de puntuación pareados", "5,5,-30"),
    ],
    calculate(v) {
      const stop = new Set(["a", "an", "the", "is", "of", "and"]);
      const c = words(v.claim).filter((x) => !stop.has(x)),
        s = words(v.source).filter((x) => !stop.has(x));
      const neg = (x) =>
        unique(x.filter((t) => ["no", "not", "never", "cannot"].includes(t)))
          .sort()
          .join();
      let pos = 0;
      const ordered = c.every((w) => {
        let at = s.indexOf(w, pos);
        if (at < 0) return false;
        pos = at + 1;
        return true;
      });
      const numeric = unique(v.claim.match(/\d+(?:\.\d+)?/g) || []).every((n) =>
        (v.source.match(/\d+(?:\.\d+)?/g) || []).includes(n),
      );
      const overlap = c.length
        ? unique(c).filter((t) => s.includes(t)).length / unique(c).length
        : 0;
      const reverse = unique(c).every((t) => s.includes(t)) && !ordered;
      const reason = !c.length
        ? "empty"
        : !v.cited
          ? "uncited"
          : neg(c) !== neg(s)
            ? "negation"
            : !numeric
              ? "number"
              : reverse
                ? "order_requires_review"
                : "lexical_overlap";
      const score = reason === "lexical_overlap" ? overlap : 0,
        kept = score >= v.threshold && c.length > 0 && v.cited;
      const d = finiteList(v.deltas);
      return {
        summary:
          stage === 4
            ? "Cambio pareado medio " +
              (d.reduce((a, b) => a + b, 0) / d.length).toFixed(2) +
              "; las regresiones siguen visibles."
            : reason + ": los chequeos léxicos no pueden establecer verdad.",
        metrics: [
          metric("Solapamiento crudo de palabras", overlap.toFixed(3)),
          metric("Puntuación guardada", score.toFixed(3)),
          metric(
            "Estado",
            !c.length ? "no_evidence" : kept ? "lexical_match" : "needs_review",
          ),
          metric("Etiquetas de referencia faltantes", "recall / cobertura no disponible"),
        ],
        bars:
          stage === 4
            ? d.map((x, i) => bar("Pregunta " + (i + 1), x))
            : [
                bar("Solapamiento de palabras", overlap, 1),
                bar("Soporte guardado", score, 1),
              ],
        columns: ["Cheque", "Resultado"],
        rows: [
          ["Cita", v.cited],
          ["Acuerdo numérico", numeric],
          ["Coincidencia ordenada", ordered],
          ["Revisión humana necesaria", !kept],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-report-judge-1",
    Object.assign(
      {
        title: "Analiza aserciones y referencias de cita",
        steps: [
          {
            label: "Entrada",
            detail:
              "Audita cada oración factual por separado. Orchard tiene un límite de reintentos con fuente y una aserción de despliegue no relacionada; un marcador válido no debe hacer pasar todo el párrafo.",
          },
          {
            label: "Transformar",
            detail:
              "Worker A invokes worker B [S1]. Retry limit is 99 [S2].\nclaim 1 -> cites [S1]\nclaim 2 -> cites [S2]",
          },
          {
            label: "Verificar",
            detail:
              "Extrae marcadores antes de quitarlos del texto de la aserción. Deduplica marcadores repetidos sin descartar la identidad de la oración.",
          },
        ],
        caption:
          "¿Qué debería pasar cuando [S2] está ausente del mapa de evidencia?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-report-judge-2",
    Object.assign(
      {
        title: "Checa evidencia antes de promediar puntuaciones",
        steps: [
          {
            label: "Entrada",
            detail:
              'El solapamiento de palabras pierde relaciones. La aserción "Bob derrotó a Alice" comparte cada palabra con "Alice derrotó a Bob" pero invierte quién hizo qué. Rechaza la discrepancia de orden para revisión humana; no etiquetes este cheque como comprensión semántica.',
          },
          {
            label: "Transformar",
            detail:
              "source: Alice defeated Bob\nclaim: Bob defeated Alice\nword overlap=1; order check=false\nresult: order_requires_review",
          },
          {
            label: "Verificar",
            detail:
              "Compara tokens de contenido ordenados solo después de los guardas de negación y numéricos. Esta regla conservadora puede rechazar paráfrasis válidas, así que mantén el motivo visible.",
          },
        ],
        caption:
          "Escribe una paráfrasis verdadera que tu regla léxica rechace. ¿Qué evidencia necesitaría un humano para resolverla?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-report-judge-3",
    Object.assign(
      {
        title: "Reporta precisión, cobertura y recall de fuente",
        steps: [
          {
            label: "Entrada",
            detail:
              "Un reporte vacío no tiene evidencia y puntúa cero. El recall y la cobertura de hechos requieren etiquetas; sin etiquetas no están disponibles, en vez de ser automáticamente perfectos. Solo las aserciones soportadas ganan recall de fuente o cobertura.",
          },
          {
            label: "Transformar",
            detail:
              "empty claims -> score 0, state no_evidence\n3 lexical matches, no reference labels -> recall null, coverage null\nscore is computed only from available metrics",
          },
          {
            label: "Verificar",
            detail:
              "Rastrea las aserciones soportadas una vez y deriva todas las métricas de evidencia soportada de esa colección. No dejes que una cita colgante infle el recall de fuente.",
          },
        ],
        caption:
          "¿Por qué una puntuación de 100 de coincidencia léxica puede coexistir con recall no disponible?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-report-judge-4",
    Object.assign(
      {
        title: "Compara revisiones pareadas con intervalos bootstrap",
        steps: [
          {
            label: "Entrada",
            detail:
              "Compara las mismas preguntas antes y después de un cambio de reporte. Una ganancia en preguntas fáciles puede esconder una regresión dañina; preserva los deltas por pregunta junto al intervalo bootstrap.",
          },
          {
            label: "Transformar",
            detail:
              "baseline: q1=80,q2=70,q3=90\ncandidate: q1=85,q2=75,q3=60\ndeltas: +5,+5,-30; q3 remains a regression",
          },
          {
            label: "Verificar",
            detail:
              "Remuestrea deltas pareados con una semilla determinista. El intervalo describe esta muestra etiquetada, no la precisión factual en cada reporte futuro.",
          },
        ],
        caption:
          "¿Crearía agregar una segunda copia de q1 evidencia independiente?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
