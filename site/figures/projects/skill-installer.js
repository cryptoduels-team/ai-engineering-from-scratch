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
      text("name", "Nombre de la skill", "orchard-release"),
      text("description", "Descripción", "Revisa la evidencia de despliegue"),
      text("file", "Ruta del recurso", "references/checklist.md"),
      select("agent", "Agente destino", "codex", ["codex", "claude", "cursor"]),
      text("installed", "Texto del archivo instalado", "Verifica las réplicas"),
      text("current", "Texto del archivo local actual", "Verifica las réplicas"),
      text("incoming", "Texto de la mejora entrante", "Verifica las réplicas y restaura"),
      check("digestMatches", "El digest de la fuente confiable coincide", true),
    ],
    calculate(v) {
      const valid =
        /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(v.name) &&
        !v.name.includes("--") &&
        !!v.description.trim() &&
        [...v.description].length <= 1024;
      const safe =
        !!v.file &&
        !v.file.startsWith("/") &&
        !v.file.includes("\\") &&
        !v.file.split("/").some((x) => !x || x === "." || x === "..") &&
        !/^[A-Za-z]:/.test(v.file);
      const conflict = v.installed !== v.current;
      const destination =
        {
          codex: ".agents/skills",
          claude: ".claude/skills",
          cursor: ".cursor/skills",
        }[v.agent] +
        "/" +
        v.name;
      return {
        summary:
          !valid || !safe
            ? "Paquete rechazado"
            : !v.digestMatches
              ? "Discrepancia de integridad"
              : conflict
                ? "Mejora bloqueada: conserva la edición local"
                : stage === 2
                  ? "Los metadatos entre comillas son compatibles con el validador"
                  : "El paquete puede prepararse en " + destination,
        metrics: [
          metric("Metadatos válidos", valid),
          metric("Ruta contenida léxicamente", safe),
          metric("Conflicto con edición local", conflict),
        ],
        bars: [
          bar("Caracteres actuales", [...v.current].length),
          bar("Caracteres de la mejora", [...v.incoming].length),
        ],
        columns: ["Campo", "Valor"],
        rows: [
          ["Destino", destination],
          ["Nombre YAML", "name: " + JSON.stringify(v.name)],
          ["Descripción YAML", "description: " + JSON.stringify(v.description)],
          [
            "Diferencia de mejora",
            v.current === v.incoming
              ? "sin cambios"
              : v.current + " -> " + v.incoming,
          ],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-skill-installer-1",
    Object.assign(
      {
        title: "Valida un paquete portátil",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Un paquete portátil lleva metadatos y archivos UTF-8 relativos. Trata SKILL.md como documento de entrada y rechaza cualquier nombre de recurso que pueda escapar de la raíz de instalación seleccionada. El paquete Orchard original incluye una lista de verificación de restauración.",
          },
          {
            label: "Valida un paquete portátil",
            detail:
              "name=orchard-release\nfiles: SKILL.md, references/checklist.md\n../settings.json -> rejected",
          },
          {
            label: "Observa el resultado",
            detail:
              "Valida cada ruta de archivo antes de crear directorios. Reserva .installed.json para el recibo del instalador.",
          },
        ],
        caption:
          "¿Por qué debe rechazarse una barra invertida de Windows incluso cuando la máquina actual usa rutas con barra?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-installer-2",
    Object.assign(
      {
        title: "Traduce metadatos y hashea contenido",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Serializa el nombre y la descripción como escalares YAML entre comillas dobles compatibles con JSON. El validador Rust acepta ese mismo subconjunto, incluidos los escapes. Los digests de origen y traducido difieren porque la traducción reescribe los metadatos.",
          },
          {
            label: "Traduce metadatos y hashea contenido",
            detail:
              'source bundle digest -> expected source identity\ntranslated SKILL.md: name: "orchard-release"\ntranslated digest -> installed content identity',
          },
          {
            label: "Observa el resultado",
            detail:
              "Ordena las entradas de archivo antes de hashear. Un digest verifica el contenido contra una expectativa confiable; calcularlo a partir de bytes no confiables no establece la identidad del editor.",
          },
        ],
        caption:
          "¿Cómo debería sobrevivir una descripción que contiene una comilla al viaje de ida y vuelta entre instalador y validador?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-installer-3",
    Object.assign(
      {
        title: "Instala atómicamente dentro de una raíz",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Instala en una raíz desechable propiedad del solicitante. El instalador escribe cada archivo en un directorio hermano privado y lo renombra dentro de la ruta de descubrimiento del agente solo después de que el paquete esté completo.",
          },
          {
            label: "Instala atómicamente dentro de una raíz",
            detail:
              "root/.agents/skills/orchard-release/\nSKILL.md + references/checklist.md + .installed.json",
          },
          {
            label: "Observa el resultado",
            detail:
              "Revisa los directorios padre en busca de symlinks antes de preparar. Mantén el mapeo de directorios del agente separado del contenido portátil de la skill.",
          },
        ],
        caption:
          "¿Qué debería observar un lector si una escritura falla antes del renombrado?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-installer-4",
    Object.assign(
      {
        title: "Protege las ediciones durante las mejoras",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Una mejora debe preservar las ediciones locales. Compara los archivos actuales con el digest instalado anterior y rechaza archivos modificados o no gestionados. La demo edita la lista de verificación, reintenta la instalación y conserva la edición.",
          },
          {
            label: "Protege las ediciones durante las mejoras",
            detail:
              "installed checklist hash=A\nlocal edit -> current hash=B\nupgrade -> modified installation; local text remains",
          },
          {
            label: "Observa el resultado",
            detail:
              "Lee el recibo existente y verifica su lista de archivos antes de mover el destino. Restaura una copia de seguridad movida si el renombrado final falla.",
          },
        ],
        caption:
          "¿Qué debería mostrar una fusión revisable antes de reemplazar una lista de verificación editada localmente?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
