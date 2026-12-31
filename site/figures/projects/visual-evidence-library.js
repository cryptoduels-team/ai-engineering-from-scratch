(function () {
  "use strict";
  // Decimal comma for display readouts; nothing parses these strings back.
  function esNum(s) { return String(s).replace('.', ','); }
  const steps = [
    { label: "Imagen", detail: "Usa píxeles de la imagen de origen, no píxeles de pantalla." },
    { label: "Región", detail: "Preserva el texto y su rectángulo." },
    {
      label: "Inspecciona",
      detail: "Las comprobaciones estructurales no verifican el texto en sí.",
    },
  ];
  window.AIFSProjectFigures.register("pj-visual-evidence-library-1", {
    title: "¿El rectángulo cabe?",
    steps,
    caption:
      "La imagen mide 600 por 320 píxeles. Una caja debe permanecer dentro de los cuatro bordes.",
    lab: {
      controls: [
        {
          key: "x",
          label: "x izquierda",
          type: "range",
          value: 45,
          min: 0,
          max: 600,
        },
        {
          key: "y",
          label: "y superior",
          type: "range",
          value: 130,
          min: 0,
          max: 320,
        },
        {
          key: "width",
          label: "Ancho de la región",
          type: "range",
          value: 510,
          min: 0,
          max: 600,
        },
        {
          key: "height",
          label: "Alto de la región",
          type: "range",
          value: 45,
          min: 0,
          max: 320,
        },
      ],
      calculate(v) {
        const right = v.x + v.width,
          bottom = v.y + v.height;
        const valid =
          v.width > 0 && v.height > 0 && right <= 600 && bottom <= 320;
        return {
          summary: valid
            ? "Geometría válida; el texto suministrado aún requiere confianza o revisión."
            : "Rechaza el rectángulo en lugar de recortar la evidencia.",
          metrics: [
            { label: "Borde derecho", value: right },
            { label: "Borde inferior", value: bottom },
          ],
          bars: [
            { label: "Extensión horizontal", value: right, max: 600 },
            { label: "Extensión vertical", value: bottom, max: 320 },
          ],
        };
      },
    },
  });
  const terms = (s) =>
    new Set(s.toLocaleLowerCase().match(/[\p{L}\p{N}_]+/gu) || []);
  window.AIFSProjectFigures.register("pj-visual-evidence-library-2", {
    title: "Calcula la cobertura léxica de la consulta",
    steps,
    caption:
      "Esto es una puntuación de solape de tokens sobre el texto proporcionado. No es OCR ni una estimación de confianza de la respuesta.",
    lab: {
      controls: [
        {
          key: "query",
          label: "Consulta",
          type: "text",
          value: "devuelve semillas secas",
        },
        {
          key: "text",
          label: "Texto de la región",
          type: "text",
          value: "Devuelve semillas secas en sobres de papel.",
        },
      ],
      calculate(v) {
        const wanted = terms(v.query),
          have = terms(v.text),
          matches = [...wanted].filter((t) => have.has(t));
        const score = wanted.size ? matches.length / wanted.size : 0;
        return {
          summary: wanted.size
            ? `${matches.length} de ${wanted.size} tokens únicos de la consulta aparecen en esta región.`
            : "Una consulta vacía no devuelve coincidencias.",
          metrics: [
            { label: "Cobertura de la consulta", value: (score * 100).toFixed(0) + "%" },
            { label: "Tokens coincidentes", value: matches.join(", ") || "ninguno" },
          ],
          bars: [{ label: "Cobertura", value: score, max: 1 }],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-visual-evidence-library-3", {
    title: "Separa la propuesta de la evidencia aceptada",
    steps,
    caption:
      "Las etiquetas de clasificación permanecen fuera del índice de texto. La revisión humana es una transición de estado explícita.",
    lab: {
      controls: [
        {
          key: "text",
          label: "Texto propuesto",
          type: "text",
          value: "Devuelve las herramientas al estante azul.",
        },
        {
          key: "label",
          label: "Etiqueta de clasificación",
          type: "text",
          value: "aviso",
        },
        {
          key: "geometry",
          label: "Las coordenadas pasan las comprobaciones de límites",
          type: "checkbox",
          value: true,
        },
        {
          key: "reviewed",
          label: "Una persona revisó imagen y texto",
          type: "checkbox",
          value: false,
        },
      ],
      calculate(v) {
        const valid = Boolean(v.text.trim()) && v.geometry;
        const indexed = valid && v.reviewed;
        let summary = "Guarda la propuesta por separado para revisión.";
        if (!valid) summary = "Rechaza la extracción mal formadas.";
        else if (indexed)
          summary = "La región revisada explícitamente puede entrar al índice de texto.";
        return {
          summary,
          metrics: [
            { label: "Regiones indexables", value: indexed ? 1 : 0 },
            { label: "Etiquetas de clasificación indexables", value: 0 },
          ],
          rows: [
            ["Texto", v.text],
            ["Solo etiqueta", v.label],
            ["Origen", "propuesto por el modelo"],
          ],
          columns: ["Tipo de salida", "Valor"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-visual-evidence-library-4", {
    title: "Mantén la superposición alineada cuando la página cambia de tamaño",
    steps,
    caption:
      "Una imagen de origen de 600 píxeles contiene la caja [45,130,510,45]. Las coordenadas del origen permanecen sin cambios en JSON.",
    lab: {
      controls: [
        {
          key: "display",
          label: "Ancho de la imagen mostrada",
          type: "range",
          value: 420,
          min: 180,
          max: 900,
        },
      ],
      calculate(v) {
        const scale = v.display / 600;
        return {
          summary:
            "Las posiciones en píxeles se escalan para la pantalla mientras los porcentajes permanecen estables.",
          metrics: [
            { label: "Escala", value: esNum(scale.toFixed(2)) },
            { label: "Izquierda", value: esNum((45 * scale).toFixed(1)) + " px" },
            { label: "Ancho de la caja", value: esNum((510 * scale).toFixed(1)) + " px" },
          ],
          rows: [
            ["left", "45 / 600", "7.5%"],
            ["top", "130 / 320", "40.625%"],
            ["width", "510 / 600", "85%"],
            ["height", "45 / 320", "14.0625%"],
          ],
          columns: ["Estilo", "Proporción del origen", "Porcentaje CSS"],
        };
      },
    },
  });
})();
