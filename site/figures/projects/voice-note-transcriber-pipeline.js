(function () {
  "use strict";
  const steps = [
    { label: "Audio", detail: "Conserva las coordenadas de muestra y los bytes de origen." },
    {
      label: "Procesar",
      detail: "Aplica un contrato explícito de señal o transporte.",
    },
    { label: "Revisar", detail: "Compara la evidencia de la transcripción con la reproducción." },
  ];
  window.AIFSProjectFigures.register("pj-voice-note-transcriber-pipeline-1", {
    title: "La tasa de muestreo define el reloj",
    steps,
    caption:
      "El mismo índice de muestra produce un tiempo distinto a una tasa distinta.",
    lab: {
      controls: [
        {
          key: "index",
          label: "Índice de muestra",
          type: "number",
          value: 800,
          min: 0,
          max: 160000,
        },
        {
          key: "rate",
          label: "Tasa de muestreo Hz",
          type: "select",
          value: "16000",
          options: [
            { value: "8000", label: "8000" },
            { value: "16000", label: "16000" },
            { value: "48000", label: "48000" },
          ],
        },
        {
          key: "sample",
          label: "Muestra de 16 bits con signo",
          type: "range",
          value: 16384,
          min: -32768,
          max: 32767,
        },
      ],
      calculate(v) {
        return {
          summary: "Marca de tiempo = índice de muestra / tasa de muestreo.",
          metrics: [
            { label: "Segundos", value: (v.index / Number(v.rate)).toFixed(4) },
            {
              label: "Amplitud normalizada",
              value: (v.sample / 32768).toFixed(4),
            },
          ],
          rows: [
            [
              String(v.index),
              String(v.rate),
              (v.index / Number(v.rate)).toFixed(4),
            ],
          ],
          columns: ["Índice", "Hz", "Segundos"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-voice-note-transcriber-pipeline-2", {
    title: "Elige qué frames acústicos sobreviven",
    steps,
    caption:
      "Las energías de frame son un ejemplo escrito. Un ruido fuerte puede pasar; palabras tranquilas pueden fallar.",
    lab: {
      controls: [
        {
          key: "threshold",
          label: "Umbral RMS",
          type: "range",
          value: 0.02,
          min: 0,
          max: 0.3,
          step: 0.01,
        },
        {
          key: "gap",
          label: "Gap silencioso máximo ms",
          type: "range",
          value: 40,
          min: 0,
          max: 100,
          step: 20,
        },
      ],
      calculate(v) {
        const energies = [0, 0.1, 0.1, 0, 0.08, 0.08, 0];
        const active = energies
          .map((e, i) => (e >= v.threshold ? [i * 20, (i + 1) * 20] : null))
          .filter(Boolean);
        const merged = [];
        for (const span of active) {
          const last = merged[merged.length - 1];
          if (last && span[0] - last[1] <= v.gap) last[1] = span[1];
          else merged.push([...span]);
        }
        const kept = merged.filter(([a, b]) => b - a >= 40);
        return {
          summary: `Conserva ${kept.length} segmentos de actividad después del mínimo de 40 ms.`,
          metrics: [
            { label: "Frames activos", value: active.length },
            {
              label: "Milisegundos conservados",
              value: kept.reduce((sum, [a, b]) => sum + b - a, 0),
            },
          ],
          bars: energies.map((value, i) => ({
            label: "Frame " + i,
            value,
            max: 0.3,
          })),
          rows: kept.map(([a, b]) => [String(a), String(b)]),
          columns: ["Inicio ms", "Fin ms"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-voice-note-transcriber-pipeline-3", {
    title: "Una solicitud al reconocedor lleva audio real",
    steps,
    caption:
      "Solo los timeouts transitorios reintenta. El modo de referencia suministrada no hace ninguna solicitud de reconocimiento.",
    lab: {
      controls: [
        {
          key: "reference",
          label: "Usar texto de referencia suministrado",
          type: "checkbox",
          value: false,
        },
        {
          key: "timeouts",
          label: "Timeouts antes del éxito",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
        },
        {
          key: "retries",
          label: "Reintentos permitidos",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
        },
      ],
      calculate(v) {
        const attempts = v.reference
          ? 0
          : Math.min(v.timeouts + 1, v.retries + 1);
        const success = v.reference || v.timeouts <= v.retries;
        let summary = "Presupuesto de timeouts agotado; conserva un fallo.";
        if (v.reference)
          summary = "Sin llamada al reconocedor; etiqueta la transcripción suministrada.";
        else if (success)
          summary = "Registra el texto devuelto y el hash exacto del audio del segmento.";
        return {
          summary,
          metrics: [
            { label: "Intentos HTTP", value: attempts },
            {
              label: "Reconocimiento realizado",
              value: v.reference ? "no" : "modo endpoint",
            },
          ],
          rows: [
            ["Carga útil", "modelo multipart + archivo WAV"],
            ["Evidencia", "SHA256 del segmento y conteo de intentos"],
          ],
          columns: ["Contrato", "Valor"],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-voice-note-transcriber-pipeline-4", {
    title: "Convierte un cue validado a WebVTT",
    steps,
    caption:
      "La página de revisión enlaza los tiempos de segmento a la reproducción real; no infiere la alineación de palabras.",
    lab: {
      controls: [
        {
          key: "start",
          label: "Segundos de inicio del cue",
          type: "number",
          value: 1.234,
          min: 0,
          max: 20,
          step: 0.001,
        },
        {
          key: "end",
          label: "Segundos de fin del cue",
          type: "number",
          value: 3.5,
          min: 0,
          max: 20,
          step: 0.001,
        },
        {
          key: "duration",
          label: "Segundos de duración del audio",
          type: "number",
          value: 5.685,
          min: 0,
          max: 20,
          step: 0.001,
        },
      ],
      calculate(v) {
        const stamp = (s) => {
          let ms = Math.round(s * 1000);
          const h = Math.floor(ms / 3600000);
          ms %= 3600000;
          const m = Math.floor(ms / 60000);
          ms %= 60000;
          return (
            [h, m, Math.floor(ms / 1000)]
              .map((n) => String(n).padStart(2, "0"))
              .join(":") +
            "." +
            String(ms % 1000).padStart(3, "0")
          );
        };
        const valid = v.start >= 0 && v.end > v.start && v.end <= v.duration;
        return {
          summary: valid
            ? stamp(v.start) + " --> " + stamp(v.end)
            : "Rechaza el orden del cue o un endpoint más allá del audio.",
          metrics: [
            {
              label: "Segundos de duración del cue",
              value: (v.end - v.start).toFixed(3),
            },
          ],
          rows: [
            ["Evidencia de audio", "hash del clip original"],
            ["Flujo de corrección", "editar JSON, verificar hash, rerender"],
          ],
          columns: ["Artefacto", "Enlace preservado"],
        };
      },
    },
  });
})();
