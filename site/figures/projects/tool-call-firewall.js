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
      select("role", "Rol confiable", "editor", ["reader", "editor", "unknown"]),
      select("tool", "Tool solicitada", "write", ["read", "write", "shell"]),
      text("path", "Ruta relativa", "notes.md"),
      text("approvedText", "Contenido aprobado", "Publica después de restaurar"),
      text("content", "Contenido propuesto", "Publica después de restaurar"),
      check("approved", "Existe recibo de aprobación", true),
      check("used", "Recibo ya usado", false),
      number("entries", "Entradas de auditoría", 1, 0, 10),
      number("cap", "Capacidad de auditoría", 4, 1, 10),
    ],
    calculate(v) {
      const safe =
        !!v.path &&
        !v.path.startsWith(".") &&
        !v.path.startsWith("/") &&
        !v.path.includes("\\") &&
        v.path.split("/").every((p) => p && p !== "." && p !== "..");
      const policy =
        !["reader", "editor"].includes(v.role) || !safe
          ? "Deny"
          : v.tool === "read"
            ? "Allow"
            : v.role === "editor" && v.tool === "write"
              ? "ApprovalRequired"
              : "Deny";
      const authorized =
        policy === "Allow" ||
        (policy === "ApprovalRequired" &&
          v.approved &&
          !v.used &&
          v.approvedText === v.content);
      const result =
        v.entries >= v.cap
          ? "límite de auditoría"
          : policy === "Deny"
            ? "política denegada"
            : !authorized
              ? "aprobación faltante, cambiada o consumida"
              : "elegible para contención canónica y dispatch";
      return {
        summary: result,
        metrics: [
          metric("Política", policy),
          metric("Payload coincide", v.approvedText === v.content),
          metric("Puede autorizar", authorized),
          metric(
            "Tras la escritura",
            authorized && v.tool === "write" ? "used=true" : "sin consumo",
          ),
        ],
        bars: [
          bar("Entradas de auditoría", v.entries, v.cap),
          bar("Capacidad de auditoría", v.cap),
        ],
        columns: ["Frontera", "Resultado"],
        rows: [
          ["Identidad", v.role],
          ["Ruta léxica", safe],
          ["Reintento de aprobación", v.used ? "denegado" : "sin consumir"],
          ["Filesystem real", "comprobado por el dispatch nativo"],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-tool-call-firewall-1",
    Object.assign(
      {
        title: "Valida un sobre de llamada sin ambigüedad",
        steps: [
          {
            label: "Presupuesto de bytes",
            detail:
              "La aplicación que llama suministra la identidad; el modelo suministra solo una operación propuesta. El sobre compacto de Rust lleva un id de petición estable, rol, tool y argumento relativo sin delimitadores ni controles ambiguos.",
          },
          {
            label: "Campos del sobre",
            detail:
              "r1|reader|read|notes.md -> typed request\nr1|reader|read|notes.md|extra -> reject",
          },
          {
            label: "Puerta de control",
            detail:
              "Valida todo el sobre acotado antes de evaluar la política. En la CLI, trusted-role es un argumento del operador, no un campo aceptado desde texto del modelo.",
          },
        ],
        caption:
          "¿Qué se rompería si un modelo pudiera reemplazar reader por editor?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-tool-call-firewall-2",
    Object.assign(
      {
        title: "Evalúa la política de rol y ruta",
        steps: [
          {
            label: "Rol conocido",
            detail:
              "La política deniega roles desconocidos, tools no soportadas y componentes de ruta no seguros. Un reader puede leer una nota contenida; una escritura de editor necesita aprobación. Un allow léxico sigue de la contención real del filesystem en el dispatch.",
          },
          {
            label: "Componentes de ruta",
            detail:
              "reader + read notes.md -> Allow\nreader + write notes.md -> Deny\neditor + write notes.md -> ApprovalRequired",
          },
          {
            label: "Permiso de tool",
            detail:
              "Haz de Deny la rama por defecto. Comprueba rutas canónicas antes del acceso real a archivos; no confundas un veredicto de política con aislamiento del SO.",
          },
        ],
        caption:
          "¿Por qué puede escapar un symlink aunque su nombre relativo no contenga ningún componente padre?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-tool-call-firewall-3",
    Object.assign(
      {
        title: "Consume una aprobación ligada a la petición una sola vez",
        steps: [
          {
            label: "Puerta de decisión",
            detail:
              "El dispatcher real de archivos liga la aprobación a la petición tipada y al contenido de la escritura. Consume el recibo antes de ejecutar la escritura. Un payload cambiado o un reintento fallan y no pueden escribir de nuevo.",
          },
          {
            label: "Coincidir identidad",
            detail:
              'approved content="approved after restore"\nchanged content -> Conflict, file unchanged\nexact content -> write, used=true\nreplay -> Conflict',
          },
          {
            label: "Comprobar sin usar",
            detail:
              "Valida el tamaño del payload y la contención real antes de consumir la aprobación. Mantén el recibo de un solo uso en la misma frontera de aplicación confiable que el dispatch.",
          },
        ],
        caption:
          "¿Qué almacén persistente de recibos necesitarías antes de permitir reusar una aprobación entre reinicios de proceso?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-tool-call-firewall-4",
    Object.assign(
      {
        title: "Registra evidencia de auditoría acotada",
        steps: [
          {
            label: "Llamada única",
            detail:
              "La auditoría compacta registra resultados sin copiar contenidos de archivos. El ejecutable devuelve id de petición, argumento relativo, decisión, salida y si se consumió la aprobación y se denegó un reintento. Registra la identidad de la petición con el resultado de la aplicación al integrarla.",
          },
          {
            label: "Comprobación de capacidad",
            detail:
              "request r1 -> one policy row\nfile write succeeds -> approval_consumed=true\nsecond dispatch -> replay_denied=true",
          },
          {
            label: "Omitir argumentos",
            detail:
              "Rechaza ids de auditoría duplicados y registros completos antes de añadir. Esta auditoría acotada en memoria no es un registro durable a prueba de manipulación.",
          },
        ],
        caption:
          "¿Qué campos no secretos pondrías bajo hash para conectar un recibo de aprobación durable con un resultado de ejecución?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
