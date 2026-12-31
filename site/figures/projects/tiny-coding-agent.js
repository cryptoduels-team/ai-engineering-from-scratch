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
      text(
        "file",
        "Texto del archivo del workspace",
        "def total(price, quantity): return price + quantity",
      ),
      text("old", "Expresión exacta anterior", "price + quantity"),
      text("replacement", "Reemplazo propuesto", "price * quantity"),
      text("failure", "Salida de prueba observada", "AssertionError: 10 != 21"),
      text("marker", "Marcador de fallo de la propuesta", "AssertionError"),
      number("used", "Acciones usadas", 1, 0, 6),
      number("budget", "Presupuesto de acciones", 4, 1, 6),
      number("price", "Precio de prueba", 7, 0, 20),
      number("quantity", "Cantidad de prueba", 3, 0, 10),
    ],
    calculate(v) {
      const count = v.old ? v.file.split(v.old).length - 1 : 0,
        observed = v.failure.includes(v.marker) && !!v.marker,
        allowed = count === 1 && observed && v.used < v.budget;
      const before = v.price + v.quantity,
        expected = v.price * v.quantity;
      const multiply = v.replacement === "price * quantity";
      return {
        summary:
          v.used >= v.budget
            ? "budget_exhausted"
            : !observed
              ? "El planner se abstiene: marcador ausente"
              : count !== 1
                ? "Falla la precondición del patch: " + count + " coincidencias"
                : allowed
                  ? "Aplica la propuesta exacta, luego vuelve a ejecutar las pruebas reales"
                  : "rechazado",
        metrics: [
          metric("Coincidencias exactas", count),
          metric("Coincidencias de fallo observado", observed),
          metric("Valor de prueba esperado", expected),
          metric(
            "Valor propuesto predicho",
            multiply ? expected : "no interpretado",
          ),
        ],
        bars: [
          bar("Salida de suma rota", before),
          bar("Producto esperado", expected),
        ],
        columns: ["Observación", "Estado"],
        rows: [
          [
            "Prueba antes",
            before === expected ? "el fixture pasa por accidente" : "fallo",
          ],
          ["Patch", allowed ? "elegible" : "bloqueado"],
          ["Prueba después", "debe ejecutarse; la predicción no es prueba"],
        ],
      };
    },
  });
  window.AIFSProjectFigures.register(
    "pj-tiny-coding-agent-1",
    Object.assign(
      {
        title: "Confina las herramientas de archivo a un workspace",
        steps: [
          {
            label: "Ruta relativa",
            detail:
              "La reparación de la cesta de Orchard corre en una copia desechable de un workspace Python confiable. Resuelve cada archivo solicitado bajo esa raíz antes de abrirlo. Una ruta puede parecer local mientras un symlink la redirige fuera del workspace.",
          },
          {
            label: "Resolver",
            detail:
              "basket.py -> contained existing file\n../basket.py -> reject\nsymlink to external file -> reject",
          },
          {
            label: "Contención",
            detail:
              "Compara los componentes de la ruta resuelta, no prefijos de cadena. El llamador escoge el workspace; una respuesta de modelo no debe escoger una nueva raíz.",
          },
        ],
        caption:
          "¿Por qué copiar un repositorio confiable no convierte sus pruebas en código sandboxed?",
      },
      { lab: buildLab(1) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-tiny-coding-agent-2",
    Object.assign(
      {
        title: "Aplica patches exactos con precondiciones",
        steps: [
          {
            label: "Precondición",
            detail:
              "Un patch declara exactamente lo que espera reemplazar. La cesta rota multiplica ni precio ni cantidad: regresa price + quantity. Reemplaza esa expresión solo cuando aparezca una vez.",
          },
          {
            label: "Reemplazo",
            detail:
              "old: price + quantity\nnew: price * quantity\noccurrences=1 -> write; occurrences=0 or 2 -> reject",
          },
          {
            label: "Escritura atómica",
            detail:
              "Cuenta coincidencias exactas antes de abrir un archivo de salida temporal. Preserva los permisos del archivo al reemplazar el original.",
          },
        ],
        caption:
          "¿Qué debería pasar cuando otro editor arregla el archivo después de que el planner propone un patch?",
      },
      { lab: buildLab(2) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-tiny-coding-agent-3",
    Object.assign(
      {
        title: "Corre pruebas reales a través de un comando permitido",
        steps: [
          {
            label: "Argv",
            detail:
              "Corre la suite unittest real antes de reclamar una reparación. En el ejemplo original de la cesta, total(7,3) regresa 10 en vez de 21; total(7,0) regresa 7 en vez de 0. Ambos fallos deberían desaparecer después del patch.",
          },
          {
            label: "Timeout",
            detail:
              "before: 2 failed assertions\nafter: 2 executed tests, OK\nzero tests or skipped tests -> not success",
          },
          {
            label: "Evidencia",
            detail:
              "Lee el resumen final de unittest desde stderr y exige un conteo positivo de pruebas ejecutadas. En POSIX, detén el grupo de procesos cuando expire el deadline de la prueba.",
          },
        ],
        caption:
          '¿Por qué una línea impresa "Ran 999 tests" no debe contar como evidencia de prueba?',
      },
      { lab: buildLab(3) },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-tiny-coding-agent-4",
    Object.assign(
      {
        title: "Detén el bucle de código por evidencia o presupuesto",
        steps: [
          {
            label: "Acción",
            detail:
              "El planner ahora recibe cada observación. Prueba primero, selecciona una reparación exacta suministrada solo cuando aparece su marcador de fallo, luego prueba de nuevo. Este planner transparente de reglas no pretende inventar código desde un modelo.",
          },
          {
            label: "Observación",
            detail:
              "test -> AssertionError\nproposal marker matches -> patch\ntest -> OK -> completed",
          },
          {
            label: "Detener",
            detail:
              "Llama al planner de nuevo después de cada resultado de herramienta. Retén la acción solicitada con cada observación y detente en la abstención o en pasos agotados.",
          },
        ],
        caption:
          "¿Cómo conectarías un modelo manteniendo las mismas precondiciones de patch y la regla de completitud?",
      },
      { lab: buildLab(4) },
    ),
  );
})();
