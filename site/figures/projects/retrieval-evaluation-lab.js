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
      text("grades", "Juicios id:grado", "a:3,b:1,c:0"),
      text("order", "Ranking del candidato", "b,a,c"),
      text("baseline", "Ranking baseline", "c,b,a"),
      number("k", "Corte k", 3, 1, 6),
    ],
    calculate(v) {
      const grade = {};
      v.grades.split(",").forEach((part) => {
        const [id, raw] = part.trim().split(":");
        const n = Number(raw);
        if (!id || !Number.isInteger(n) || n < 0 || n > 3 || id in grade)
          throw Error("Se requieren ids únicos con calificaciones 0..3");
        grade[id] = n;
      });
      const rank = (s) => {
        const ids = s
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
        if (unique(ids).length !== ids.length)
          throw Error("El ranking contiene ids duplicados");
        return ids;
      };
      const ideal = Object.values(grade)
        .sort((a, b) => b - a)
        .slice(0, v.k)
        .reduce((sum, n, i) => sum + (2 ** n - 1) / Math.log2(i + 2), 0);
      const calculate = (ids) => {
        const top = ids.slice(0, v.k),
          hits = top.filter((id) => grade[id] > 0).length,
          relevant = Object.values(grade).filter((n) => n > 0).length;
        const dcg = top.reduce(
          (sum, id, i) => sum + (2 ** (grade[id] || 0) - 1) / Math.log2(i + 2),
          0,
        );
        return {
          precision: hits / v.k,
          recall: relevant ? hits / relevant : 0,
          dcg,
          ndcg: ideal ? dcg / ideal : 0,
          unjudged: top.filter((id) => !(id in grade)).length,
        };
      };
      const ids = rank(v.order),
        a = calculate(rank(v.baseline)),
        b = calculate(ids);
      return {
        summary:
          stage === 4
            ? "Cambio de NDCG " +
              (b.ndcg - a.ndcg).toFixed(4) +
              (b.ndcg < a.ndcg ? " = regresión" : "")
            : stage === 1
              ? "Evidencia única rankeada validada."
              : "La ganancia descontada se calcula desde el orden editable.",
        metrics: Object.entries(b).map(([key, val]) =>
          metric(key, typeof val === "number" ? Number(val.toFixed(4)) : val),
        ),
        bars: [
          bar("NDCG baseline", a.ndcg, 1),
          bar("NDCG del candidato", b.ndcg, 1),
        ],
        columns: ["Rank", "Documento", "Relevancia", "Ganancia descontada"],
        rows: ids
          .slice(0, v.k)
          .map((id, i) => [
            i + 1,
            id,
            grade[id] ?? "sin juiciar",
            ((2 ** (grade[id] || 0) - 1) / Math.log2(i + 2)).toFixed(4),
          ]),
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-retrieval-evaluation-lab-1",
    Object.assign(
      {
        title: "Valida rankings y juicios graduados",
        steps: [
          {
            label: "Ranking",
            detail:
              "Un ranking es una lista ordenada de ids de documento únicos. La consulta de restore de Orchard tiene evidencia graduada: un procedimiento de recuperación es más útil que una mención pasajera en las release notes.",
          },
          {
            label: "Juicios",
            detail:
              "juicios: restore=3, release=1, cafe=0\nranking: [release, restore, restore] -> error de duplicado",
          },
          {
            label: "Contrato",
            detail:
              "Valida rankings y juicios antes de puntuar. Mantén visibles los documentos sin juiciar en lugar de asumir que fueron revisados y hallados irrelevantes.",
          },
        ],
        caption:
          "¿Qué significa un juicio faltante cuando tu corpus acaba de ganar una nota nueva?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-retrieval-evaluation-lab-2",
    Object.assign(
      {
        title: "Calcula precisión y recall en k",
        steps: [
          {
            label: "Corte",
            detail:
              "En k=2, recuperar una nota relevante y una nota irrelevante da precisión 1/2. Si las etiquetas contienen dos notas relevantes, el recall también es 1/2. El denominador viene de un lugar distinto en cada métrica.",
          },
          {
            label: "Aciertos",
            detail:
              "ranking[:2]=[restore,cafe]\netiquetas relevantes={restore,release}\nprecision=1/2; recall=1/2",
          },
          {
            label: "Denominadores",
            detail:
              "Cuenta como relevantes las etiquetas de relevancia positiva, no solo las llaves en el mapa de juicios. Mantén el corte suministrado incluso cuando se devuelven menos resultados.",
          },
        ],
        caption:
          "¿Por qué aumentar k puede mejorar el recall mientras baja la precisión?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-retrieval-evaluation-lab-3",
    Object.assign(
      {
        title: "Recompensa la evidencia útil cerca del top",
        steps: [
          {
            label: "Rank",
            detail:
              "Coloca la evidencia más fuerte antes. Con ganancias 3 y 1, rankear la fuente más débil primero reduce la ganancia descontada aunque el conjunto de documentos recuperados no cambie.",
          },
          {
            label: "Descontar",
            detail:
              "ranking [release,restore]: DCG=1 + 7/log2(3)=5.4165\nideal [restore,release]: DCG=7 + 1/log2(3)=7.6309\nNDCG=0.7098",
          },
          {
            label: "Normalizar",
            detail:
              "Usa la ganancia 2^relevancia-1 y el descuento log2(rank+1). Normaliza contra el mejor orden etiquetado en el mismo corte.",
          },
        ],
        caption: "¿Qué debería devolver NDCG si todas las ganancias etiquetadas son cero?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-retrieval-evaluation-lab-4",
    Object.assign(
      {
        title: "Compara sistemas consulta por consulta",
        steps: [
          {
            label: "Alinear",
            detail:
              "La fixture de tres consultas suministrada mejora la recuperación de release y café mientras empeora la de restore. Ordena los deltas por consulta para que la evidencia de recuperación perdida aparezca antes del agregado.",
          },
          {
            label: "Medir",
            detail:
              "release: mejorado\ncafe: mejorado\nrestore: regresionó\n--fail-on-regression -> exit 1",
          },
          {
            label: "Agregar",
            detail:
              "Alinea los sistemas en los ids de consulta de los juicios. Guarda los ids rankeados antes/después con cada delta; un número solo no identifica la fuente que se movió.",
          },
        ],
        caption: "¿Qué consulta merece revisión primero si el NDCG promedio sube?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
