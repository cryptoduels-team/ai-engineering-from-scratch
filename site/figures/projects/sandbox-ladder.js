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
      check("untrusted", "Código no confiable", true),
      check("secrets", "Host con secretos", true),
      check("network", "Requiere red denegada", true),
      check("kernel", "Requiere kernel separado", false),
      number("budget", "Presupuesto de costo modelado", 3, 1, 5),
      check("observedReadOnly", "Sonda: escritura root denegada", true),
      check("observedNoRoute", "Sonda: ruta predeterminada ausente", false),
    ],
    calculate(v) {
      const p = [
        ["process", false, false, false, 1],
        ["filesystem", true, false, false, 2],
        ["container", true, true, false, 3],
        ["microvm", true, true, true, 5],
      ];
      const rows = p.map((x) => [
        ...x,
        (!(v.untrusted || v.secrets) || x[1]) &&
          (!v.network || x[2]) &&
          (!v.kernel || x[3]),
      ]);
      const chosen = rows.find((x) => x[5] && x[4] <= v.budget);
      return {
        summary:
          stage === 4
            ? "Sondas observadas: " +
              (v.observedReadOnly && v.observedNoRoute
                ? "pasan dos comprobaciones; la resistencia al escape no está probada"
                : "los controles solicitados no están ambos observados")
            : chosen
              ? "Modelo suficiente de costo mínimo: " + chosen[0]
              : "Ningún modelo suficiente dentro del presupuesto",
        metrics: [
          metric("Seleccionado", chosen?.[0] || "ninguno"),
          metric(
            "Aplicación del sistema operativo",
            stage === 4 ? "solo entradas de sonda" : "no establecida",
          ),
          metric("Requisito de kernel", v.kernel),
        ],
        bars: rows.map((x) => bar(x[0] + " costo", x[4], 5)),
        columns: [
          "Perfil",
          "Sistema de archivos",
          "Red denegada",
          "Kernel separado",
          "Costo",
          "Suficiente",
        ],
        rows,
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-sandbox-ladder-1",
    Object.assign(
      {
        title: "Analiza la solicitud de capacidades",
        steps: [
          {
            label: "Analiza las claves",
            detail:
              "Escribe el requisito de amenaza como booleanos antes de seleccionar un runtime. Aquí network=true significa que se requiere denegar la red, y host_kernel=true significa que se requiere un kernel separado. Ninguno de los dos nombres otorga acceso.",
          },
          {
            label: "Rechaza duplicados",
            detail:
              "untrusted=true,secrets=true,network=true,host_kernel=false\nrequired: filesystem boundary + denied network",
          },
          {
            label: "Booleanos exactos",
            detail:
              "Rechaza claves duplicadas y valores distintos de true/false exactos. No adivines qué significa network=yes.",
          },
        ],
        caption:
          "¿Qué requisito adicional haría insuficiente a un contenedor de kernel compartido?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-sandbox-ladder-2",
    Object.assign(
      {
        title: "Define perfiles de control modelados",
        steps: [
          {
            label: "Control de sistema de archivos",
            detail:
              "Los perfiles son capacidades modeladas con costos ilustrativos. Un límite de proceso no tiene aislamiento de sistema de archivos ni de red en este modelo; el perfil de contenedor modela ambos pero comparte el kernel de su host.",
          },
          {
            label: "Control de red",
            detail:
              "process: filesystem=false, network=false, kernel=false\ncontainer: filesystem=true, network=true, kernel=false",
          },
          {
            label: "Control de kernel",
            detail:
              "Evalúa los requisitos de forma independiente. Un costo bajo es irrelevante cuando falta una capacidad requerida.",
          },
        ],
        caption:
          "¿Por qué el modelo no es evidencia de que un contenedor en ejecución tenga estos ajustes?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-sandbox-ladder-3",
    Object.assign(
      {
        title: "Selecciona el perfil suficiente de menor costo",
        steps: [
          {
            label: "Filtra controles",
            detail:
              "El perfil suficiente más barato puede exceder el presupuesto permitido. Cuando se requiere separación de kernel, el presupuesto 4 no puede degradarse en silencio a un contenedor que cuesta 3.",
          },
          {
            label: "Aplica el presupuesto",
            detail:
              "kernel separation required; candidates costs 1,2,3,5\nbudget 4 -> no sufficient profile\nbudget 5 -> microvm-fixture",
          },
          {
            label: "Mínimo estable",
            detail:
              "Filtra primero por capacidades, luego por costo, y luego por orden estable de nombres. Devuelve un error de límite si el conjunto restante está vacío.",
          },
        ],
        caption:
          "¿Qué debería cambiar cuando dos perfiles suficientes tienen el mismo costo modelado?",
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-sandbox-ladder-4",
    Object.assign(
      {
        title: "Reporta supuestos residuales",
        steps: [
          {
            label: "Revisa los requisitos",
            detail:
              "El adaptador opcional de Docker produce una lista de argumentos inspeccionable y solo ejecuta una imagen ya presente localmente seleccionada por quien llama. Sus sondas inofensivas prueban una escritura root denegada y la ausencia de una ruta predeterminada. No se incluye ninguna implementación de microVM.",
          },
          {
            label: "Nombra el modelo",
            detail:
              "--docker-image alpine:local -> command preview\n--execute -> docker_probe with observed stdout\nshared host kernel remains a residual",
          },
          {
            label: "Lista los residuales",
            detail:
              "Mantén distinctos los resultados de policy_simulation y docker_probe. Una sonda exitosa es evidencia solo de esas comprobaciones, no prueba contra el escape de contenedor.",
          },
        ],
        caption:
          "Si root_write pasa a estar permitido, ¿qué ajuste del runtime inspeccionarías primero?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
