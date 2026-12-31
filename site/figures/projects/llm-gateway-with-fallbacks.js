(function () {
  "use strict";
  const text = (key, label, value) => ({ key, label, type: "text", value });
  const number = (key, label, value, min, max) => ({
    key,
    label,
    type: "range",
    value,
    min,
    max,
    step: 1,
  });
  const classify = (status) => {
    if (!Number.isInteger(status) || status < 100 || status > 599)
      return "inválido";
    if (status >= 200 && status < 300) return "éxito";
    if (status === 429 || status >= 500) return "reintento";
    return "terminal";
  };
  function config(title, detail, lab) {
    return {
      title,
      steps: [
        { label: "Inspecciona el límite", detail },
        {
          label: "Cambia la entrada",
          detail: "El resultado de abajo se calcula a partir de los controles actuales.",
        },
      ],
      caption: detail,
      lab,
    };
  }
  window.AIFSProjectFigures.register(
    "pj-llm-gateway-with-fallbacks-1",
    config(
      "Valida el orden de proveedores",
      "Solo los endpoints configurados son elegibles; las URLs duplicadas no crean intentos extra.",
      {
        controls: [
          text(
            "urls",
            "URLs de proveedores separadas por comas",
            "https://primary.example/v1/chat/completions, http://127.0.0.1:11434/v1/chat/completions",
          ),
        ],
        calculate(v) {
          const seen = new Set();
          const rows = v.urls.split(",").map((raw) => {
            raw = raw.trim();
            let status = "aceptada";
            try {
              const u = new URL(raw);
              const local = ["localhost", "127.0.0.1", "[::1]"].includes(
                u.hostname,
              );
              if (
                u.username ||
                u.password ||
                u.hash ||
                u.search ||
                (u.protocol !== "https:" && !(u.protocol === "http:" && local))
              )
                status = "inválida";
              else if (seen.has(raw)) status = "duplicada";
            } catch {
              status = "inválida";
            }
            seen.add(raw);
            return [raw, status];
          });
          const accepted = rows.filter((r) => r[1] === "aceptada").length;
          const invalid = rows.some((r) => r[1] === "inválida");
          return {
            summary: invalid
              ? "Rechaza la lista de proveedores antes de cualquier solicitud"
              : `${accepted} proveedores distintos en el orden de entrada`,
            metrics: [{ label: "Elegibles", value: invalid ? 0 : accepted }],
            bars: [
              { label: "Entradas aceptadas", value: accepted, max: rows.length },
            ],
            columns: ["Endpoint", "Decisión"],
            rows,
          };
        },
      },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-llm-gateway-with-fallbacks-2",
    config(
      "Clasifica un estado observado",
      "429 y los errores de servidor permiten fallback; otros errores detienen esta ruta.",
      {
        controls: [number("status", "Estado HTTP", 503, 0, 650)],
        calculate(v) {
          const kind = classify(v.status);
          return {
            summary: `${v.status} → ${kind}`,
            metrics: [{ label: "Puede hacer fallback", value: kind === "reintento" }],
            bars: ["éxito", "reintento", "terminal", "inválido"].map((label) => ({
              label,
              value: kind === label ? 1 : 0,
              max: 1,
            })),
          };
        },
      },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-llm-gateway-with-fallbacks-3",
    config(
      "Lectura de respuesta acotada",
      "Los límites de bytes y los plazos son independientes. El tiempo aquí es un modelo, no una medición de red.",
      {
        controls: [
          text("body", "Cuerpo de la respuesta", '{"answer":"ready"}'),
          number("limit", "Límite de bytes de la respuesta", 24, 1, 128),
          number("delay", "Tiempo de respuesta modelado (ms)", 70, 0, 200),
          number("deadline", "Plazo restante (ms)", 100, 1, 200),
        ],
        calculate(v) {
          const bytes = new TextEncoder().encode(v.body).length;
          const read = Math.min(bytes, v.limit + 1);
          let summary = "Respuesta aceptada";
          if (v.delay > v.deadline)
            summary = "Cancelada antes de que la respuesta se complete";
          else if (bytes > v.limit)
            summary = "Respuesta rechazada: límite de bytes excedido";
          return {
            summary,
            metrics: [
              { label: "Bytes UTF-8", value: bytes },
              { label: "Bytes acotados leídos si se completa", value: read },
            ],
            bars: [
              {
                label: "Bytes de la respuesta",
                value: bytes,
                max: Math.max(bytes, v.limit),
              },
              {
                label: "Tiempo consumido",
                value: Math.min(v.delay, v.deadline),
                max: v.deadline,
              },
            ],
            columns: ["Límite", "Valor"],
            rows: [
              ["Techo de lectura del cuerpo", v.limit + 1],
              ["Tiempo restante", Math.max(0, v.deadline - v.delay)],
            ],
          };
        },
      },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-llm-gateway-with-fallbacks-4",
    config(
      "Comparte un plazo entre fallbacks",
      "Simula respuestas observadas ordenadas; cada intento gasta el mismo presupuesto de tiempo global.",
      {
        controls: [
          text(
            "providers",
            "JSON de observaciones de proveedores",
            '[{"status":503,"ms":35,"bytes":40},{"status":200,"ms":50,"bytes":90}]',
          ),
          number("attempts", "Intentos máximos", 2, 1, 5),
          number("deadline", "Plazo total (ms)", 65, 1, 250),
          number("limit", "Bytes máximos de respuesta", 128, 1, 256),
        ],
        calculate(v) {
          const providers = JSON.parse(v.providers);
          if (!Array.isArray(providers) || !providers.length)
            throw new Error("Se esperaban observaciones de proveedores");
          let elapsed = 0,
            attempts = 0,
            state = "agotado";
          const rows = [];
          for (const p of providers) {
            if (
              !Number.isFinite(p.ms) ||
              p.ms < 0 ||
              !Number.isFinite(p.bytes) ||
              p.bytes < 0 ||
              classify(p.status) === "inválido"
            )
              throw new Error("Usa un estado válido, ms y bytes no negativos");
            if (attempts >= v.attempts) break;
            attempts++;
            if (elapsed + p.ms >= v.deadline) {
              elapsed = v.deadline;
              state = "cancelado";
              rows.push([attempts, "plazo", elapsed, 0]);
              break;
            }
            elapsed += p.ms;
            const kind = classify(p.status);
            rows.push([attempts, p.status, elapsed, v.deadline - elapsed]);
            if (p.bytes > v.limit) {
              state = "límite de respuesta";
              break;
            }
            if (kind === "éxito") {
              state = "completado";
              break;
            }
            if (kind === "terminal") {
              state = "error terminal";
              break;
            }
          }
          return {
            summary: `${state} tras ${attempts} intentos y ${elapsed} ms`,
            metrics: [{ label: "Tiempo restante", value: v.deadline - elapsed }],
            bars: [
              { label: "Milisegundos gastados", value: elapsed, max: v.deadline },
              { label: "Intentos", value: attempts, max: v.attempts },
            ],
            columns: ["Intento", "Resultado", "Ms transcurridos", "Ms restantes"],
            rows,
          };
        },
      },
    ),
  );
})();
