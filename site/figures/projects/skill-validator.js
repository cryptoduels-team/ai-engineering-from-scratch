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
      text("name", "Nombre de metadatos", "orchard-release"),
      text("directory", "Nombre de directorio", "orchard-release"),
      text("description", "Descripción", "Revisa la evidencia de despliegue"),
      text("body", "Instrucciones", "Lee el registro de restauración antes de aprobar."),
      text("resource", "Ruta de recurso", "references/restore.md"),
      check("activate", "Activar instrucciones", true),
      number("budget", "Presupuesto de caracteres", 120, 0, 300),
    ],
    calculate(v) {
      const grammar =
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.name) && v.name.length <= 64,
        identity = v.name === v.directory;
      const safe =
        !!v.resource &&
        !v.resource.startsWith("/") &&
        !v.resource.includes("\\") &&
        v.resource.split("/").every((p) => p && p !== "." && p !== "..");
      const discovery = v.name + ": " + v.description,
        context = discovery + (v.activate && v.body ? "\n\n" + v.body : "");
      const count = [...context].length;
      return {
        summary: !grammar
          ? "Nombre inválido"
          : !identity
            ? "Conflicto de identidad de directorio"
            : !safe
              ? "Ruta de recurso rechazada"
              : count > v.budget
                ? "Límite: el contexto completo no cabe"
                : "Contexto completo aceptado por las comprobaciones modeladas",
        metrics: [
          metric("Nombre válido", grammar),
          metric("El directorio coincide", identity),
          metric("Caracteres", count),
          metric("Tokens", "sin medir"),
        ],
        bars: [
          bar("Caracteres de contexto", count, v.budget),
          bar("Caracteres permitidos", v.budget),
        ],
        columns: ["Límite", "Valor"],
        rows: [
          ["Metadatos entrecomillados", "name: " + JSON.stringify(v.name)],
          ["Descubrimiento", discovery],
          ["Contexto", context],
          [
            "Recurso",
            safe
              ? "relativo léxicamente; el filesystem debe comprobarse"
              : "rechazado",
          ],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-skill-validator-1",
    Object.assign(
      {
        title: "Analiza un subconjunto explícito de frontmatter",
        steps: [
          {
            label: "Límite de cabecera",
            detail:
              "El instalador emite metadatos entrecomillados. Acepta escalares planos de una línea y escalares entrecomillados compatibles con JSON, incluidas comillas escapadas y Unicode. Rechaza tags, aliases y YAML multilínea en lugar de reinterpretarlos silenciosamente.",
          },
          {
            label: "División de clave",
            detail:
              'description: "Check \\"replicas\\" first"\ndescripción analizada: Check "replicas" first\ndescription: | -> sintaxis no soportada',
          },
          {
            label: "Compuerta de duplicados",
            detail:
              "Divide una línea de cabecera en su primer dos puntos. Decodifica los valores entrecomillados antes de la validación de metadatos; las claves duplicadas son conflictos.",
          },
        ],
        caption:
          "¿Por qué un subconjunto compatible con estándares necesita un error explícito de sintaxis no soportada?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-validator-2",
    Object.assign(
      {
        title: "Valida nombres y descripciones",
        steps: [
          {
            label: "Leer campos",
            detail:
              "Los metadatos identifican un paquete. Orchard-release con una letra mayúscula falla la gramática portable en minúsculas; orchard-release en un directorio de otro nombre falla la validación de identidad.",
          },
          {
            label: "Gramática del nombre",
            detail:
              "directory=orchard-release\nname=orchard-release -> válido\nname=orchard--release -> nombre inválido",
          },
          {
            label: "Identidad de carpeta",
            detail:
              "Cuenta los bytes del nombre y los valores escalares Unicode de la descripción según el contrato. Preserva la descripción humana después de analizar.",
          },
        ],
        caption:
          "¿Por qué cambiar un nombre de directorio debería requerir cambiar los metadatos también?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-validator-3",
    Object.assign(
      {
        title: "Contiene rutas de recurso",
        steps: [
          {
            label: "Entrada relativa",
            detail:
              "La búsqueda de recursos es relativa a la carpeta de la skill. Resuelve references/restore.md y verifica que su ruta canónica permanezca dentro de esa carpeta; rechaza el traversing hacia el padre antes de leer nada.",
          },
          {
            label: "Compuerta de componentes",
            detail:
              "recurso references/restore.md -> archivo contenido\nrecurso ../private.md -> componente inválido\nsymlink fuera del root -> escapa del root",
          },
          {
            label: "Canalizar",
            detail:
              "Valida los componentes de ruta antes de unir, luego canaliza. Este loader educativo no cierra las carreras adversarias de reemplazo de ruta.",
          },
        ],
        caption:
          "¿Por qué starts_with sobre el texto de ruta crudo es insuficiente para la contención?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-validator-4",
    Object.assign(
      {
        title: "Carga contexto dentro de un presupuesto de caracteres",
        steps: [
          {
            label: "Descubrir metadatos",
            detail:
              "El descubrimiento carga solo metadatos; la activación añade instrucciones. El CLI puede entonces añadir una referencia explícita si el contexto completo cabe. Cuenta caracteres, no bytes ni tokens del modelo, y nunca trunca media instrucción.",
          },
          {
            label: "Elegir activación",
            detail:
              "metadata length=80; body=120; separators=2\nla activación necesita 202 caracteres\npresupuesto 200 -> Límite",
          },
          {
            label: "Contar caracteres",
            detail:
              "Ensambla el contexto completo antes de comparar su conteo de caracteres con el presupuesto. Incluye separadores y el texto de recurso solicitado.",
          },
        ],
        caption:
          "¿Cómo expondrías un presupuesto basado en tokenizer sin confundirlo con este límite de caracteres?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
