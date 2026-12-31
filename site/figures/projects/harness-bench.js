(function () {
  "use strict";
  const field = (key, label, value) => ({ key, label, type: "text", value });
  const range = (key, label, value, max) => ({
    key,
    label,
    type: "range",
    value,
    min: 0,
    max,
    step: 1,
  });
  function config(title, detail, lab) {
    return {
      title,
      steps: [
        { label: "Lee las entradas", detail },
        {
          label: "Calcula el resultado",
          detail:
            "Cambia un control e inspecciona el estado intermedio recalculado.",
        },
      ],
      caption: detail,
      lab,
    };
  }
  window.AIFSProjectFigures.register(
    "pj-harness-bench-1",
    config(
      "Valida los casos del benchmark",
      "Analiza el JSON editable de casos antes de ejecutar cualquier política.",
      {
        controls: [
          field(
            "cases",
            "JSON de casos",
            '[{"ID":"expiry","Prompt":"Link lifetime?","Expected":"15 minutes"},{"ID":"restore","Prompt":"Final state?","Expected":"ready"}]',
          ),
          range("limit", "Casos máximos", 3, 6),
        ],
        calculate(v) {
          const cases = JSON.parse(v.cases);
          if (!Array.isArray(cases)) throw new Error("Se esperaba un array de casos");
          const seen = new Set();
          const rows = cases.map((c) => {
            let status = "accepted";
            if (
              !c ||
              typeof c !== "object" ||
              Object.keys(c).some(
                (k) => !["ID", "Prompt", "Expected", "Evidence"].includes(k),
              )
            )
              status = "unknown field or invalid record";
            else if (
              ["ID", "Prompt", "Expected"].some(
                (k) => typeof c[k] !== "string" || !c[k].trim(),
              )
            )
              status = "missing field";
            else if (
              c.Evidence !== undefined &&
              (!Array.isArray(c.Evidence) ||
                c.Evidence.some((s) => typeof s !== "string"))
            )
              status = "invalid evidence";
            else if (seen.has(c.ID)) status = "duplicate ID";
            seen.add(c?.ID);
            return [c?.ID || "(faltante)", status];
          });
          const invalid = rows.filter((r) => r[1] !== "accepted").length;
          const over = cases.length > v.limit;
          return {
            summary: over
              ? "Rechazado: presupuesto de casos excedido"
              : invalid
                ? "Rechazado: repara los registros inválidos"
                : "Conjunto de casos tipado aceptado",
            metrics: [
              { label: "Casos", value: cases.length },
              { label: "Registros inválidos", value: invalid },
            ],
            bars: [
              {
                label: "Casos / límite",
                value: cases.length,
                max: Math.max(1, v.limit, cases.length),
              },
            ],
            columns: ["Caso", "Validación"],
            rows,
          };
        },
      },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-harness-bench-2",
    config(
      "Inspecciona la normalización de coincidencia exacta",
      "Las mayúsculas y los espacios pueden cambiar; los números y la puntuación siguen siendo significativos.",
      {
        controls: [
          field("actual", "Respuesta del modelo", " 15   MINUTES "),
          field("expected", "Respuesta esperada", "15 minutes"),
        ],
        calculate(v) {
          const normalize = (s) =>
            s.trim().split(/\s+/u).join(" ").toLowerCase();
          const actual = normalize(v.actual),
            expected = normalize(v.expected);
          const correct = expected !== "" && actual === expected;
          return {
            summary: correct
              ? "Contrato de respuesta exacta cumplido"
              : "Falló el contrato de respuesta",
            metrics: [{ label: "Puntuación", value: correct ? 1 : 0 }],
            bars: [{ label: "Correcta", value: correct ? 1 : 0, max: 1 }],
            columns: ["Campo", "Valor normalizado"],
            rows: [
              ["actual", actual],
              ["expected", expected],
            ],
          };
        },
      },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-harness-bench-3",
    config(
      "Ejecuta una política acotada",
      "Un modelo de tres casos predefinido ilustra la contabilidad real de llamadas. Esta figura no hace llamadas de red.",
      {
        controls: [
          {
            key: "policy",
            label: "Política",
            type: "select",
            value: "retry-errors",
            options: ["baseline", "retry-errors", "evidence"].map((value) => ({
              value,
              label: value,
            })),
          },
          range("budget", "Presupuesto de llamadas", 4, 6),
          field("stale", "Respuesta sin evidencia de caducidad", "60 minutes"),
        ],
        calculate(v) {
          let calls = 0,
            attempted = 0,
            correct = 0,
            errors = 0,
            state = "completado";
          const cases = [
            { id: "expiry", expected: "15 minutes" },
            { id: "restore", expected: "ready" },
            { id: "price", expected: "unknown" },
          ];
          const rows = [];
          for (const c of cases) {
            if (calls >= v.budget) {
              state = "presupuesto-agotado";
              break;
            }
            attempted++;
            let failed = false,
              answer = "";
            const attempts = v.policy === "retry-errors" ? 2 : 1;
            for (let attempt = 1; attempt <= attempts; attempt++) {
              if (calls >= v.budget) {
                state = "presupuesto-agotado";
                break;
              }
              calls++;
              failed =
                c.id === "restore" && attempt === 1 && v.policy !== "evidence";
              answer = c.expected;
              if (c.id === "expiry" && v.policy !== "evidence")
                answer = v.stale;
              rows.push([c.id, attempt, failed ? "error del proveedor" : answer]);
              if (!failed) break;
            }
            if (failed) errors++;
            else if (answer.trim().toLowerCase() === c.expected) correct++;
          }
          return {
            summary: `${state}: ${correct}/3 correctas usando ${calls} llamadas`,
            metrics: [
              { label: "Casos intentados", value: attempted },
              { label: "Errores finales", value: errors },
            ],
            bars: [
              { label: "Correctas / todos los casos", value: correct, max: 3 },
              {
                label: "Llamadas / presupuesto",
                value: calls,
                max: Math.max(1, v.budget),
              },
            ],
            columns: ["Caso", "Intento", "Respuesta observada"],
            rows,
          };
        },
      },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-harness-bench-4",
    config(
      "Revisa los recibos de comparación",
      "Los totales iguales son insuficientes: compara el conjunto de datos y la configuración del modelo completos antes de clasificar.",
      {
        controls: [
          field("datasetA", "Recibo de datos A", "orchard-v1-ordered"),
          field("datasetB", "Recibo de datos B", "orchard-v1-ordered"),
          field(
            "modelA",
            "Configuración del modelo A",
            '{"model":"local","max_tokens":128}',
          ),
          field(
            "modelB",
            "Configuración del modelo B",
            '{"max_tokens":128,"model":"local"}',
          ),
          range("correctA", "Correctas de A, de 3", 1, 3),
          range("correctB", "Correctas de B, de 3", 2, 3),
        ],
        calculate(v) {
          const canonical = (s) => {
            const value = JSON.parse(s);
            if (!value || Array.isArray(value) || typeof value !== "object")
              throw new Error("La configuración del modelo debe ser un objeto");
            return JSON.stringify(
              Object.keys(value)
                .sort()
                .map((key) => [key, value[key]]),
            );
          };
          const datasetSame = v.datasetA !== "" && v.datasetA === v.datasetB;
          const modelSame = canonical(v.modelA) === canonical(v.modelB);
          const comparable = datasetSame && modelSame;
          const rows = [
            ["A", v.correctA, 3],
            ["B", v.correctB, 3],
          ];
          if (comparable)
            rows.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
          return {
            summary: comparable
              ? `Comparable bajo el mismo presupuesto fijo de cuatro llamadas. Líder: ${rows[0][0]}`
              : "Rechaza la comparación: los recibos no coinciden",
            metrics: [
              { label: "Coincidencia de datos", value: datasetSame },
              { label: "Coincidencia de modelo", value: modelSame },
            ],
            bars: [
              { label: "Correctas de A", value: v.correctA, max: 3 },
              { label: "Correctas de B", value: v.correctB, max: 3 },
            ],
            columns: ["Ejecución", "Correctas", "Total"],
            rows,
          };
        },
      },
    ),
  );
})();
