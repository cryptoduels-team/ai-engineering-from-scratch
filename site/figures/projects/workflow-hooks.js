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
      text(
        "rule",
        "Corrección sensible a mayúsculas",
        "Read API_KEY; never rename it to api_key.",
      ),
      text(
        "sessions",
        "Sesiones de origen separadas por comas",
        "review-a,review-a,review-b",
      ),
      text("scope", "Alcance de la regla", "orchard"),
      text("activeScope", "Alcance actual", "orchard"),
      select("state", "Estado de la regla", "candidate", [
        "candidate",
        "approved",
        "retired",
      ]),
      number("minimum", "Sesiones independientes requeridas", 2, 1, 5),
    ],
    calculate(v) {
      const normalized = v.rule.trim().replace(/\s+/g, " "),
        sessions = unique(
          v.sessions
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
        enough = sessions.length >= v.minimum;
      const scope = v.scope.trim().toLowerCase(),
        match =
          scope === "global" || scope === v.activeScope.trim().toLowerCase(),
        inject = v.state === "approved" && match;
      return {
        summary:
          stage === 1
            ? "La regla almacenada preserva las mayúsculas: " + normalized
            : inject
              ? "Inyecta la regla aprobada con su alcance y su evidencia"
              : v.state === "retired"
                ? "La regla retirada queda excluida"
                : !match
                  ? "Discordancia de alcance"
                  : enough
                    ? "Sesiones suficientes; aún se requiere aprobación explícita"
                    : "Sesiones independientes insuficientes",
        metrics: [
          metric("Sesiones independientes", sessions.length),
          metric(
            "Entregas repetidas",
            v.sessions.split(",").filter((x) => x.trim()).length -
              sessions.length,
          ),
          metric("Alcance coincide", match),
          metric("Inyectar regla", inject),
        ],
        bars: [
          bar("Apoyo independiente", sessions.length, v.minimum),
          bar("Apoyo requerido", v.minimum),
        ],
        columns: ["Sesión", "Localizador de evidencia"],
        rows: sessions.map((s, i) => [
          s,
          "session:" + s + "#correction-" + (i + 1),
        ]),
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-workflow-hooks-1",
    Object.assign(
      {
        title: "Captura correcciones con procedencia",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "Una corrección es evidencia de una sesión específica y de un localizador de origen. Preserva el caso exacto de API_KEY en la regla; plegar mayúsculas convertiría una instrucción útil en una contradictoria.",
          },
          {
            label: "Captura correcciones con procedencia",
            detail:
              "rule: Read API_KEY; never rename it to api_key.\nscope: Orchard -> orchard\nsource locator: local:orchard/config.py:12",
          },
          {
            label: "Observa el resultado",
            detail:
              "Normaliza el alcance para la coincidencia, pero solo colapsa los espacios en blanco de la regla. Rechaza datos obvios con forma de credencial antes de que entren en el almacén duradero.",
          },
        ],
        caption:
          "¿Qué partes de un extracto de origen debe sanear el solicitante antes de la ingesta?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-workflow-hooks-2",
    Object.assign(
      {
        title: "Cuenta sesiones independientes",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "La entrega repetida no es evidencia independiente. Dos correcciones distintas en una sesión aún contribuyen con una sesión de apoyo. Conserva los extractos y los localizadores con la candidata para que sus ids de origen sigan siendo resolvibles después.",
          },
          {
            label: "Cuenta sesiones independientes",
            detail:
              "events a1,a2 from session A -> sessions=[A]\nevent b1 from session B -> sessions=[A,B]\nrule remains candidate until approval",
          },
          {
            label: "Observa el resultado",
            detail:
              "Deduplica los ids de evento usando su contenido validado completo. La reutilización en conflicto de un id debe fallar en lugar de reemplazar en silencio la procedencia.",
          },
        ],
        caption:
          "¿Por qué las reglas API_KEY y api_key deben permanecer como candidatas separadas?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-workflow-hooks-3",
    Object.assign(
      {
        title: "Aprueba y selecciona reglas con alcance",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "La aprobación se aplica a un digest exacto de candidata. Una segunda fuente puede cambiar ese digest y forzar otra revisión. Retirar una regla la elimina del contexto emitido mientras mantiene su evidencia disponible para inspección.",
          },
          {
            label: "Aprueba y selecciona reglas con alcance",
            detail:
              "candidate -> inspect approval_digest\napprove exact digest -> approved\nemit orchard -> original rule + evidence\nretire -> next emit omits rule",
          },
          {
            label: "Observa el resultado",
            detail:
              "Aplica el filtrado por estado y por alcance juntos. Nunca dejes que una candidata global o repetida con frecuencia evada la aprobación explícita.",
          },
        ],
        caption:
          "¿Qué debería hacer la CLI cuando el usuario suministra el digest de ayer después de que llegara nueva evidencia?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-workflow-hooks-4",
    Object.assign(
      {
        title: "Persiste reglas entre sesiones",
        steps: [
          {
            label: "Contrato de entrada",
            detail:
              "La CLI captura correcciones JSONL, guarda un almacén versionado, lo recarga en otro proceso y emite un payload de hook JSON neutro. Retiene la evidencia, admite el retiro y preserva API_KEY exactamente entre reinicios.",
          },
          {
            label: "Persiste reglas entre sesiones",
            detail:
              "capture -> store.json\napprove -> stored state approved\nemit -> additional_context plus evidence locators\nmalformed store -> error, not empty success",
          },
          {
            label: "Observa el resultado",
            detail:
              "Escribe un archivo temporal hermano único y renómbralo. Este almacén tiene un contrato de escritor único; añade bloqueo antes de usar escritores simultáneos.",
          },
        ],
        caption:
          "¿Cómo mapearía tu integración de agente additional_context a su formato de cable de hook documentado?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
