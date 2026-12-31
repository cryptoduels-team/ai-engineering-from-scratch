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
      text("query", "Solicitud", "release replicas"),
      text(
        "keywords",
        "Palabras clave de la skill separadas por comas",
        "release,replicas,release",
      ),
      text(
        "files",
        "Rutas cambiadas separadas por comas",
        "deploy/orchard.yaml,deploy/orchard.yaml",
      ),
      number("competitor", "Puntuación del segundo skill", 6, 0, 20),
      number("margin", "Margen de puntuación requerido", 2, 0, 6),
      check("permission", "Permiso de lectura de dependencias disponible", true),
    ],
    calculate(v) {
      const q = new Set(words(v.query)),
        keywords = unique(
          v.keywords
            .split(",")
            .map((x) => x.trim().normalize("NFC").toLowerCase()),
        ).filter((w) => words(w).some((t) => q.has(t)));
      const paths = unique(
        v.files.split(",").map((x) => x.trim().replaceAll("\\", "/")),
      ).filter((p) => p.startsWith("deploy/") && !p.split("/").includes(".."));
      const score = keywords.length * 2 + paths.length * 3;
      const status =
        score === 0
          ? "sin coincidencia"
          : Math.abs(score - v.competitor) < v.margin
            ? "ambiguo"
            : v.competitor > score
              ? "gana otro skill"
              : !v.permission
                ? "bloqueado"
                : "listo";
      return {
        summary:
          status +
          (status === "listo" ? ": check-tests -> release-review" : ""),
        metrics: [
          metric("Puntos por palabras clave", keywords.length * 2),
          metric("Puntos por rutas", paths.length * 3),
          metric("Los duplicados aportan", "0"),
          metric("Margen", Math.abs(score - v.competitor)),
        ],
        bars: [bar("Revisión de release", score), bar("Otro skill", v.competitor)],
        columns: ["Evidencia", "Aporte"],
        rows: keywords
          .map((w) => ["palabra-clave:" + w, 2])
          .concat(paths.map((p) => ["ruta:" + p, 3])),
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-skill-router-1",
    Object.assign(
      {
        title: "Analiza un catálogo de skills tipado",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Descubre un skill a partir del nombre y la descripción de su SKILL.md, y luego lee routing.json como una extensión local de enrutamiento. El nombre del directorio debe coincidir con el nombre del skill. Los metadatos de enrutamiento no forman parte del formato portable de skills.",
          },
          {
            label: "Analiza un catálogo de skills tipado",
            detail:
              "skills/release-review/SKILL.md -> name release-review\nrouting.json -> keywords,paths,priority,requires,permissions",
          },
          {
            label: "Observa el resultado",
            detail:
              "Valida el registro fusionado con parseSkill. Rechaza archivos de descubrimiento mediante enlace simbólico o demasiado grandes antes de analizarlos.",
          },
        ],
        caption:
          "¿Qué debería ocurrir cuando el directorio release-review declara el nombre publish?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-router-2",
    Object.assign(
      {
        title: "Puntúa palabras y rutas del repositorio",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "La evidencia repetida no debe inflar una coincidencia. La solicitud Orchard repite la misma ruta cambiada, pero debería ganar su aporte de ruta solo una vez. Las palabras clave aportan dos puntos y las rutas coincidentes distintas aportan tres.",
          },
          {
            label: "Puntúa palabras y rutas del repositorio",
            detail:
              "keywords release,replicas -> 4 points\nfiles deploy/orchard.yaml repeated twice -> 3 points\nscore=7, not 10",
          },
          {
            label: "Observa el resultado",
            detail:
              "Canoniza los separadores y deduplica antes de puntuar. Mantén las razones alineadas con la evidencia exacta contabilizada.",
          },
        ],
        caption:
          "¿Deberían contar como dos observaciones independientes dos reglas de ruta distintas que coinciden con un archivo?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-router-3",
    Object.assign(
      {
        title: "Resuelve dependencias antes de la ejecución",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Seleccionar release-review primero requiere check-tests. Un recorrido en profundidad emite las dependencias antes del skill seleccionado y valida los permisos en todo el grafo. Una dependencia denegada bloquea todo el plan.",
          },
          {
            label: "Resuelve dependencias antes de la ejecución",
            detail:
              "release-review requires check-tests\nallowed=[read]\nplan=[check-tests,release-review]",
          },
          {
            label: "Observa el resultado",
            detail:
              "Rastrea por separado los conjuntos active y visited: active encuentra ciclos, visited previene la ejecución repetida. No agregues un padre antes que sus dependencias.",
          },
        ],
        caption:
          "¿Qué ocurriría si check-tests requiriera en secreto un permiso de red?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-skill-router-4",
    Object.assign(
      {
        title: "Se abstiene en solicitudes ambiguas o bloqueadas",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Abstente cuando dos skills puntúan demasiado cerca o el plan elegido necesita permisos no disponibles. Una explicación de por qué se detuvo el enrutamiento es más útil que un skill ganador arbitrario.",
          },
          {
            label: "Se abstiene en solicitudes ambiguas o bloqueadas",
            detail:
              "publish request -> release-publish score 2\nallowed=[read]; publish requires network\nstatus=blocked, no execution plan",
          },
          {
            label: "Observa el resultado",
            detail:
              "Aplica el margen de puntuación antes de planificar dependencias. Trata el ranking como evidencia para la selección, no como autoridad para ejecutar una herramienta.",
          },
        ],
        caption:
          "¿Cómo ajustarías una palabra clave ambigua sin sobreajustar al ejemplo de solicitud?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
