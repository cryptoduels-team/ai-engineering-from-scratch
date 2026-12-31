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
      text("query", "Consulta", "release replicas"),
      text(
        "notes",
        "Notas separadas por |",
        "deploy replicas | restore backups | café guest wifi",
      ),
      text("alias", "Una alias from=to", "release=deploy"),
      number("k", "Resultados k", 2, 1, 3),
      number("expected", "Número de nota esperado", 1, 1, 3),
    ],
    calculate(v) {
      const [from, to] = v.alias.split("=");
      const tokens = (s) => words(s).map((w) => (w === from ? to : w));
      const docs = v.notes.split("|").map(tokens);
      const df = Object.create(null);
      docs.forEach((d) => unique(d).forEach((t) => (df[t] = (df[t] || 0) + 1)));
      const idf = Object.create(null);
      for (const [term, count] of Object.entries(df)) {
        idf[term] = Math.log((1 + docs.length) / (1 + count)) + 1;
      }
      const vector = (terms) => {
        const counts = Object.create(null);
        terms.forEach((t) => {
          if (idf[t]) counts[t] = (counts[t] || 0) + idf[t];
        });
        const norm = Math.sqrt(
          Object.values(counts).reduce((s, n) => s + n * n, 0),
        );
        const weights = Object.create(null);
        for (const [term, count] of Object.entries(counts)) {
          weights[term] = count / norm;
        }
        return weights;
      };
      const q = vector(tokens(v.query));
      const ranked = docs
        .map((doc, i) => {
          const d = vector(doc),
            score = Object.entries(q).reduce(
              (sum, [t, w]) => sum + w * (d[t] || 0),
              0,
            );
          return { id: i + 1, score, matched: unique(doc).filter((t) => q[t]) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || a.id - b.id)
        .slice(0, v.k);
      return {
        summary:
          stage === 1
            ? "Tokens canónicos de consulta: " + tokens(v.query).join(", ")
            : stage === 4
              ? "Nota esperada " +
                v.expected +
                (ranked.some((x) => x.id === v.expected)
                  ? " se recuperó"
                  : " se perdió")
              : "Puntuaciones de coseno esparso calculadas desde tus notas.",
        metrics: [
          metric("Notas", docs.length),
          metric("Términos de consulta", Object.keys(q).length),
          metric(
            "Hit en k",
            ranked.some((x) => x.id === v.expected),
          ),
        ],
        bars: ranked.map((x) => bar("Nota " + x.id, x.score, 1)),
        columns:
          stage === 2
            ? ["Término", "Frecuencia de documento", "IDF"]
            : ["Nota", "Puntuación", "Términos coincidentes"],
        rows:
          stage === 2
            ? Object.entries(df).map(([t, n]) => [t, n, idf[t].toFixed(4)])
            : ranked.map((x) => [
                x.id,
                x.score.toFixed(4),
                x.matched.join(", "),
              ]),
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-semantic-notes-search-1",
    Object.assign(
      {
        title: "Normaliza notas sin perder identidad",
        steps: [
          {
            label: "Texto",
            detail:
              "Los operadores de Orchard teclean café con diferentes codificaciones Unicode. Aplica case folding y normalización NFC tanto al texto como a las llaves de alias para que deletreos equivalentes compartan tokens. Una alias es una sustitución léxica explícita.",
          },
          {
            label: "Case fold",
            detail:
              '"CAFE\\u0301" -> ["café"]\nalias release -> deploy\n"release café" -> ["deploy","café"]',
          },
          {
            label: "Alias",
            detail:
              "Normaliza antes del regex de palabra Unicode; de otro modo una marca combinante puede desaparecer. No expandas alias recursivamente en ciclos.",
          },
        ],
        caption:
          "¿Cuándo mapear release a deploy dañaría la recuperación en vez de ayudarla?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-semantic-notes-search-2",
    Object.assign(
      {
        title: "Pondera términos por rareza de documento",
        steps: [
          {
            label: "Contar",
            detail:
              "Términos operativos raros separan mejor las notas que nombres de proyecto comunes. Cuenta la frecuencia de documento una vez por nota, multiplica la frecuencia por la rareza suavizada, luego normaliza cada vector esparso.",
          },
          {
            label: "Ponderar",
            detail:
              "N=3; df(orchard)=3 -> idf=1\ndf(restore)=1 -> idf=log(4/2)+1=1.6931",
          },
          {
            label: "Normalizar",
            detail:
              "Construye un conjunto de palabras por documento para la frecuencia de documento. Repetir orchard diez veces en una nota no hace que ocurra en diez documentos.",
          },
        ],
        caption:
          "¿Por qué normalizar la longitud del vector antes de comparar una nota corta con un runbook largo?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-semantic-notes-search-3",
    Object.assign(
      {
        title: "Ordena consultas con una regla de empate estable",
        steps: [
          {
            label: "Consulta",
            detail:
              "El CLI regresa rutas, previews y tokens coincidentes para tu propia carpeta markdown. Los vectores de consulta y nota usan el mismo mapa de alias y tabla IDF; los términos desconocidos no contribuyen peso.",
          },
          {
            label: "Producto punto",
            detail:
              "query=release replicas\nalias release=deploy\nmatching note: release.md; matched terms: deploy (replica is singular in the file fixture)",
          },
          {
            label: "Top k",
            detail:
              "Calcula el vector de consulta usando el IDF del índice, luego productos punto contra los vectores de nota. Desempata puntuaciones iguales por id de documento.",
          },
        ],
        caption:
          "¿Qué significa un resultado vacío si la nota usa un sinónimo ausente del mapa de alias?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-semantic-notes-search-4",
    Object.assign(
      {
        title: "Mide la recuperación antes de agregar embeddings",
        steps: [
          {
            label: "Etiquetas",
            detail:
              "Mide si la nota intención aparece cerca del top antes de agregar un backend de recuperación diferente. Las notas suministradas abarcan despliegue, restore y Wi-Fi de invitados, así que una alias puede ayudar un tema mientras daña otro.",
          },
          {
            label: "Recuperar",
            detail:
              "labels: restore -> backup.md; café -> café.md\nhits=2,total=2,k=1 -> recall=1\nadd a misleading alias -> inspect changed hit ids",
          },
          {
            label: "Puntuar",
            detail:
              "Mantén las consultas etiquetadas fuera de los ejemplos de tuning. Llama la función de búsqueda real dentro de la evaluación en vez de reconstruir un scorer separado.",
          },
        ],
        caption:
          "¿Cuántas etiquetas nuevas reunirías antes de reclamar una mejor recuperación para principiantes?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
