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
      text("baseline", "Respuesta baseline", '{"source":"source: notes.md"}'),
      text("candidate", "Respuesta candidata", "Ready. source: notes.md"),
      text("required", "Substring requerida", "source:"),
      number("minimum", "Fracción mínima de paso", 1, 0, 1, 0.1),
      number("budget", "Regresiones permitidas", 0, 0, 2),
    ],
    calculate(v) {
      const score = (s) => {
        let valid = true;
        try {
          JSON.parse(s);
        } catch {
          valid = false;
        }
        return [valid, s.includes(v.required)];
      };
      const a = score(v.baseline),
        b = score(v.candidate);
      const regressions = a.filter((x, i) => x && !b[i]).length;
      const passes = b.filter(Boolean).length;
      const ship = passes / 2 >= v.minimum && regressions <= v.budget;
      return {
        summary:
          stage === 4
            ? (ship ? "Envía" : "Bloquea") +
              ": las pruebas pareadas controlan la decisión."
            : "Compara la sintaxis JSON y la atribución de fuente de forma independiente.",
        metrics: [
          metric("Pruebas de candidata", passes + "/2"),
          metric("Regresiones", regressions),
          metric("Decisión", ship ? "envía" : "bloquea"),
        ],
        bars: [
          bar("Pruebas de baseline", a.filter(Boolean).length, 2),
          bar("Pruebas de candidata", passes, 2),
        ],
        columns: ["Promesa", "Baseline", "Candidata", "Cambio"],
        rows: ["Sintaxis JSON", "Locator de fuente"].map((s, i) => [
          s,
          a[i],
          b[i],
          a[i] === b[i] ? "estable" : b[i] ? "mejorada" : "regresada",
        ]),
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-prompt-regression-tester-1",
    Object.assign(
      {
        title: "Valida casos antes de puntuar",
        steps: [
          {
            label: "Casos",
            detail:
              "Orchard debe devolver JSON y preservar un locator de fuente. Mantén `format-json` y `source-link` como ids de caso diferentes: son promesas separadas para el llamador. El cassette hashea toda la lista de casos, incluyendo prompts y pruebas, antes de comparar corridas.",
          },
          {
            label: "Validar",
            detail:
              'case ids: [format-json, source-link]\nchecks: json; contains("source:")\nrepeat format-json -> rechazar antes del replay',
          },
          {
            label: "Congelar",
            detail:
              "Construye un conjunto de ids mientras validas. Valida cada tipo de prueba antes de buscar una respuesta grabada.",
          },
        ],
        caption:
          "Cambia solo la redacción del prompt. ¿Por qué el hash del caso anterior debe dejar de coincidir?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-prompt-regression-tester-2",
    Object.assign(
      {
        title: "Puntúa salidas grabadas sin un modelo",
        steps: [
          {
            label: "Replay",
            detail:
              "Una respuesta JSON válida aún puede omitir su fuente. Puntúa cada aserción y retén los resultados individuales para que un mantenedor pueda ver qué promesa falló.",
          },
          {
            label: "Aserciones",
            detail:
              'response: {"answer":"ready"}\njson -> true\ncontains("source:") -> false\ncase passed -> false',
          },
          {
            label: "Evidence",
            detail:
              "Evalúa la lista de pruebas primero, luego aplica all(). Una respuesta faltante no debe convertirse en una lista de pruebas vacía aprobada.",
          },
        ],
        caption:
          "¿Convertir la respuesta a minúsculas antes de una prueba excludes cambiaría el contrato para API_KEY?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-prompt-regression-tester-3",
    Object.assign(
      {
        title: "Compara los mismos casos entre revisiones",
        steps: [
          {
            label: "Baseline",
            detail:
              "La candidata corrige la atribución de fuente pero reemplaza el JSON legible por máquina con prosa amable. Apareja los ids de caso antes de calcular el promedio: una mejora no repara otra interfaz rota.",
          },
          {
            label: "Candidata",
            detail:
              "format-json: pasa -> falla = regresada\nsource-link: falla -> pasa = mejorada\ntasa de paso agregada: sin cambio",
          },
          {
            label: "Aparear",
            detail:
              "Mantén el modelo, la configuración y el hash del caso junto a las respuestas. El CLI rechaza cambios de modelo/configuración salvo que permits explícitamente ese experimento.",
          },
        ],
        caption:
          "¿Cómo explicarías una tasa de paso plana al dueño del consumidor JSON?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-prompt-regression-tester-4",
    Object.assign(
      {
        title: "Aprueba releases con tolerancias explícitas",
        steps: [
          {
            label: "Umbrales",
            detail:
              "Tu puerta de release es una política ejecutable. Con tres casos y una regresión, una candidata se bloquea aunque sus otras respuestas mejoren. Guarda el diff JSON y Markdown como artefactos de CI.",
          },
          {
            label: "Evidence",
            detail:
              "casos=3; candidata pasa=2; regresiones=1\nfracción mínima de paso=1; presupuesto de regresión=0\ndecisión=bloquea; CLI exit=1",
          },
          {
            label: "Decisión",
            detail:
              "Revisa que los umbrales sean finitos y la suite no esté vacía antes de comparar números. El estado de salida debe coincidir con la decisión reportada.",
          },
        ],
        caption:
          "¿Qué aserción agregarías tras un incidente de soporte real, y cómo conservarías la procedencia de su grabación?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
