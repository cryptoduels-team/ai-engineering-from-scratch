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
      text("text", "Texto a estimar", "Explain Orchard guest tokens"),
      number("ratio", "Caracteres por token estimado", 4, 1, 8),
      number("input", "Tokens de entrada registrados", 100, 0, 500),
      number("cached", "Tokens de entrada en caché", 40, 0, 500),
      number("output", "Tokens de salida registrados", 20, 0, 200),
      number("inputRate", "nano-dólares de entrada/token", 2, 0, 20),
      number("cachedRate", "nano-dólares en caché/token", 1, 0, 20),
      number("outputRate", "nano-dólares de salida/token", 5, 0, 20),
      number("reservation", "nano-dólares reservados", 600, 0, 2000),
    ],
    calculate(v) {
      if (v.cached > v.input)
        throw Error("Los tokens en caché no pueden exceder los tokens de entrada");
      const uncached = (v.input - v.cached) * v.inputRate,
        cache = v.cached * v.cachedRate,
        output = v.output * v.outputRate,
        total = uncached + cache + output;
      return {
        summary:
          stage === 1
            ? "Aproximación: " +
              Math.ceil([...v.text].length / v.ratio) +
              " tokens, no un conteo del proveedor"
            : total > v.reservation
              ? "El uso registrado excede la reserva"
              : "Liquida el uso registrado y libera la reserva sin usar",
        metrics: [
          metric("Tokens estimados", Math.ceil([...v.text].length / v.ratio)),
          metric("nano-dólares reales", total),
          metric("Reserva sin usar", Math.max(0, v.reservation - total)),
          metric("Exceso", Math.max(0, total - v.reservation)),
        ],
        bars: [
          bar("Cobro de entrada sin caché", uncached),
          bar("Cobro de entrada en caché", cache),
          bar("Cobro de salida", output),
        ],
        columns: ["Componente", "Tokens", "Tarifa", "Cobro"],
        rows: [
          ["Entrada", v.input - v.cached, v.inputRate, uncached],
          ["En caché", v.cached, v.cachedRate, cache],
          ["Salida", v.output, v.outputRate, output],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-token-counter-and-cost-meter-1",
    Object.assign(
      {
        title: "Estima texto con un límite documentado",
        steps: [
          {
            label: "Contar escalares",
            detail:
              "Empieza con una aproximación visible. A cuatro caracteres por token, 21 valores escalares Unicode estiman seis tokens. Esta es una línea base para la planificación de preflight; los conteos reales del proveedor pueden diferir por idioma, puntuación y tokenizer.",
          },
          {
            label: "Leer la razón",
            detail: "characters=21; ratio=4\nceil(21/4)=6 tokens estimados",
          },
          {
            label: "División por exceso",
            detail:
              "Usa el cociente más una comprobación de residuo, evitando desbordamiento por sumar ratio-1. Nunca etiquetes este resultado como un conteo del tokenizer del proveedor.",
          },
        ],
        caption:
          "¿Por qué el mismo número de caracteres puede costar conteos de tokens distintos en dos idiomas?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-token-counter-and-cost-meter-2",
    Object.assign(
      {
        title: "Valida el uso registrado",
        steps: [
          {
            label: "Analizar contadores",
            detail:
              "El adaptador JSON lee el uso registrado de entrada/salida y los detalles de entrada en caché. Rust valida el trío input,output,cached correspondiente. Los tokens en caché son un subconjunto de los tokens de entrada, no un cobro de entrada adicional.",
          },
          {
            label: "Comprobar sin signo",
            detail:
              "input_tokens=100; output_tokens=20; cached_tokens=40\nwire=100,20,40\nentrada sin caché=60",
          },
          {
            label: "Subconjunto en caché",
            detail:
              "Rechaza booleanos, valores negativos y conteos en caché por encima de la entrada. Mantén la normalización de la respuesta del proveedor fuera del núcleo aritmético.",
          },
        ],
        caption:
          "¿Qué debería pasar cuando una respuesta del proveedor omite el uso de entrada requerido?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-token-counter-and-cost-meter-3",
    Object.assign(
      {
        title: "Precifica con enteros comprobados",
        steps: [
          {
            label: "Cobro sin caché",
            detail:
              "Usa tarjetas de tarifa entera suministradas en nano-dólares por token. Con input=2, output=5 y cached=1, la solicitud registrada cuesta 260 nano-dólares. Estas tarifas de fixture no son precios actuales del proveedor.",
          },
          {
            label: "Cobro de caché",
            detail:
              "60 sin caché * 2 = 120\n40 en caché * 1 = 40\n20 salida * 5 = 100\ntotal=260 nano_dollars",
          },
          {
            label: "Cobro de salida",
            detail:
              "Multiplica y suma con operaciones u64 comprobadas. No redondees cada componente a través de dólares de punto flotante.",
          },
        ],
        caption:
          "¿Cómo afectaría un desbordamiento a la admisión de presupuesto si la aritmética envolvió silenciosamente?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-token-counter-and-cost-meter-4",
    Object.assign(
      {
        title: "Admite trabajo contra un libro mayor",
        steps: [
          {
            label: "Leer el libro mayor",
            detail:
              "Reproduce las reservas contra el uso registrado. La primera solicitud de Orchard reserva 600 y liquida 260, liberando 340. Una solicitud posterior que requiere 1,500 se bloquea cuando solo quedan 430. El JSON guardado retiene los ids de solicitud y todos los campos de liquidación.",
          },
          {
            label: "Suma comprobada",
            detail:
              "limit=1000\nsolicitud 1 reserved=600 actual=260 unused=340\nsolicitud 2 actual=310 -> spent=570\nremaining=430; reserva mayor -> bloqueado",
          },
          {
            label: "Comparar el límite",
            detail:
              "Una liquidación debe registrar el uso real incluso cuando excede la estimación. Marca un exceso explícitamente; no lo escondas acotando el costo facturado.",
          },
        ],
        caption:
          "¿Qué campos puede reutilizar el agent-budget-planner sin confundir una cotización con el uso real?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
