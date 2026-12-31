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
      text("development", "Mensaje de desarrollo", "Invoice wrong"),
      text("holdout", "Mensaje de holdout", "INVOICE wrong"),
      text("groups", "Ids de grupo de desarrollo/holdout", "june,august"),
      text("baseline", "Acierto baseline por caso", "0,1,0"),
      text("candidate", "Acierto del candidato por caso", "1,1,1"),
      number("minimum", "Ganancia mínima de exactitud", 0.05, 0, 1, 0.05),
      check("approved", "Candidato exacto aprobado", false),
    ],
    calculate(v) {
      const normalize = (s) =>
        s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
      const [a, b] = v.groups.split(",").map((x) => x.trim());
      const contentLeak = normalize(v.development) === normalize(v.holdout),
        groupLeak = !!a && a === b;
      const old = finiteList(v.baseline),
        now = finiteList(v.candidate);
      if (
        old.length !== now.length ||
        old.concat(now).some((x) => x !== 0 && x !== 1)
      )
        throw Error("Usa listas de acierto 0/1 de igual longitud");
      const before = old.reduce((x, y) => x + y, 0) / old.length,
        after = now.reduce((x, y) => x + y, 0) / now.length,
        regressions = old.filter((n, i) => n === 1 && now[i] === 0).length;
      const eligible =
        !contentLeak &&
        !groupLeak &&
        after - before >= v.minimum &&
        !regressions;
      return {
        summary:
          contentLeak || groupLeak
            ? "La fuga bloquea la evaluación"
            : eligible
              ? v.approved
                ? "Candidato elegible y explícitamente aprobado"
                : "Candidato elegible; en espera de aprobación exacta"
              : "La compuerta bloquea la promoción",
        metrics: [
          metric("Fuga de contenido", contentLeak),
          metric("Fuga de grupo", groupLeak),
          metric("Ganancia", (after - before).toFixed(3)),
          metric("Regresiones", regressions),
        ],
        bars: [
          bar("Exactitud del baseline", before, 1),
          bar("Exactitud del candidato", after, 1),
        ],
        columns: ["Caso", "Acierto baseline", "Acierto candidato"],
        rows: old.map((x, i) => [i + 1, x, now[i]]),
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-self-improving-skill-loop-1",
    Object.assign(
      {
        title: "Divide casos etiquetados sin fuga de identidad",
        steps: [
          {
            label: "Entrada",
            detail:
              "La separación del holdout debe seguir el contenido y los grupos, no solo los ids. Dos tickets con ids diferentes pueden repetir el mismo mensaje del cliente. Normaliza el contenido y une los registros relacionados antes de asignar el componente a una partición.",
          },
          {
            label: "Transformar",
            detail:
              'id d1: "Invoice wrong"\nid h1: "INVOICE   wrong"\nfingerprint igual -> una partición, o rechaza el split explícito',
          },
          {
            label: "Verificar",
            detail:
              "Une ambas aristas de contenido duplicado y de grupo antes de hashear un componente. Rechaza etiquetas en conflicto para contenido normalizado idéntico.",
          },
        ],
        caption:
          "¿Dos mensajes distintos de un mismo hilo de cliente pueden tratarse de forma segura como ejemplos independientes?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-self-improving-skill-loop-2",
    Object.assign(
      {
        title: "Ejecuta y puntúa una skill de routing transparente",
        steps: [
          {
            label: "Entrada",
            detail:
              "La skill de routing es una lista ordenada transparente. Una regla requiere todos los términos, y gana la primera regla que coincide. Registra cada par esperado/predicho antes de calcular la exactitud para que los errores puedan impulsar una propuesta.",
          },
          {
            label: "Transformar",
            detail:
              'rule terms=[password,reset], label=access\n"password reset expired" -> access\n"password rejected" -> unknown',
          },
          {
            label: "Verificar",
            detail:
              "Normaliza las palabras de entrada una vez. Los conjuntos de términos vacíos nunca deben convertirse en reglas que emparejan todo.",
          },
        ],
        caption:
          "¿Qué pasa cuando una regla amplia temprana eclipsa a una regla posterior más precisa?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-self-improving-skill-loop-3",
    Object.assign(
      {
        title: "Propón reglas solo desde errores de desarrollo",
        steps: [
          {
            label: "Entrada",
            detail:
              "Propón solo desde errores de desarrollo. Invoice aparece en dos ejemplos de billing y puede volverse una regla; un término usado por ejemplos de billing y de access es ambiguo. Mantén el texto del holdout fuera de esta función.",
          },
          {
            label: "Transformar",
            detail:
              "development: invoice wrong; invoice late -> billing\nmin_support=2 -> candidate terms=[invoice]\nholdout: invoice missing -> used only after proposal",
          },
          {
            label: "Verificar",
            detail:
              "Cuenta cada término una vez por caso y recolecta todas las etiquetas asociadas. Requiere una etiqueta única y suficiente soporte independiente antes de proponerlo.",
          },
        ],
        caption:
          "¿Qué fallo causarían copias repetidas de un mensaje de desarrollo sin deduplicación?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-self-improving-skill-loop-4",
    Object.assign(
      {
        title: "Requiere una compuerta separada antes de la promoción",
        steps: [
          {
            label: "Entrada",
            detail:
              "Una compuerta de holdout aprobada produce un digest de candidato para revisión humana. La promoción requiere ese digest exacto, escribe un archivo de reglas versionado, y preserva el archivo previo para rollback. Los tickets de muestra publicados son ejemplos, no un benchmark no visto.",
          },
          {
            label: "Transformar",
            detail:
              "baseline accuracy=0; candidate accuracy=1; no regression -> eligible\nwrong digest -> no write\nexact digest -> promote and retain .previous",
          },
          {
            label: "Verificar",
            detail:
              "Vincula la aprobación al contenido serializado de la regla y recalcula el digest antes de escribir. Nunca infieras aprobación desde una buena puntuación.",
          },
        ],
        caption:
          "¿Cómo congelarías el siguiente holdout antes de editar la skill de nuevo?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
