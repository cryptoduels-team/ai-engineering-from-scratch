(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-distributed-eval-farm-1", {
    title: "Asigna la identidad de cada caso a un único bucket",
    steps: [
      {
        label: "Lee los IDs",
        detail:
          "Los identificadores son cadenas UTF-8 únicas y no vacías. Cambiar el prompt altera la identidad del conjunto de datos, pero no cambia el bucket del ID.",
      },
      {
        label: "Hashear bytes",
        detail:
          "FNV-1a hace XOR de cada byte y luego multiplica módulo 2^32. El hash es independiente del orden de llegada de la entrada.",
      },
      {
        label: "Aplica el módulo",
        detail:
          "El índice del shard es el hash módulo la cantidad de shards. Cambiar la cantidad de shards requiere una nueva ejecución.",
      },
    ],
    caption:
      "Estos buckets usan las mismas operaciones FNV-1a de 32 bytes que el núcleo de Go, incluidas las entradas UTF-8.",
    lab: {
      controls: [
        {
          key: "ids",
          label: "IDs de casos separados por comas",
          type: "text",
          value: "case-a,case-b,case-c,case-d",
        },
        {
          key: "shards",
          label: "Cantidad de shards",
          type: "range",
          value: 4,
          min: 1,
          max: 8,
          step: 1,
        },
      ],
      calculate(v) {
        const ids = v.ids.split(",").map((x) => x.trim());
        if (ids.some((x) => !x) || new Set(ids).size !== ids.length)
          return {
            summary: "Rechaza identificadores vacíos o repetidos",
            metrics: [{ label: "Registros", value: ids.length }],
            bars: [],
          };
        const buckets = Array.from({ length: v.shards }, () => []);
        const rows = ids.map((id) => {
          let hash = 2166136261;
          for (const byte of new TextEncoder().encode(id)) {
            hash = Math.imul(hash ^ byte, 16777619) >>> 0;
          }
          const shard = hash % v.shards;
          buckets[shard].push(id);
          return [id, hash, shard];
        });
        return {
          summary: "Cada caso pertenece a exactamente un bucket",
          metrics: [
            { label: "Casos", value: ids.length },
            {
              label: "Shards activos",
              value: buckets.filter((b) => b.length).length,
            },
          ],
          columns: ["Caso", "Hash de 32 bits", "Shard"],
          rows,
          bars: buckets.map((b, i) => ({
            label: "Shard " + i,
            value: b.length,
            max: ids.length,
          })),
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-distributed-eval-farm-2", {
    title: "Persiste el arriendo antes de que el worker empiece",
    steps: [
      {
        label: "Lee el propietario actual",
        detail:
          "El coordinador recarga la instantánea compartida mientras sostiene el bloqueo estable del registro.",
      },
      {
        label: "Comprueba la expiración",
        detail:
          "Un shard sin terminar se vuelve reclámable exactamente en el límite de expiración.",
      },
      {
        label: "Avanza la versión",
        detail:
          "El propietario de reemplazo recibe la siguiente versión, y luego la instantánea se guarda antes de que comience el trabajo.",
      },
    ],
    caption:
      "El propietario anterior posee v1 hasta 110. Calcula si el nuevo puede reclamar y qué versión pasa a ser autoritativa.",
    lab: {
      controls: [
        {
          key: "now",
          label: "Tiempo de reclamo del reemplazo",
          type: "range",
          value: 110,
          min: 100,
          max: 125,
          step: 1,
        },
        {
          key: "ttl",
          label: "Duración del arriendo del reemplazo",
          type: "range",
          value: 10,
          min: 1,
          max: 30,
          step: 1,
        },
        {
          key: "done",
          label: "El anterior ya completó",
          type: "checkbox",
          value: false,
        },
      ],
      calculate(v) {
        const acquire = !v.done && v.now >= 110;
        let summary = "El propietario anterior retiene v1";
        if (v.done) summary = "El shard completado permanece cerrado";
        else if (acquire) summary = "El propietario nuevo adquiere v2";
        return {
          summary: summary,
          metrics: [
            { label: "Versión actual", value: acquire ? 2 : 1 },
            { label: "Expiración", value: acquire ? v.now + v.ttl : 110 },
            { label: "Arriendo anterior restante", value: Math.max(0, 110 - v.now) },
          ],
          bars: [
            { label: "Tiempo de reclamo", value: v.now, max: 160 },
            {
              label: "Expiración resultante",
              value: acquire ? v.now + v.ttl : 110,
              max: 160,
            },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-distributed-eval-farm-3", {
    title: "La reentrega confirma la misma evidencia",
    steps: [
      {
        label: "Comprueba propietario y versión",
        detail: "Un arriendo antiguo no puede escribir aunque su respuesta sea correcta.",
      },
      {
        label: "Maneja la reentrega del recibo",
        detail:
          "Un recibo completado idéntico se confirma sin reabrir el shard.",
      },
      {
        label: "Aplica la expiración a la primera finalización",
        detail:
          "Un primer resultado debe llegar antes de la expiración; un duplicado posterior solo confirma el resultado existente.",
      },
    ],
    caption:
      "El propietario actual es el nuevo en v2, expiración 120. La identidad, la igualdad de resultados y el tiempo de primera finalización tienen roles separados.",
    lab: {
      controls: [
        {
          key: "version",
          label: "Versión enviada",
          type: "number",
          value: 2,
          min: 1,
          max: 4,
          step: 1,
        },
        {
          key: "old",
          label: "Enviar como propietario anterior",
          type: "checkbox",
          value: false,
        },
        {
          key: "done",
          label: "Recibo ya comprometido",
          type: "checkbox",
          value: true,
        },
        {
          key: "same",
          label: "Bytes de resultado idénticos",
          type: "checkbox",
          value: true,
        },
        {
          key: "now",
          label: "Tiempo de llegada",
          type: "range",
          value: 125,
          min: 110,
          max: 140,
          step: 1,
        },
      ],
      calculate(v) {
        const identity = v.version === 2 && !v.old;
        const accepted = identity && (v.done ? v.same : v.now < 120);
        let summary = "Rechaza la primera finalización expirada";
        if (!identity) summary = "Aislado: propietario o versión incorrectos";
        else if (accepted && v.done)
          summary = "Acuse idempotente; sin nuevo resultado";
        else if (accepted) summary = "Acepta la primera finalización";
        else if (v.done) summary = "Rechaza el recibo en conflicto";
        return {
          summary: summary,
          metrics: [
            { label: "Aceptado", value: accepted ? 1 : 0 },
            { label: "Recibos nuevos", value: accepted && !v.done ? 1 : 0 },
            {
              label: "Escrituras de resultado tras la decisión",
              value: v.done || accepted ? 1 : 0,
            },
          ],
          bars: [
            { label: "Llegada", value: v.now, max: 140 },
            { label: "Expiración", value: 120, max: 140 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-distributed-eval-farm-4", {
    title: "Calcula olas acotadas de workers",
    steps: [
      {
        label: "Acota las devoluciones de llamada",
        detail:
          "Como máximo el número configurado de devoluciones de llamada del pool lanza un proceso hijo a la vez.",
      },
      {
        label: "Reclama y puntúa",
        detail:
          "Cada hijo reclama un shard persistido, compara las respuestas registradas y envía un recibo aislado.",
      },
      {
        label: "Recolecta cada ola",
        detail:
          "El coordinador espera la ola actual antes de despachar otra; las ejecuciones completadas retienen todos los recibos.",
      },
    ],
    caption:
      "Un cálculo de planificación con duraciones de shards suministradas. Estima el tiempo de ola, no el rendimiento medido del modelo.",
    lab: {
      controls: [
        {
          key: "durations",
          label: "Duraciones de shards en ms",
          type: "text",
          value: "80,20,40,60",
        },
        {
          key: "workers",
          label: "Ranhuras concurrentes de procesos",
          type: "range",
          value: 2,
          min: 1,
          max: 8,
          step: 1,
        },
      ],
      calculate(v) {
        const durations = v.durations.split(",").map((x) => Number(x.trim()));
        if (
          durations.length > 32 ||
          durations.some((x) => !Number.isFinite(x) || x <= 0)
        )
          return {
            summary: "Introduce de 1 a 32 duraciones positivas",
            metrics: [],
            bars: [],
          };
        let time = 0;
        const rows = [];
        for (let i = 0; i < durations.length; i += v.workers) {
          const batch = durations.slice(i, i + v.workers);
          batch.forEach((d, j) =>
            rows.push(["shard-" + (i + j), "slot-" + (j + 1), time, time + d]),
          );
          time += Math.max(...batch);
        }
        const serial = durations.reduce((a, b) => a + b, 0);
        return {
          summary: "Las barreras de ola esperan al shard más lento de cada lote",
          metrics: [
            { label: "Tiempo de reloj estimado en ms", value: time },
            { label: "Procesos hijos totales", value: durations.length },
            {
              label: "Máximo de hijos concurrentes",
              value: Math.min(v.workers, durations.length),
            },
            { label: "Olas", value: Math.ceil(durations.length / v.workers) },
          ],
          columns: ["Shard", "Ranhura", "Inicio en ms", "Fin en ms"],
          rows,
          bars: [
            { label: "Tiempo serial", value: serial, max: serial },
            { label: "Tiempo de ola acotada", value: time, max: serial },
          ],
        };
      },
    },
  });
})();
