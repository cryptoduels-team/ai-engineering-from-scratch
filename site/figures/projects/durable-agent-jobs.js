(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-durable-agent-jobs-1", {
    title: "Un reintento necesita una identidad estable",
    steps: [
      {
        label: "Valida bytes",
        detail:
          "El identificador debe empezar con una letra minúscula, luego contener letras minúsculas, dígitos o guiones, con máximo 64 caracteres.",
      },
      {
        label: "Crear intención",
        detail:
          "Un job válido nuevo empieza en cola, versión 0, intentos 0. Aún no tiene lease ni salida.",
      },
      {
        label: "Vincular entrada",
        detail:
          "La CLI vincula un identificador a un texto inmutable. Encolar de nuevo texto idéntico es seguro; un texto distinto entra en conflicto.",
      },
    ],
    caption:
      "Cambia el identificador y la relación con el payload para calcular si se permite crear o volver a entregar.",
    lab: {
      controls: [
        { key: "id", label: "Identificador del job", type: "text", value: "report-1" },
        {
          key: "exists",
          label: "El ID ya está almacenado",
          type: "checkbox",
          value: false,
        },
        {
          key: "changed",
          label: "Payload cambiado",
          type: "checkbox",
          value: false,
        },
      ],
      calculate(v) {
        const valid = /^[a-z][a-z0-9-]{0,63}$/.test(v.id);
        const conflict = valid && v.exists && v.changed;
        let summary = "Crear versión 0 en cola; ningún efecto ejecutado";
        if (!valid) summary = "Rechazado: identificador inválido";
        else if (conflict)
          summary = "Rechazado: la identidad ya vincula un texto distinto";
        else if (v.exists)
          summary = "Entrega repetida idéntica: conserva el job existente";
        return {
          summary: summary,
          metrics: [
            { label: "Longitud del identificador", value: v.id.length },
            { label: "Jobs nuevos añadidos", value: valid && !v.exists ? 1 : 0 },
            { label: "Efectos ejecutados", value: 0 },
          ],
          bars: [{ label: "Longitud del ID /64", value: v.id.length, max: 64 }],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-durable-agent-jobs-2", {
    title: "Comprueba autoridad antes de cambiar el registro",
    steps: [
      {
        label: "Comparar versión",
        detail:
          "La versión esperada por quien llama debe igualar la versión actual del registro en cola.",
      },
      {
        label: "Comprobar tope de intentos",
        detail:
          "La recuperación conserva los intentos. Un job en cola puede aún haber agotado su presupuesto de reintentos.",
      },
      {
        label: "Persistir el reclamo",
        detail:
          "Una transición exitosa incrementa versión e intentos, fija la expiración, y luego guarda mientras se sostiene el bloqueo del registro.",
      },
    ],
    caption:
      "El intervalo de lease es semiabierto: la expiración es el primer milisegundo en el que la finalización se rechaza.",
    lab: {
      controls: [
        {
          key: "current",
          label: "Versión actual",
          type: "number",
          value: 2,
          min: 0,
          max: 20,
          step: 1,
        },
        {
          key: "expected",
          label: "Versión esperada",
          type: "number",
          value: 2,
          min: 0,
          max: 20,
          step: 1,
        },
        {
          key: "attempts",
          label: "Intentos previos",
          type: "range",
          value: 1,
          min: 0,
          max: 5,
          step: 1,
        },
        {
          key: "cap",
          label: "Tope de intentos",
          type: "range",
          value: 3,
          min: 1,
          max: 5,
          step: 1,
        },
        {
          key: "now",
          label: "Tiempo del reclamo ms",
          type: "number",
          value: 100,
          min: 0,
          max: 1000,
          step: 1,
        },
        {
          key: "ttl",
          label: "Duración del lease ms",
          type: "range",
          value: 10,
          min: 1,
          max: 100,
          step: 1,
        },
      ],
      calculate(v) {
        const accepted = v.current === v.expected && v.attempts < v.cap;
        let summary = "Reclamo aceptado; persiste antes de ejecutar";
        if (v.current !== v.expected)
          summary = "Conflicto: versión esperada desactualizada";
        else if (!accepted)
          summary = "Tope de intentos alcanzado; conserva el registro en cola";
        return {
          summary: summary,
          metrics: [
            {
              label: "Versión resultante",
              value: v.current + (accepted ? 1 : 0),
            },
            {
              label: "Intentos resultantes",
              value: v.attempts + (accepted ? 1 : 0),
            },
            { label: "Expiración del lease", value: accepted ? v.now + v.ttl : 0 },
          ],
          bars: [
            {
              label: "Intentos consumidos",
              value: v.attempts + (accepted ? 1 : 0),
              max: v.cap,
            },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-durable-agent-jobs-3", {
    title: "El tiempo y la versión acotan por separado a un worker",
    steps: [
      {
        label: "Intentar finalización",
        detail:
          "Un worker en ejecución necesita tanto su versión actual como un tiempo estrictamente anterior a la expiración.",
      },
      {
        label: "Recuperar",
        detail:
          "En la expiración, v1 en ejecución pasa a v2 en cola. Esto invalida al worker viejo antes de otro reclamo.",
      },
      {
        label: "Reintento",
        detail:
          "El worker nuevo reclama v3. El v1 viejo no puede terminar, aunque reporte un reloj anterior.",
      },
    ],
    caption:
      "Mueve el reloj a 110 y cambia la versión enviada para ver las dos comprobaciones independientes.",
    lab: {
      controls: [
        {
          key: "now",
          label: "Tiempo de finalización ms",
          type: "range",
          value: 109,
          min: 95,
          max: 125,
          step: 1,
        },
        {
          key: "version",
          label: "Versión enviada",
          type: "number",
          value: 1,
          min: 0,
          max: 5,
          step: 1,
        },
        {
          key: "retry",
          label: "El reemplazo ya reclamó v3",
          type: "checkbox",
          value: false,
        },
      ],
      calculate(v) {
        const current = v.retry ? 3 : 1,
          expiry = v.retry ? 120 : 110,
          accepted = v.version === current && v.now < expiry;
        let summary = "Finalización aceptada";
        if (v.version !== current) summary = "Rechazado: versión desactualizada";
        else if (!accepted) summary = "Rechazado: lease expirado";
        return {
          summary: summary,
          metrics: [
            { label: "Versión actual del reclamo", value: current },
            { label: "El lease expira en", value: expiry },
            { label: "Tiempo restante ms", value: Math.max(0, expiry - v.now) },
          ],
          bars: [
            { label: "Tiempo de finalización", value: v.now, max: 125 },
            { label: "Expiración", value: expiry, max: 125 },
          ],
        };
      },
    },
  });
  window.AIFSProjectFigures.register("pj-durable-agent-jobs-4", {
    title: "Recupera a través del hueco entre efecto y finalización",
    steps: [
      {
        label: "Persistir v1",
        detail:
          "Guarda el reclamo en ejecución antes de ejecutar el recibo de texto local.",
      },
      {
        label: "Publicar efecto",
        detail:
          "Un recibo temporal sincronizado se vincula sin sobreescribir una salida existente.",
      },
      {
        label: "Caída y reintento",
        detail:
          "Tras la expiración, la recuperación llega a v3, reutiliza un recibo idéntico cuando existe y persiste v4 completado.",
      },
    ],
    caption:
      "Esto calcula una línea de tiempo de caída de proceso de un solo job. No simula una falla de energía del filesystem.",
    lab: {
      controls: [
        {
          key: "point",
          label: "Punto de caída",
          type: "select",
          value: "effect",
          options: [
            { value: "claim", label: "Tras el reclamo" },
            { value: "effect", label: "Tras el efecto" },
          ],
        },
        {
          key: "recover",
          label: "Reloj de recuperación ms",
          type: "range",
          value: 111,
          min: 100,
          max: 125,
          step: 1,
        },
      ],
      calculate(v) {
        const effect = v.point === "effect",
          expired = v.recover >= 110;
        let summary = "El lease sigue activo: el reemplazo no puede ejecutar";
        if (expired && effect)
          summary = "Recupera, reutiliza el efecto existente, completa v4";
        else if (expired)
          summary = "Recupera, publica el primer efecto, completa v4";
        return {
          summary: summary,
          metrics: [
            { label: "Efectos antes del reinicio", value: effect ? 1 : 0 },
            {
              label: "Efectos nuevos al reiniciar",
              value: expired && !effect ? 1 : 0,
            },
            { label: "Jobs completados", value: expired ? 1 : 0 },
          ],
          columns: ["Momento", "Versión", "Efectos"],
          rows: [
            ["reclamo en 100", 1, 0],
            ["caída", 1, effect ? 1 : 0],
            [
              "reinicio en " + v.recover,
              expired ? 4 : 1,
              expired || effect ? 1 : 0,
            ],
          ],
          bars: [
            {
              label: "Conteo de efectos persistidos",
              value: expired || effect ? 1 : 0,
              max: 1,
            },
          ],
        };
      },
    },
  });
})();
