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
      text("before", "Política anterior", "los tokens vencen después de 60 minutos"),
      text("after", "Política entrante", "los tokens vencen después de 15 minutos"),
      check("present", "Documento presente en el corpus entrante", true),
      number("oldTime", "Timestamp anterior", 100, 0, 500),
      number("updated", "Timestamp entrante", 200, 0, 500),
      number("now", "Hora de consulta", 210, 0, 600),
      number("maxAge", "Edad máxima", 60, 0, 300),
      number("expected", "Versión esperada", 1, 0, 5),
      number("current", "Versión actual", 1, 0, 5),
    ],
    calculate(v) {
      const normal = (s) => s.normalize("NFC").replace(/\r\n/g, "\n").trim();
      const operation = !v.present
        ? "delete"
        : normal(v.before) !== normal(v.after)
          ? "update"
          : v.updated !== v.oldTime
            ? "refresh"
            : "unchanged";
      const age = v.now - v.updated,
        eligible = v.present && age >= 0 && age <= v.maxAge,
        commit = v.current === v.expected;
      return {
        summary:
          stage === 3
            ? commit
              ? "La versión coincide: siguiente snapshot " + (v.current + 1)
              : "Escritor obsoleto: preserva la versión " + v.current
            : stage === 4
              ? eligible
                ? "Fuente actual elegible"
                : "Fuente excluida al momento de la consulta"
              : "Operación planeada: " + operation,
        metrics: [
          metric("Operación", operation),
          metric("Edad", age),
          metric("Cita elegible", eligible),
          metric("CAS aceptado", commit),
        ],
        bars: [
          bar("Edad de la fuente", Math.max(0, age), v.maxAge),
          bar("Edad permitida", v.maxAge),
        ],
        columns: ["Campo", "Antes", "Después"],
        rows: [
          [
            "Texto normalizado",
            normal(v.before),
            v.present ? normal(v.after) : "(borrado)",
          ],
          ["Timestamp", v.oldTime, v.updated],
          ["Versión del snapshot", v.current, commit ? v.current + 1 : v.current],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-rag-freshness-pipeline-1",
    Object.assign(
      {
        title: "Normaliza documentos y huella dactilar del contenido",
        steps: [
          {
            label: "Entrada",
            detail:
              "La política de Orchard mantiene el mismo id de documento cuando cambia su timeout. Normaliza Unicode y finales de línea antes de hashear el cuerpo, y retén el tiempo actualizado por separado. Una observación posterior de contenido sin cambio es un refresh, no una reescritura.",
          },
          {
            label: "Transformar",
            detail:
              "id=orchard-auth\ntext: tokens expire after 60 minutes\nupdated: 100 -> 200\ncontent hash: unchanged",
          },
          {
            label: "Verificar",
            detail:
              "Hashea bytes UTF-8 normalizados. No hashees el timestamp en la identidad de contenido.",
          },
        ],
        caption:
          "¿Por qué dos versiones codificadas diferente de café deberían producir la misma huella?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-rag-freshness-pipeline-2",
    Object.assign(
      {
        title: "Planea inserciones, actualizaciones, borrados y refreshes",
        steps: [
          {
            label: "Entrada",
            detail:
              "La ingesta recibe un snapshot completo del corpus. El fixture after reemplaza una nota de respaldo retirada y edita la vida útil del token. Los ids faltantes deben borrarse para que la evidencia obsoleta no quede buscable.",
          },
          {
            label: "Transformar",
            detail:
              "before ids: orchard-auth, retired-backup\nafter ids: orchard-auth, restore-runbook\nupdate: orchard-auth; delete: retired-backup; insert: restore-runbook",
          },
          {
            label: "Verificar",
            detail:
              "Construye el mapa de ids entrante antes de decidir cualquier operación. Un id entrante duplicado es un error, no last-write-wins.",
          },
        ],
        caption:
          "¿Cómo cambiaría el contrato si el importador recibiera solo un feed de cambios parcial?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-rag-freshness-pipeline-3",
    Object.assign(
      {
        title: "Persiste un índice con reemplazo atómico",
        steps: [
          {
            label: "Entrada",
            detail:
              "Dos procesos de ingesta pueden leer la versión 1 simultáneamente. Un lock hermano persistente serializa sus chequeos de versión y escrituras de reemplazo. Exactamente uno puede commitear con expected_version=1; el siguiente escritor debe releer.",
          },
          {
            label: "Transformar",
            detail:
              "writer A expects 1 -> commits version 2\nwriter B expects 1 -> stale index version\nindex.json.lock remains as the stable lock inode",
          },
          {
            label: "Verificar",
            detail:
              "En POSIX, sostén flock a través de lectura, comparación, fsync y rename. Nunca hagas unlink del lock después de liberarlo: los procesos en espera podrían entonces lockear archivos diferentes.",
          },
        ],
        caption:
          "¿Qué pasa si un proceso sale después de escribir el archivo temporal pero antes del rename?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-rag-freshness-pipeline-4",
    Object.assign(
      {
        title: "Excluye evidencia expirada al momento de la consulta",
        steps: [
          {
            label: "Entrada",
            detail:
              "Después de la edición, una consulta debe regresar la política de 15 minutos y nunca el texto retirado de 60 minutos. La frescura se exige al responder, incluso si ningún job de ingesta ha corrido desde el último snapshot.",
          },
          {
            label: "Transformar",
            detail:
              "updated=200; now=210; max_age=60 -> age 10, eligible\nupdated=200; now=500; max_age=60 -> age 300, excluded",
          },
          {
            label: "Verificar",
            detail:
              "Lee un snapshot commiteado para la consulta. Regresa su versión y el hash de la fuente con cada hit para que los llamadores detecten citas obsoletas.",
          },
        ],
        caption:
          "¿Debería un documento con fecha futura recibir una edad negativa y convertirse en el mejor resultado?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
