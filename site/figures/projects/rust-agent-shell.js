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
        throw Error("Usa números finitos separados por comas");
      return n;
    });

  const buildLab = (stage) => ({
    controls: [
      text("command", "Acción propuesta", "search Restore\trelease.md"),
      text(
        "content",
        "Texto de release.md",
        "Orchard release. Restore evidence verified.",
      ),
      number("used", "Acciones ya usadas", 1, 0, 10),
      number("limit", "Límite de acciones", 3, 1, 10),
      number("byteLimit", "Presupuesto de bytes del archivo", 64, 1, 200),
    ],
    calculate(v) {
      const match = v.command.match(
        /^(help|pwd|quit|list|read|search)(?: (.*))?$/,
      );
      let reason = "aceptado",
        result = "";
      const bytes = new TextEncoder().encode(v.content).length;
      const args = match?.[2] || "";
      let file = args,
        pattern = "";
      if (match?.[1] === "search") {
        const p = args.split("\t");
        pattern = p[0];
        file = p[1] || "";
        if (p.length !== 2 || !pattern || !file)
          reason = "search requiere patrón<TAB>ruta";
      }
      if (!match) reason = "gramática no admitida";
      else if (v.used >= v.limit) reason = "presupuesto agotado";
      else if (file.startsWith("/") || file.split("/").includes(".."))
        reason = "ruta rechazada";
      else if (["read", "search"].includes(match[1]) && bytes > v.byteLimit)
        reason = "presupuesto de archivo excedido";
      if (reason === "aceptado")
        result =
          match[1] === "search"
            ? v.content.includes(pattern)
              ? "1:" + v.content
              : "sin coincidencia"
            : match[1] === "read"
              ? v.content
              : match[1] === "quit"
                ? "sesión cerrada"
                : match[1];
      return {
        summary: reason + (result ? ": " + result : ""),
        metrics: [
          metric("Bytes de entrada", new TextEncoder().encode(v.command).length),
          metric("Bytes del archivo", bytes),
          metric("Siguiente secuencia", Math.min(v.used + 1, v.limit)),
          metric("Modelo de ruta", "solo léxico; el runtime también canoniza"),
        ],
        bars: [
          bar("Acciones usadas", v.used, v.limit),
          bar("Límite de acciones", v.limit),
          bar("Bytes del archivo", bytes, v.byteLimit),
        ],
        columns: ["Límite", "Valor"],
        rows: [
          ["Gramática", match?.[1] || "rechazado"],
          ["Ruta", file],
          ["Resultado", result || reason],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-rust-agent-shell-1",
    Object.assign(
      {
        title: "Analiza un lenguaje de acciones deliberadamente pequeño",
        steps: [
          {
            label: "Valida la entrada",
            detail:
              "El proceso Rust acepta un lenguaje de herramientas deliberadamente pequeño. Su adaptador Python acepta JSONL con ids del solicitante y argumentos de herramientas, y luego traduce solo los comandos conocidos. Ningún argumento se convierte en un comando del shell del sistema operativo.",
          },
          {
            label: "Aplica el límite",
            detail:
              '{"id":"evidence","tool":"search","arguments":{"pattern":"Restore","path":"release.md"}}\nwire: search Restore<TAB>release.md',
          },
          {
            label: "Inspecciona la salida",
            detail:
              "Rechaza caracteres de control en los argumentos del adaptador para que una ruta no pueda inyectar un segundo comando. Distingue el rechazo de análisis del fallo de ejecución.",
          },
        ],
        caption:
          "¿Por qué debe rechazarse una nueva línea literal en una ruta del solicitante antes de la serialización de stdin?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-rust-agent-shell-2",
    Object.assign(
      {
        title: "Confina las herramientas de archivo a una raíz acotada",
        steps: [
          {
            label: "Valida la entrada",
            detail:
              "Resuelve release.md bajo la raíz del espacio de trabajo antes de leerlo. Una ruta léxica puede parecer inofensiva mientras un symlink apunta a un archivo fuera del espacio de trabajo. El resultado es contención a nivel de aplicación, no un sandbox de proceso.",
          },
          {
            label: "Aplica el límite",
            detail:
              "workspace=/work/orchard\nrelease.md -> /work/orchard/release.md -> allowed\nlink.md -> /outside/credentials -> rejected",
          },
          {
            label: "Inspecciona la salida",
            detail:
              "Canoniza la raíz y el destino, y luego compara los componentes de la ruta. Acota los bytes leídos así como la longitud inicial de los metadatos.",
          },
        ],
        caption:
          "¿Qué carrera permanece si otro proceso reemplaza una ruta después de canonizarla?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-rust-agent-shell-3",
    Object.assign(
      {
        title: "Rastrea presupuestos y estado terminal",
        steps: [
          {
            label: "Valida la entrada",
            detail:
              "La sesión posee un presupuesto de solicitudes y un estado terminal. Las solicitudes inválidas también consumen un intento. Expone el presupuesto mediante el argumento ejecutable y --limit del adaptador para que los solicitantes puedan razonar sobre trabajo acotado.",
          },
          {
            label: "Aplica el límite",
            detail:
              "limit=2\nrequest 1: list -> step 1\nrequest 2: rejected grammar -> step 2\nrequest 3 -> terminal budget_exhausted",
          },
          {
            label: "Inspecciona la salida",
            detail:
              "Incrementa una vez por solicitud recibida, antes del despacho. Una vez cerrada, la sesión no debe leer más archivos.",
          },
        ],
        caption:
          "¿Cómo debe manejar un cliente una salida que termina antes de que su id de solicitud reciba un evento?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-rust-agent-shell-4",
    Object.assign(
      {
        title: "Transmite eventos JSON acotados a través de stdin real",
        steps: [
          {
            label: "Valida la entrada",
            detail:
              "Un cliente lee un evento JSON a la vez y lo empareja con el id de solicitud añadido por el adaptador. Vaciar cada línea permite que una UI muestre observaciones sin esperar a que el proceso termine.",
          },
          {
            label: "Aplica el límite",
            detail:
              "request evidence -> {request_id:evidence, seq:2, kind:ok}\noutput: 2:Restore evidence: rehearsal completed at 09:20 UTC.",
          },
          {
            label: "Inspecciona la salida",
            detail:
              "Usa bloques BufRead para acotar la asignación antes de construir una cadena de comando. Escapa en JSON la salida de las herramientas en lugar de concatenar texto crudo de archivos.",
          },
        ],
        caption: "¿Qué sucede si un archivo contiene comillas, tabuladores o una nueva línea?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
