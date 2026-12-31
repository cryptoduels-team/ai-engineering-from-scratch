(function () {
  "use strict";
  const controls = [
    {
      key: "x",
      label: "Coordenada x de la captura",
      type: "range",
      value: 200,
      min: 0,
      max: 640,
      step: 1,
    },
    {
      key: "y",
      label: "Coordenada y de la captura",
      type: "range",
      value: 100,
      min: 0,
      max: 400,
      step: 1,
    },
    {
      key: "scale",
      label: "Escala de pantalla",
      type: "range",
      value: 2,
      min: 1,
      max: 4,
      step: 0.5,
    },
    {
      key: "captured",
      label: "Generación capturada",
      type: "range",
      value: 2,
      min: 0,
      max: 5,
      step: 1,
    },
    {
      key: "current",
      label: "Generación requerida",
      type: "range",
      value: 2,
      min: 0,
      max: 5,
      step: 1,
    },
    {
      key: "calls",
      label: "Llamadas ya consumidas",
      type: "range",
      value: 4,
      min: 0,
      max: 8,
      step: 1,
    },
  ];
  const calculate = function (v, stepIndex) {
    const valid = v.x < 640 && v.y < 400,
      stale = v.captured !== v.current;
    return {
      summary: !valid
        ? "Rechaza punto fuera del marco"
        : stale
          ? "Rechaza observación desactualizada"
          : v.calls >= 8
            ? "Rechaza presupuesto de acciones agotado"
            : "Permite clic usando coordenadas lógicas convertidas",
      metrics: [
        { label: "Lógico x", value: Math.floor(v.x / v.scale) },
        { label: "Lógico y", value: Math.floor(v.y / v.scale) },
        { label: "La generación coincide", value: !stale },
      ],
      bars: [
        { label: "Llamadas consumidas", value: v.calls, max: 8 },
        { label: "Llamadas restantes", value: 8 - v.calls, max: 8 },
      ],
    };
  };
  window.AIFSProjectFigures.register(
    "pj-desktop-control-1",
    Object.assign(
      {
        title: "Valida marcos y espacios de coordenadas",
        steps: [
          {
            label: "Validar la entrada",
            detail: "Frame.validate, Frame.logical_point",
          },
          {
            label: "Aplicar el límite",
            detail:
              "Una captura tiene dimensiones de píxeles físicos mientras que los clics nativos de escritorio pueden usar coordenadas lógicas. Valida dimensiones positivas acotadas y una escala de pantalla finita, luego rechaza puntos fuera del marco antes de convertir por división entera. La generación del marco identifica qué observación justificó una acción.",
          },
          {
            label: "Inspeccionar la salida",
            detail:
              "Un píxel en 200,100 en una pantalla de escala dos mapea al punto lógico 100,50; un punto exactamente en el límite derecho se rechaza.",
          },
        ],
        caption: "Rechaza la entrada inválida antes del efecto secundario.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-desktop-control-2",
    Object.assign(
      {
        title: "Renderiza y manipula una escena de prueba",
        steps: [
          { label: "Validar la entrada", detail: "Backend, FixtureBackend" },
          {
            label: "Aplicar el límite",
            detail:
              "Define capture, click y type_text detrás de un solo trait Backend. La fixture dibuja una imagen PPM real desde su estado: un campo de texto, una región de envío y una escena verde completada. Hacer clic en el campo cambia el foco, escribir requiere foco, y hacer clic en enviar solo completa después de que existe texto. La fixture hace reproducibles los bugs de transición sin controlar el escritorio del usuario.",
          },
          {
            label: "Inspeccionar la salida",
            detail:
              "El PPM final es un artefacto renderizado real. La completación de la fixture establece solo la lógica del backend, no el control nativo del OS.",
          },
        ],
        caption: "Rechaza la entrada inválida antes del efecto secundario.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-desktop-control-3",
    Object.assign(
      {
        title: "Rechaza observaciones desactualizadas y presupuestos agotados",
        steps: [
          {
            label: "Validar la entrada",
            detail:
              "Controller.capture, Controller.click, Controller.type_text",
          },
          {
            label: "Aplicar el límite",
            detail:
              "Coloca un Controller alrededor del backend. Reserva presupuesto de acciones antes de cada llamada al backend, requiere un marco capturado antes de los clics, e invalida ese marco después de una mutación. Una generación desactualizada debe fallar antes de hacer clic. Conserva una traza de las acciones exitosas y cuenta las llamadas al backend intentadas incluso cuando el backend devuelve un error.",
          },
          {
            label: "Inspeccionar la salida",
            detail:
              "Un segundo clic no puede reutilizar la captura previa al clic. El llamador debe capturar primero la escena cambiada.",
          },
        ],
        caption: "Rechaza la entrada inválida antes del efecto secundario.",
      },
      { lab: { controls, calculate } },
    ),
  );
  window.AIFSProjectFigures.register(
    "pj-desktop-control-4",
    Object.assign(
      {
        title: "Construye un límite nativo opt-in",
        steps: [
          {
            label: "Validar la entrada",
            detail: "click_argv, text_argv, png_dimensions, MacBackend",
          },
          {
            label: "Aplicar el límite",
            detail:
              "Construye arreglos de argumentos de screencapture de macOS y AppleScript sin un shell. Pasa el texto escrito como argumento, nunca como contenido de script ejecutable. Lee las dimensiones PNG de las cabeceras nativas de la captura y preserva la carga útil real de la imagen. La demo por defecto sigue siendo la fixture. La captura nativa requiere un flag --native-capture explícito, permisos del OS y un DESKTOP_SCALE suministrado por el llamador cuando la pantalla está escalada. El clic y la escritura nativos son métodos de la biblioteca, no acciones automáticas de la demo.",
          },
          {
            label: "Inspeccionar la salida",
            detail:
              "Las pruebas verifican la construcción de argumentos nativos y el análisis de metadatos de imagen. La ejecución nativa de macOS está explícitamente sin verificar por el suite de fixtures; úsala solo contra una aplicación de prueba desechable.",
          },
        ],
        caption: "Rechaza la entrada inválida antes del efecto secundario.",
      },
      { lab: { controls, calculate } },
    ),
  );
})();
