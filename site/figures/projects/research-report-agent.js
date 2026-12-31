(function () {
  "use strict";
  var LF = window.LF;
  if (!LF) {
    return;
  }

  var el = LF.el,
    svgEl = LF.svgEl;
  var INK = "var(--ink,#1a1a1a)",
    SOFT = "var(--ink-soft,#555)",
    MUTE = "var(--ink-mute,#777)";
  var BP = "var(--blueprint,#3553ff)",
    BG = "var(--bg,#fafaf5)",
    SURF = "var(--bg-surface,#eee)";
  var RULE = "var(--rule-soft,#ddd)",
    WARN = "var(--warn,#b8870f)",
    BAD = "#d4493f";

  function pilotLab(label) {
    var n = function (key, label, value, min, max, step) {
      return {
        key: key,
        label: label,
        type: "range",
        value: value,
        min: min,
        max: max,
        step: step || 1,
      };
    };
    var t = function (key, label, value) {
      return { key: key, label: label, type: "text", value: value };
    };
    var c = function (key, label, value) {
      return { key: key, label: label, type: "checkbox", value: value };
    };
    var m = function (label, value) {
      return { label: label, value: value };
    };
    var b = function (label, value, max) {
      return { label: label, value: value, max: max };
    };
    if (label === "RANKING BM25")
      return {
        controls: [
          n("N", "Documentos en el corpus", 12, 1, 30),
          n("df", "Documentos que contienen el término", 3, 1, 30),
          n("tf", "Ocurrencias del término", 2, 0, 12),
          n("length", "Longitud del documento", 80, 1, 300),
          n("average", "Longitud promedio del documento", 100, 1, 300),
          n("k1", "Saturación de frecuencia k1", 1.5, 0.1, 3, 0.1),
          n("b", "Corrección de longitud b", 0.75, 0, 1, 0.05),
        ],
        calculate: function (v) {
          if (v.df > v.N)
            throw Error("La frecuencia de documento no puede exceder el tamaño del corpus");
          var idf = Math.log(1 + (v.N - v.df + 0.5) / (v.df + 0.5));
          var contribution = function (tf) {
            return (
              (idf * tf * (v.k1 + 1)) /
              (tf + v.k1 * (1 - v.b + (v.b * v.length) / v.average))
            );
          };
          return {
            summary:
              "La contribución BM25 se calcula desde frecuencia, rareza y longitud.",
            metrics: [
              m("IDF", idf.toFixed(4)),
              m("Puntuación", contribution(v.tf).toFixed(4)),
            ],
            bars: [
              b("tf=" + v.tf, contribution(v.tf)),
              b("tf duplicado", contribution(v.tf * 2)),
              b("tf triplicado", contribution(v.tf * 3)),
            ],
          };
        },
      };
    if (label === "SNIPPETS CON OFFSETS EXACTOS")
      return {
        controls: [
          t("source", "Cuerpo de fuente", "Regla vieja. Regla nueva."),
          n("start", "Offset de carácter de inicio", 13, 0, 100),
          n("end", "Offset de carácter de fin", 25, 0, 100),
          t("quote", "Cita almacenada", "Regla nueva."),
        ],
        calculate: function (v) {
          var points = Array.from(v.source),
            slice = points.slice(v.start, v.end).join("");
          var valid =
            v.start <= v.end && v.end <= points.length && slice === v.quote;
          return {
            summary: valid
              ? "El span exacto de fuente coincide"
              : "El span de fuente cambió u offset inválido",
            metrics: [
              m("Caracteres de fuente", points.length),
              m("Longitud del span", Math.max(0, v.end - v.start)),
              m("Coincidencia exacta", valid),
            ],
            bars: [
              b("Caracteres del span", Math.max(0, v.end - v.start), points.length),
              b("Caracteres de fuente", points.length),
            ],
            columns: ["Campo", "Valor"],
            rows: [
              ["Rebanada", slice],
              ["Cita almacenada", v.quote],
            ],
          };
        },
      };
    if (label === "PLANEA LA INVESTIGACIÓN")
      return {
        controls: [
          t(
            "question",
            "Pregunta de investigación",
            "¿Cómo vencen los tokens de invitado de Orchard?",
          ),
          n("count", "Máximo de facets", 4, 1, 4),
          t(
            "reply",
            "Respuesta opcional del planner",
            '{"facets":[{"sub_question":"¿Cuándo vencen los tokens de invitado?","keywords":["tokens","vencen"]}]}',
          ),
          c("useModel", "Usar respuesta del planner suministrada", true),
        ],
        calculate: function (v) {
          var facets = [],
            source = "rules";
          if (v.useModel) {
            try {
              var data = JSON.parse(v.reply);
              if (!Array.isArray(data.facets) || !data.facets.length)
                throw Error("facets");
              facets = data.facets.slice(0, v.count).map(function (f) {
                if (
                  typeof f.sub_question !== "string" ||
                  !f.sub_question.trim() ||
                  !Array.isArray(f.keywords) ||
                  !f.keywords.every(function (x) {
                    return typeof x === "string";
                  })
                )
                  throw Error("shape");
                return [f.sub_question, f.keywords.join(", ")];
              });
              source = "model";
            } catch (e) {
              source = "rules-fallback";
            }
          }
          if (source !== "model")
            facets = [
              "Panorama",
              "Cómo funciona",
              "Riesgos y límites",
              "Cuándo usarlo",
            ]
              .slice(0, v.count)
              .map(function (f) {
                return [
                  f + ": " + v.question,
                  v.question
                    .toLowerCase()
                    .match(/[a-z0-9]+/g)
                    .join(", "),
                ];
              });
          return {
            summary: source + ": " + facets.length + " facets",
            metrics: [
              m("Fuente del planner", source),
              m("Conteo de facets", facets.length),
            ],
            bars: [b("Facets", facets.length, 4)],
            columns: ["Subpregunta", "Palabras clave de consulta"],
            rows: facets,
          };
        },
      };
    if (label === "ESCRIBE SOLO DESDE EVIDENCIA")
      return {
        controls: [
          t(
            "text",
            "Texto de reporte propuesto",
            "Los tokens vencen después de 15 minutos [S1].",
          ),
          t("ids", "Ids de snippet disponibles", "S1,S2"),
          n("maximum", "Presupuesto de oraciones", 3, 1, 8),
        ],
        calculate: function (v) {
          var ids = v.ids.split(",").map(function (x) {
            return x.trim();
          });
          var sentences = v.text.split(/(?<=\.)\s+/).filter(Boolean);
          var rows = sentences.map(function (s) {
            var cites = Array.from(
              s.matchAll(/\[([A-Za-z][A-Za-z0-9_-]*)\]/g),
            ).map(function (x) {
              return x[1];
            });
            return [
              s,
              cites.join(", "),
              !cites.length
                ? "sin cita"
                : cites.some(function (id) {
                      return !ids.includes(id);
                    })
                  ? "colgante"
                  : "estructura de cita válida",
            ];
          });
          var kept = rows
            .filter(function (x) {
              return x[2] === "estructura de cita válida";
            })
            .slice(0, v.maximum);
          return {
            summary:
              kept.length +
              " oraciones citadas estructuralmente permanecen; el soporte aún necesita verificación.",
            metrics: [
              m("Oraciones de entrada", rows.length),
              m("Retenidas dentro del presupuesto", kept.length),
            ],
            bars: [
              b("Entrada", rows.length),
              b("Elegibles estructuralmente", kept.length),
            ],
            columns: ["Oración", "Citas", "Cheque de cita"],
            rows: rows,
          };
        },
      };
    if (label === "VERIFICA CADA ASERCIÓN")
      return {
        controls: [
          t("source", "Oración de fuente", "Los tokens vencen después de 15 minutos."),
          t("claim", "Oración borrador", "Los tokens vencen después de 60 minutos."),
          n("used", "Unidades de trabajo usadas", 4, 0, 12),
          n("budget", "Presupuesto de trabajo", 5, 1, 12),
        ],
        calculate: function (v) {
          var token = function (s) {
              return s.toLowerCase().match(/[a-z0-9]+/g) || [];
            },
            a = token(v.source),
            q = token(v.claim);
          var numbers = (v.claim.match(/\d+/g) || []).every(function (x) {
            return (v.source.match(/\d+/g) || []).includes(x);
          });
          var neg = function (w) {
            return ["no", "not", "never", "cannot"]
              .filter(function (x) {
                return w.includes(x);
              })
              .join();
          };
          var overlap = q.length
            ? q.filter(function (x) {
                return a.includes(x);
              }).length / q.length
            : 0;
          var reason =
            v.used >= v.budget
              ? "presupuesto agotado"
              : !numbers
                ? "número cambiado"
                : neg(a) !== neg(q)
                  ? "negación cambiada"
                  : overlap < 0.8
                    ? "solapamiento léxico insuficiente"
                    : "coincidencia léxica";
          return {
            summary: reason + "; la verdad de la fuente está fuera de este cheque.",
            metrics: [
              m("Solapamiento", overlap.toFixed(3)),
              m("Números coinciden", numbers),
              m("Trabajo restante", Math.max(0, v.budget - v.used)),
            ],
            bars: [
              b("Solapamiento léxico", overlap, 1),
              b("Trabajo usado", v.used, v.budget),
            ],
          };
        },
      };
    if (label === "PUBLICA EL REPORTE")
      return {
        controls: [
          t("source", "Fuente del documento", "Los tokens vencen después de 15 minutos."),
          t("snippet", "Texto del snippet", "Los tokens vencen después de 15 minutos."),
          t("title", "Título del reporte", "Auditoría de <policy> de Orchard"),
          n("version", "Versión de schema del payload", 1, 0, 3),
        ],
        calculate: function (v) {
          var escaped = v.title
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;");
          var valid = v.version === 1 && v.source === v.snippet;
          return {
            summary: valid
              ? "La versión y la evidencia exacta son válidas para renderizar"
              : "Rechaza el payload antes de la publicación",
            metrics: [
              m("Schema soportado", v.version === 1),
              m("Fuente coincide", v.source === v.snippet),
            ],
            bars: [
              b("Caracteres de fuente", Array.from(v.source).length),
              b("Caracteres del snippet", Array.from(v.snippet).length),
            ],
            columns: ["Límite", "Valor serializado"],
            rows: [
              ["Texto HTML", escaped],
              ["Evidencia", v.snippet],
              ["Publicar", valid ? "elegible" : "bloqueado"],
            ],
          };
        },
      };
    if (label === "PUNTA LOS FIXTURES PÚBLICOS")
      return {
        controls: [
          n("claims", "Aserciones", 10, 0, 20),
          n("supported", "Aserciones soportadas", 8, 0, 20),
          n("expected", "Fuentes esperadas", 4, 0, 10),
          n("found", "Fuentes esperadas soportadas encontradas", 3, 0, 10),
          n("facts", "Hechos etiquetados", 6, 0, 12),
          n("covered", "Hechos soportados cubiertos", 4, 0, 12),
        ],
        calculate: function (v) {
          if (
            v.supported > v.claims ||
            v.found > v.expected ||
            v.covered > v.facts
          )
            throw Error("Un numerador no puede exceder su denominador");
          var precision = v.claims ? v.supported / v.claims : 0,
            recall = v.expected ? v.found / v.expected : null,
            coverage = v.facts ? v.covered / v.facts : null;
          var denominator =
            0.5 + (recall === null ? 0 : 0.25) + (coverage === null ? 0 : 0.25);
          var score = v.claims
            ? (100 *
                (0.5 * precision +
                  0.25 * (recall || 0) +
                  0.25 * (coverage || 0))) /
              denominator
            : 0;
          return {
            summary:
              "Puntuación de muestra calculada " +
              score.toFixed(2) +
              "; los fixtures públicos no miden generalización no vista.",
            metrics: [
              m("Precisión", precision.toFixed(3)),
              m("Recall", recall === null ? "no disponible" : recall.toFixed(3)),
              m(
                "Cobertura",
                coverage === null ? "no disponible" : coverage.toFixed(3),
              ),
            ],
            bars: [
              b("Precisión", precision, 1),
              b("Recall", recall || 0, 1),
              b("Cobertura", coverage || 0, 1),
            ],
          };
        },
      };
    return {
      controls: [
        n("documents", "Documentos del corpus", 12, 0, 40),
        n("facets", "Facets de investigación", 4, 1, 6),
        n("perFacet", "Snippets por facet", 3, 0, 6),
        n("sentenceLimit", "Oraciones por sección", 3, 1, 6),
        n("budget", "Presupuesto de trabajo", 5, 0, 8),
      ],
      calculate: function (v) {
        var snippets = v.documents
          ? Math.min(v.documents, v.perFacet) * v.facets
          : 0;
        var sentences = Math.min(snippets, v.sentenceLimit * v.facets);
        return {
          summary:
            v.budget < 5
              ? "El presupuesto detiene el pipeline de cinco pasos"
              : !sentences
                ? "No hay evidencia disponible para un reporte"
                : "El pipeline acotado puede reunir y verificar evidencia",
          metrics: [
            m("Snippets candidatos", snippets),
            m("Oraciones máximas", sentences),
            m("Pasos requeridos", 5),
          ],
          bars: [
            b("Candidatos reunidos", snippets),
            b("Tope de oraciones", sentences),
            b("Presupuesto de trabajo", v.budget, 5),
          ],
        };
      },
    };
  }

  function anim(attr, vals, dur, extra) {
    var a = {
      attributeName: attr,
      values: vals,
      dur: dur,
      repeatCount: "indefinite",
    };
    if (extra) for (var k in extra) a[k] = extra[k];
    return svgEl("animate", a);
  }
  function animT(type, vals, dur, extra) {
    var a = {
      attributeName: "transform",
      type: type,
      values: vals,
      dur: dur,
      repeatCount: "indefinite",
    };
    if (extra) for (var k in extra) a[k] = extra[k];
    return svgEl("animateTransform", a);
  }
  function card(host, label, hint, svg, caption) {
    host.setAttribute("data-static-time", "7.5");
    host.appendChild(
      el("div", { class: "lf" }, [
        el("div", { class: "lf-head" }, [
          el("span", { class: "lf-label" }, [label]),
          el("span", {}, [hint]),
        ]),
        el("div", { class: "lf-body" }, [
          el("div", { class: "lf-out" }, [svg]),
        ]),
        el("div", { class: "lf-cap" }, [caption]),
      ]),
    );
    window.AIFSProjectFigures.mountLab(
      host.querySelector(".lf-body"),
      pilotLab(label),
    );
  }
  function txt(x, y, s, fill, size, anchor, weight) {
    var a = {
      x: x,
      y: y,
      fill: fill || SOFT,
      "font-size": size || 11,
      "font-family": "var(--font-mono,monospace)",
      "text-anchor": anchor || "middle",
    };
    if (weight) a["font-weight"] = weight;
    return svgEl("text", a, [svgEl("tspan", {}, [document.createTextNode(s)])]);
  }
  function box(x, y, w, h, stroke, fill, dash) {
    var a = {
      x: x,
      y: y,
      width: w,
      height: h,
      rx: 4,
      fill: fill || BG,
      stroke: stroke || RULE,
      "stroke-width": "1.5",
    };
    if (dash) a["stroke-dasharray"] = dash;
    return svgEl("rect", a);
  }
  function group(children) {
    var g = svgEl("g", {});
    for (var i = 0; i < children.length; i++) g.appendChild(children[i]);
    return g;
  }
  function line(x1, y1, x2, y2, stroke, dash, width) {
    var a = {
      x1: x1,
      y1: y1,
      x2: x2,
      y2: y2,
      stroke: stroke || RULE,
      "stroke-width": width || "1.5",
    };
    if (dash) a["stroke-dasharray"] = dash;
    return svgEl("line", a);
  }
  function arrow(x1, y1, x2, y2, stroke) {
    var g = svgEl("g", {});
    g.appendChild(line(x1, y1, x2, y2, stroke || MUTE));
    var ang = Math.atan2(y2 - y1, x2 - x1);
    var s = 5;
    var p1x = x2 - s * Math.cos(ang - 0.45),
      p1y = y2 - s * Math.sin(ang - 0.45);
    var p2x = x2 - s * Math.cos(ang + 0.45),
      p2y = y2 - s * Math.sin(ang + 0.45);
    g.appendChild(
      svgEl("polygon", {
        points:
          x2 +
          "," +
          y2 +
          " " +
          p1x.toFixed(1) +
          "," +
          p1y.toFixed(1) +
          " " +
          p2x.toFixed(1) +
          "," +
          p2y.toFixed(1),
        fill: stroke || MUTE,
      }),
    );
    return g;
  }
  function reveal(node, t0, t1, dur) {
    var a = Math.max(0.001, Math.min(t0, 0.97)),
      b = Math.min(t1, 0.999);
    node.setAttribute("opacity", "0");
    node.appendChild(
      anim("opacity", "0;0;1;1;0", dur, {
        keyTimes:
          "0;" +
          a.toFixed(3) +
          ";" +
          Math.min(a + 0.02, b).toFixed(3) +
          ";" +
          b.toFixed(3) +
          ";1",
      }),
    );
    return node;
  }

  function pipeline(host) {
    var D = "9s";
    var svg = svgEl("svg", { viewBox: "0 0 520 300" });
    var lanes = [
      { y: 18, name: "RUST", why: "índice rápido y seguro", color: WARN },
      { y: 118, name: "PYTHON", why: "pegamento del modelo", color: BP },
      { y: 218, name: "TYPESCRIPT", why: "visor web", color: INK },
    ];
    lanes.forEach(function (l) {
      svg.appendChild(box(6, l.y, 508, 76, RULE, SURF));
      svg.appendChild(txt(16, l.y + 32, l.name, l.color, 12, "start", "700"));
      svg.appendChild(txt(16, l.y + 50, l.why, MUTE, 9, "start"));
    });
    function stage(x, y, w, label, color) {
      svg.appendChild(box(x, y, w, 34, color || RULE, BG));
      svg.appendChild(txt(x + w / 2, y + 21, label, INK, 10));
    }
    stage(126, 39, 88, "corpus", WARN);
    stage(250, 39, 88, "índice BM25", WARN);
    stage(374, 39, 118, "JSON en stdout", WARN);
    svg.appendChild(arrow(214, 56, 248, 56));
    svg.appendChild(arrow(338, 56, 372, 56));
    var py = [
      ["plan", 126],
      ["snippets", 200],
      ["writer", 274],
      ["critic", 348],
      ["score", 422],
    ];
    py.forEach(function (p, i) {
      stage(p[1], 139, 66, p[0], BP);
      if (i) svg.appendChild(arrow(py[i - 1][1] + 66, 156, p[1] - 2, 156));
    });
    stage(126, 239, 100, "report.json", INK);
    stage(262, 239, 100, "render.ts", INK);
    stage(398, 239, 100, "report.html", INK);
    svg.appendChild(arrow(226, 256, 260, 256));
    svg.appendChild(arrow(362, 256, 396, 256));
    svg.appendChild(line(166, 118, 166, 94, BP, "3 3"));
    svg.appendChild(line(433, 94, 433, 118, WARN, "3 3"));
    svg.appendChild(line(381, 194, 381, 218, INK, "3 3"));

    var req = group([
      box(-34, -9, 68, 18, BP, BG),
      txt(0, 4, '{"q":…}', BP, 9),
    ]);
    req.appendChild(
      animT("translate", "166,150;166,150;166,106;294,106;294,106", D, {
        keyTimes: "0;0.08;0.2;0.3;1",
      }),
    );
    svg.appendChild(reveal(req, 0.06, 0.3, D));
    var res = group([
      box(-38, -9, 76, 18, WARN, BG),
      txt(0, 4, '{"hits":…}', WARN, 9),
    ]);
    res.appendChild(
      animT("translate", "433,56;433,56;433,106;233,106;233,150;233,150", D, {
        keyTimes: "0;0.32;0.42;0.52;0.6;1",
      }),
    );
    svg.appendChild(reveal(res, 0.32, 0.6, D));
    var rep = group([
      box(-34, -9, 68, 18, INK, BG),
      txt(0, 4, "report", INK, 9),
    ]);
    rep.appendChild(
      animT("translate", "381,156;381,156;381,206;176,206;176,256;176,256", D, {
        keyTimes: "0;0.64;0.72;0.82;0.9;1",
      }),
    );
    svg.appendChild(reveal(rep, 0.64, 0.92, D));
    svg.appendChild(txt(260, 111, "una línea JSON por solicitud", MUTE, 9));
    card(
      host,
      "TRES LANGUAJES, UN PIPELINE",
      "cada parte en el lenguaje que le conviene",
      svg,
      "Rust posee el motor de búsqueda porque el indexado son loops ajustados sobre bytes. Python posee las partes que hablan con modelos, y TypeScript renderiza el reporte en el navegador. Los carriles solo se encuentran a través de JSON plano, así que cada lado puede probarse y reemplazarse por separado.",
    );
  }

  function bm25(host) {
    var D = "8s";
    var svg = svgEl("svg", { viewBox: "0 0 520 250" });
    svg.appendChild(txt(20, 24, "consulta", MUTE, 10, "start"));
    svg.appendChild(box(70, 10, 74, 22, BP, BG));
    svg.appendChild(txt(107, 25, "microvm", BP, 10));
    svg.appendChild(box(150, 10, 64, 22, BP, BG));
    svg.appendChild(txt(182, 25, "kernel", BP, 10));
    var docs = [
      { id: "doc-03", score: 0.55, final: 2 },
      { id: "doc-04", score: 0.95, final: 0 },
      { id: "doc-07", score: 0.25, final: 3 },
      { id: "doc-02", score: 0.72, final: 1 },
    ];
    docs.forEach(function (d, i) {
      var y0 = 52 + i * 40,
        yf = 52 + d.final * 40;
      var g = svgEl("g", {});
      g.appendChild(txt(20, 20, d.id, INK, 10, "start"));
      g.appendChild(box(78, 7, 190, 18, RULE, SURF));
      var bar = svgEl("rect", {
        x: 78,
        y: 7,
        width: 0,
        height: 18,
        rx: 3,
        fill: i === 1 ? BP : "var(--blueprint-tint-strong,rgba(53,83,255,.25))",
      });
      bar.appendChild(
        anim(
          "width",
          "0;0;" +
            (190 * d.score).toFixed(0) +
            ";" +
            (190 * d.score).toFixed(0) +
            ";0",
          D,
          { keyTimes: "0;0.05;0.35;0.95;1" },
        ),
      );
      g.appendChild(bar);
      var rank = txt(282, 20, "#" + (d.final + 1), MUTE, 10, "start");
      g.appendChild(reveal(rank, 0.62, 0.95, D));
      g.appendChild(
        animT(
          "translate",
          "0," + y0 + ";0," + y0 + ";0," + yf + ";0," + yf + ";0," + y0,
          D,
          { keyTimes: "0;0.4;0.55;0.95;1" },
        ),
      );
      svg.appendChild(g);
    });
    svg.appendChild(line(320, 12, 320, 238, RULE, "3 3"));
    svg.appendChild(txt(420, 30, "la frecuencia de término satura", SOFT, 10));
    var ox = 345,
      oy = 120,
      w = 150,
      h = 70;
    svg.appendChild(line(ox, oy, ox + w, oy, MUTE));
    svg.appendChild(line(ox, oy, ox, oy - h, MUTE));
    var d = "M" + ox + " " + oy;
    for (var i = 1; i <= 30; i++) {
      var tf = i / 3,
        s = (tf * 2.2) / (tf + 1.2);
      d +=
        " L" +
        (ox + (i / 30) * w).toFixed(1) +
        " " +
        (oy - (s / 2.2) * h).toFixed(1);
    }
    var curve = svgEl("path", {
      d: d,
      fill: "none",
      stroke: BP,
      "stroke-width": "2.2",
      "stroke-dasharray": "260",
      "stroke-dashoffset": "260",
    });
    curve.appendChild(
      anim("stroke-dashoffset", "260;0;0", D, { keyTimes: "0;0.4;1" }),
    );
    svg.appendChild(curve);
    svg.appendChild(txt(ox + w, oy + 14, "tf", MUTE, 9, "end"));
    svg.appendChild(txt(ox - 4, oy - h + 4, "score", MUTE, 9, "end"));
    svg.appendChild(txt(420, 160, "las palabras raras pesan más (idf)", SOFT, 10));
    svg.appendChild(txt(350, 186, "kernel", INK, 10, "start"));
    svg.appendChild(box(410, 176, 90, 14, RULE, SURF));
    svg.appendChild(
      svgEl("rect", {
        x: 410,
        y: 176,
        width: 30,
        height: 14,
        rx: 3,
        fill: MUTE,
      }),
    );
    svg.appendChild(txt(350, 214, "microvm", INK, 10, "start"));
    svg.appendChild(box(410, 204, 90, 14, RULE, SURF));
    svg.appendChild(
      svgEl("rect", { x: 410, y: 204, width: 78, height: 14, rx: 3, fill: BP }),
    );
    card(
      host,
      "RANKING BM25",
      "puntúa, luego ordena",
      svg,
      "Cada documento recibe una puntuación de cada palabra de consulta que contiene. Repetir una palabra ayuda cada vez menos, y una palabra que aparece en pocos documentos cuenta más que una común. Las barras se asientan en el ranking final que regresa el motor de búsqueda.",
    );
  }

  function snippetOffsets(host) {
    var D = "8s";
    var svg = svgEl("svg", { viewBox: "0 0 520 220" });
    var sents = [
      { t: "Los contenedores comparten el kernel del host.", s: 0, e: 46 },
      { t: "Un microVM arranca su propio kernel invitado.", s: 47, e: 92 },
      { t: "El egreso queda denegado por defecto.", s: 93, e: 130 },
    ];
    svg.appendChild(txt(20, 22, "doc-04.md", MUTE, 10, "start"));
    sents.forEach(function (s, i) {
      var y = 36 + i * 32;
      svg.appendChild(box(20, y, 360, 24, RULE, SURF));
      svg.appendChild(txt(30, y + 16, s.t, INK, 11, "start"));
      svg.appendChild(
        txt(392, y + 16, "[" + s.s + ", " + s.e + ")", MUTE, 10, "start"),
      );
    });
    var win = svgEl("rect", {
      x: 17,
      y: 33,
      width: 366,
      height: 30,
      rx: 5,
      fill: "none",
      stroke: BP,
      "stroke-width": "2.5",
    });
    win.appendChild(
      animT("translate", "0,0;0,0;0,32;0,32;0,64;0,64;0,32;0,32", D, {
        keyTimes: "0;0.1;0.2;0.3;0.4;0.5;0.6;1",
      }),
    );
    svg.appendChild(win);
    var out = group([
      box(20, 146, 480, 58, BP, BG),
      txt(34, 166, "S3  doc-04  start=47  end=92", BP, 11, "start", "700"),
      txt(34, 190, "text == source[47:92]", INK, 11, "start"),
      txt(486, 190, "coincidencia", BP, 11, "end", "700"),
    ]);
    svg.appendChild(reveal(out, 0.62, 0.98, D));
    card(
      host,
      "SNIPPETS CON OFFSETS EXACTOS",
      "verificación del span de fuente",
      svg,
      "El extractor divide cada documento en oraciones y conserva dónde empieza y termina cada oración en la fuente. Un snippet solo es válido si rebanar la fuente en esos offsets devuelve el texto exacto. Eso hace que cada cita posterior sea verificable por código.",
    );
  }

  function planFacets(host) {
    var D = "9s";
    var svg = svgEl("svg", { viewBox: "0 0 520 250" });
    svg.appendChild(box(110, 10, 300, 30, INK, SURF));
    svg.appendChild(txt(260, 30, "¿Cómo debo aislar un agente de AI?", INK, 11));
    svg.appendChild(box(20, 70, 70, 44, MUTE, SURF));
    svg.appendChild(
      svgEl("circle", {
        cx: 42,
        cy: 90,
        r: 9,
        fill: "none",
        stroke: MUTE,
        "stroke-width": "1.5",
      }),
    );
    svg.appendChild(
      svgEl("circle", {
        cx: 68,
        cy: 90,
        r: 9,
        fill: "none",
        stroke: MUTE,
        "stroke-width": "1.5",
      }),
    );
    svg.appendChild(txt(55, 128, "grabadas", MUTE, 9));
    svg.appendChild(txt(55, 140, "respuestas", MUTE, 9));
    svg.appendChild(box(200, 66, 120, 50, BP, BG));
    svg.appendChild(txt(260, 88, "planner", BP, 12, "middle", "700"));
    svg.appendChild(txt(260, 104, "interfaz de modelo", MUTE, 9));
    svg.appendChild(arrow(260, 40, 260, 64));
    svg.appendChild(arrow(92, 92, 198, 92));
    var badReply = group([
      box(336, 64, 170, 26, BAD, BG),
      txt(421, 81, '"¡Claro! Aquí van…"', BAD, 10),
    ]);
    var strike = line(342, 77, 500, 77, BAD, null, "2");
    badReply.appendChild(strike);
    badReply.appendChild(txt(421, 102, "no es JSON: rechazado", BAD, 9));
    svg.appendChild(reveal(badReply, 0.1, 0.38, D));
    var fallback = group([
      box(336, 70, 170, 34, BP, BG),
      txt(421, 91, "fallback basado en reglas", BP, 10),
    ]);
    svg.appendChild(reveal(fallback, 0.4, 0.99, D));
    var facets = ["qué", "cómo", "riesgos", "tradeoffs"];
    facets.forEach(function (f, i) {
      var x = 40 + i * 118;
      var g = group([
        arrow(260, 118, x + 50, 176, MUTE),
        box(x, 178, 100, 34, BP, BG),
        txt(x + 50, 199, f, BP, 11),
      ]);
      svg.appendChild(reveal(g, 0.5 + i * 0.08, 0.99, D));
    });
    svg.appendChild(
      txt(260, 236, "cada facet se vuelve una sección del reporte", MUTE, 9),
    );
    card(
      host,
      "PLANEA LA INVESTIGACIÓN",
      "de pregunta a facets",
      svg,
      "El planner convierte una pregunta en los pocos ángulos que un buen reporte debe cubrir. Habla con modelos a través de una interfaz, así que las pruebas reproducen respuestas grabadas en vez de llamar un modelo en vivo. Cuando una respuesta no es JSON válido, el plan recurre a reglas en vez de fallar.",
    );
  }

  function citedWriter(host) {
    var D = "9s";
    var svg = svgEl("svg", { viewBox: "0 0 520 250" });
    svg.appendChild(txt(20, 20, "evidencia", MUTE, 10, "start"));
    var sn = [
      ["S1", "Los contenedores comparten el kernel del host."],
      ["S2", "Un shim intercepta las llamadas del sistema."],
      ["S4", "Cada microVM tiene su propio kernel."],
    ];
    sn.forEach(function (s, i) {
      var y = 30 + i * 34;
      svg.appendChild(box(20, y, 150, 26, BP, BG));
      svg.appendChild(txt(28, y + 17, s[0], BP, 10, "start", "700"));
      svg.appendChild(
        txt(
          50,
          y + 17,
          s[1].length > 20 ? s[1].slice(0, 19) + "…" : s[1],
          SOFT,
          9,
          "start",
        ),
      );
    });
    svg.appendChild(txt(200, 20, "oraciones del reporte", MUTE, 10, "start"));
    var rows = [
      { t: "Los contenedores comparten el kernel del host [S1].", ok: true },
      { t: "Cada microVM tiene su propio kernel [S4].", ok: true },
      { t: "Los sandbox siempre son seguros.", ok: false, why: "sin cita" },
      { t: "Un runtime usa VMs [S99].", ok: false, why: "S99 colgante" },
    ];
    rows.forEach(function (r, i) {
      var y = 30 + i * 34;
      var g = group([
        box(200, y, 300, 26, r.ok ? RULE : BAD, SURF),
        txt(210, y + 17, r.t, r.ok ? INK : BAD, 10, "start"),
      ]);
      if (r.ok) g.appendChild(txt(492, y + 17, "ok", BP, 10, "end", "700"));
      svg.appendChild(reveal(g, 0.08 + i * 0.14, 0.99, D));
      if (!r.ok) {
        var bad = group([
          line(206, y + 13, 494, y + 13, BAD, null, "2"),
          txt(492, y + 40, r.why, BAD, 9, "end"),
        ]);
        svg.appendChild(reveal(bad, 0.2 + i * 0.14, 0.99, D));
      }
    });
    var dot = svgEl("circle", { r: 5, fill: BP });
    dot.appendChild(
      animT("translate", "170,43;200,43;170,111;200,77;170,43", D, {
        keyTimes: "0;0.12;0.2;0.3;1",
      }),
    );
    svg.appendChild(reveal(dot, 0.02, 0.32, D));
    svg.appendChild(txt(260, 180, "reglas del validador", MUTE, 10));
    svg.appendChild(
      txt(260, 200, "cada oración termina con un marcador", SOFT, 10),
    );
    svg.appendChild(
      txt(260, 218, "cada marcador nombra un snippet real", SOFT, 10),
    );
    card(
      host,
      "ESCRIBE SOLO DESDE EVIDENCIA",
      "sin marcador, sin oración",
      svg,
      "El writer solo puede ordenar snippets que encontró la búsqueda, y cada oración lleva el id de su snippet. Un validador separado rechaza oraciones sin marcador y marcadores que no apuntan a nada. El grounding se exige por código, no pidiendo amablemente.",
    );
  }

  function critic(host) {
    var D = "9s";
    var svg = svgEl("svg", { viewBox: "0 0 520 250" });
    svg.appendChild(txt(20, 20, "oración", MUTE, 10, "start"));
    svg.appendChild(
      txt(330, 20, "solapamiento con el snippet citado", MUTE, 10, "start"),
    );
    var rows = [
      { t: "Los contenedores comparten el kernel del host [S1].", v: 0.92, ok: true },
      {
        t: "Un microVM no tiene kernel invitado [S4].",
        v: 0.38,
        ok: false,
        why: "negación invertida",
      },
      {
        t: "El arranque toma 900 ms [S6].",
        v: 0.44,
        ok: false,
        why: "número cambiado",
      },
    ];
    rows.forEach(function (r, i) {
      var y = 30 + i * 44;
      svg.appendChild(box(20, y, 296, 28, r.ok ? RULE : RULE, SURF));
      svg.appendChild(txt(28, y + 18, r.t, INK, 9.5, "start"));
      svg.appendChild(box(330, y + 6, 120, 16, RULE, BG));
      var bar = svgEl("rect", {
        x: 330,
        y: y + 6,
        width: 0,
        height: 16,
        rx: 3,
        fill: r.ok ? BP : BAD,
      });
      bar.appendChild(
        anim(
          "width",
          "0;0;" + (120 * r.v).toFixed(0) + ";" + (120 * r.v).toFixed(0) + ";0",
          D,
          {
            keyTimes:
              "0;" +
              (0.05 + i * 0.12).toFixed(2) +
              ";" +
              (0.15 + i * 0.12).toFixed(2) +
              ";0.96;1",
          },
        ),
      );
      svg.appendChild(bar);
      var verdict = r.ok
        ? txt(460, y + 19, "retenida", BP, 10, "start", "700")
        : txt(460, y + 19, "marcada", BAD, 10, "start", "700");
      svg.appendChild(reveal(verdict, 0.16 + i * 0.12, 0.99, D));
      if (!r.ok)
        svg.appendChild(
          reveal(
            txt(316, y + 40, r.why, BAD, 9, "end"),
            0.18 + i * 0.12,
            0.99,
            D,
          ),
        );
    });
    svg.appendChild(txt(20, 184, "presupuesto de corrida", MUTE, 10, "start"));
    svg.appendChild(box(100, 173, 260, 16, RULE, BG));
    var budget = svgEl("rect", {
      x: 100,
      y: 173,
      width: 260,
      height: 16,
      rx: 3,
      fill: WARN,
    });
    budget.appendChild(
      anim("width", "260;260;110;110;260", D, {
        keyTimes: "0;0.05;0.6;0.97;1",
      }),
    );
    svg.appendChild(budget);
    svg.appendChild(txt(370, 185, "pasos restantes", MUTE, 9, "start"));
    var badge = group([
      box(100, 206, 260, 30, BP, BG),
      txt(230, 226, "completado · 2 oraciones descartadas", BP, 11, "middle", "700"),
    ]);
    svg.appendChild(reveal(badge, 0.62, 0.99, D));
    card(
      host,
      "VERIFICA CADA ASERCIÓN",
      "el critic lee la fuente",
      svg,
      "El critic compara cada oración con el snippet que cita y marca las oraciones que la fuente no soporta, como una negación invertida o un número cambiado. Corre dentro de un presupuesto y siempre termina en un estado nombrado, así que una corrida nunca se detiene solo en silencio.",
    );
  }

  function publish(host) {
    var D = "9s";
    var svg = svgEl("svg", { viewBox: "0 0 520 260" });
    svg.appendChild(box(16, 30, 92, 40, INK, SURF));
    svg.appendChild(txt(62, 55, "report.json", INK, 10));
    svg.appendChild(arrow(108, 50, 136, 50));
    svg.appendChild(box(138, 30, 86, 40, INK, SURF));
    svg.appendChild(txt(181, 55, "render.ts", INK, 10));
    svg.appendChild(arrow(224, 50, 252, 50));
    svg.appendChild(box(254, 14, 250, 168, INK, BG));
    svg.appendChild(
      svgEl("rect", { x: 254, y: 14, width: 250, height: 16, fill: SURF }),
    );
    svg.appendChild(txt(266, 26, "report.html", MUTE, 9, "start"));
    svg.appendChild(txt(266, 50, "Aislar agentes", INK, 12, "start", "700"));
    svg.appendChild(
      txt(266, 72, "Los contenedores comparten el", SOFT, 10, "start"),
    );
    svg.appendChild(txt(266, 86, "kernel del host.", SOFT, 10, "start"));
    svg.appendChild(txt(366, 86, "[1]", BP, 10, "start", "700"));
    svg.appendChild(
      txt(266, 104, "Cada microVM tiene su", SOFT, 10, "start"),
    );
    svg.appendChild(txt(266, 118, "propio kernel.", SOFT, 10, "start"));
    var m2 = txt(354, 118, "[2]", BP, 10, "start", "700");
    svg.appendChild(m2);
    var ring = svgEl("rect", {
      x: 350,
      y: 107,
      width: 22,
      height: 15,
      rx: 3,
      fill: "none",
      stroke: BP,
      "stroke-width": "1.5",
    });
    svg.appendChild(reveal(ring, 0.3, 0.8, D));
    var cursor = svgEl("polygon", {
      points: "0,0 0,13 4,10 7,16 9,15 6,9 11,9",
      fill: INK,
    });
    cursor.appendChild(
      animT("translate", "470,160;470,160;364,122;364,122;470,160", D, {
        keyTimes: "0;0.1;0.28;0.82;1",
      }),
    );
    var pop = group([
      box(270, 132, 222, 42, BP, SURF),
      txt(280, 149, '"Cada microVM corre su', INK, 9.5, "start"),
      txt(280, 164, 'propio kernel."  doc-04', INK, 9.5, "start"),
    ]);
    svg.appendChild(reveal(pop, 0.3, 0.8, D));
    svg.appendChild(cursor);
    svg.appendChild(txt(16, 210, "trace.json", MUTE, 10, "start"));
    var segs = [
      ["search", 60, WARN],
      ["plan", 50, BP],
      ["write", 90, BP],
      ["verify", 80, BP],
      ["publish", 60, INK],
    ];
    var x = 90;
    segs.forEach(function (s, i) {
      var r = svgEl("rect", {
        x: x,
        y: 200,
        width: s[1],
        height: 16,
        fill: s[2],
        opacity: "0.85",
      });
      svg.appendChild(reveal(r, 0.05 + i * 0.1, 0.99, D));
      svg.appendChild(txt(x + s[1] / 2, 234, s[0], MUTE, 9));
      x += s[1] + 2;
    });
    card(
      host,
      "PUBLICA EL REPORTE",
      "las notas al pie citan la fuente",
      svg,
      "TypeScript convierte report.json en una página donde cada marcador de nota al pie abre la oración exacta de fuente que cita. Junto al reporte, trace.json registra cada paso, cuánto tardó y cómo terminó la corrida, así que un lector puede auditar tanto las aserciones como el proceso.",
    );
  }

  function scorecard(host) {
    var D = "9s";
    var svg = svgEl("svg", { viewBox: "0 0 520 240" });
    svg.appendChild(txt(20, 20, "fixtures públicos", MUTE, 10, "start"));
    for (var i = 0; i < 6; i++) {
      var y = 30 + i * 26;
      svg.appendChild(box(20, y, 120, 20, RULE, SURF));
      svg.appendChild(txt(30, y + 14, "Q" + (i + 1), INK, 10, "start"));
      svg.appendChild(
        reveal(
          txt(128, y + 14, "run", BP, 9, "end", "700"),
          0.05 + i * 0.06,
          0.99,
          D,
        ),
      );
    }
    var gauges = [
      ["precisión de cita", 1.0, "1,00"],
      ["recall de fuente", 0.92, "0,92"],
      ["cobertura de hechos", 0.67, "0,67"],
    ];
    gauges.forEach(function (g, i) {
      var y = 34 + i * 40;
      svg.appendChild(txt(170, y, g[0], SOFT, 10, "start"));
      svg.appendChild(box(170, y + 6, 240, 14, RULE, BG));
      var bar = svgEl("rect", {
        x: 170,
        y: y + 6,
        width: 0,
        height: 14,
        rx: 3,
        fill: BP,
      });
      bar.appendChild(
        anim(
          "width",
          "0;0;" +
            (240 * g[1]).toFixed(0) +
            ";" +
            (240 * g[1]).toFixed(0) +
            ";0",
          D,
          { keyTimes: "0;0.4;" + (0.5 + i * 0.05).toFixed(2) + ";0.96;1" },
        ),
      );
      svg.appendChild(bar);
      svg.appendChild(
        reveal(
          txt(420, y + 18, g[2], INK, 10, "start", "700"),
          0.5 + i * 0.05,
          0.99,
          D,
        ),
      );
    });
    svg.appendChild(txt(470, 110, "87,5", BP, 26, "middle", "700"));
    svg.appendChild(txt(470, 130, "puntuación / 100", MUTE, 9));
    var sy = 200;
    svg.appendChild(line(20, sy, 500, sy, MUTE));
    [0, 25, 50, 75, 100].forEach(function (t) {
      var x = 20 + t * 4.8;
      svg.appendChild(line(x, sy - 4, x, sy + 4, MUTE));
      svg.appendChild(txt(x, sy + 18, String(t), MUTE, 9));
    });
    var mx = 20 + 87.5 * 4.8;
    var marker = group([
      svgEl("polygon", {
        points:
          mx -
          6 +
          "," +
          (sy - 14) +
          " " +
          (mx + 6) +
          "," +
          (sy - 14) +
          " " +
          mx +
          "," +
          (sy - 3),
        fill: WARN,
      }),
      txt(mx, sy - 20, "supera esto", WARN, 10, "middle", "700"),
    ]);
    svg.appendChild(reveal(marker, 0.78, 0.99, D));
    card(
      host,
      "PUNTA LOS FIXTURES PÚBLICOS",
      "línea base de referencia",
      svg,
      "La tarjeta de puntuación corre todo el pipeline en seis preguntas públicas de evaluación commiteadas. Chequea soporte de cita léxica, fuentes esperadas y hechos clave. La línea base de referencia puntúa 87,5 en estos fixtures; la demo también usa la pregunta h4. Compara las tres métricas, y usa preguntas privadas separadas para medir generalización.",
    );
  }

  LF.register({
    "pj-rra-pipeline": pipeline,
    "pj-rra-bm25": bm25,
    "pj-rra-snippet-offsets": snippetOffsets,
    "pj-rra-plan-facets": planFacets,
    "pj-rra-cited-writer": citedWriter,
    "pj-rra-critic": critic,
    "pj-rra-publish": publish,
    "pj-rra-scorecard": scorecard,
  });
})();
