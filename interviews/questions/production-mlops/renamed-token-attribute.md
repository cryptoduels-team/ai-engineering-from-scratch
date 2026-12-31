---
id: renamed-token-attribute
title: The token dashboard reads zero after an SDK upgrade
card: production-mlops
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [debugging, screen]
tags: [opentelemetry, genai-conventions, dashboards, upgrades]
minutes: 8
lessons: [phases/19-capstone-projects/28-observability-otel-traces, phases/14-agent-engineering/23-otel-genai-conventions]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/read-this-span, production-mlops/prompts-in-span-attributes]
updated: 2026-11-03
---

Después de un upgrade de rutina del SDK de tracing, los paneles de uso de tokens muestran cero para cada modelo, mientras que los paneles de conteo de solicitudes y latencia se ven normales. No se deployó nada más. ¿Dónde miras primero?

## Respuesta corta

Mira los nombres de attribute en los spans que el servicio emite ahora. Las convenciones GenAI aún están marcadas como in development, y ya han renombrado attributes antes: el conteo de tokens de entrada se movió de `gen_ai.usage.prompt_tokens` a `gen_ai.usage.input_tokens`. Si el SDK emite el nombre nuevo y el dashboard consulta el viejo, cada panel de tokens lee cero mientras los conteos y la latencia siguen funcionando. Fija la versión de convenciones que emites, y activa el stability opt-in para que los nombres no se muevan bajo ti.

## Respuesta completa

### Por qué solo se rompieron los paneles de tokens

Los conteos de solicitudes vienen del número de spans, y la latencia viene de las horas de inicio y fin del span. Ninguno depende de un nombre de attribute. Un panel de tokens suma un attribute por su clave. Una clave renombrada hace la suma cero, y nada da error.

### Confírmalo en un minuto

Saca un span crudo de después del upgrade y uno de antes. Compara las claves de los attributes. La clave vieja se fue, y la nueva lleva los números.

### Dos arreglos, en orden

1. Cambia las consultas del dashboard a la clave nueva. Durante la transición, suma ambas keys para que los spans viejos y nuevos se muestren.
2. Detén el movimiento de los nombres: fija la versión de convenciones en el emitter, activa `OTEL_SEMCONV_STABILITY_OPT_IN`, y revisa los nombres en cada upgrade de SDK.

### Previene la repetición

Los tests del capstone afirman que los attributes canónicos están presentes en los spans emitidos. Correlos en cada upgrade de dependencia. Añade una alerta para la shape de este incidente: suma de tokens en cero mientras el conteo de solicitudes está por encima de cero.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué los paneles de conteo y latencia siguieron funcionando? Esperado: usan conteos de spans y timing de spans, que no dependen de un nombre de attribute.
- **Nivel 3:** ¿Cómo atrapas el próximo rename antes de producción? Esperado: un test sobre spans emitidos que afirme los nombres de attribute canónicos, corrido en cada upgrade de dependencia.
- **Nivel 3:** ¿Debe el dashboard leer tanto el nombre viejo como el nuevo? Esperado: sí para una ventana de transición, como una suma de ambos. Luego remueve el viejo, para que una regresión futura se mantenga visible.
- **Nivel 4:** El backend mapea los attributes a su propio schema. ¿Eso te protege? Esperado: solo cuando el mapeo sigue la misma versión de convenciones. Un mapeo construido para el nombre viejo muestra el mismo cero, así que prueba el path end-to-end.

## Respuestas incorrectas

- "Los modelos dejaron de reportar uso." Las respuestas del proveedor no cambiaron. Sí lo hizo el emitter de spans.
- "El backend perdió datos durante el upgrade." Los paneles de latencia prueban que los spans llegan. Solo falta un attribute desde el punto de vista de la consulta.
- "Haz rollback del SDK y quédate ahí." Una versión de convenciones fijada y un test te permiten hacer upgrade a propósito en vez de nunca.

## Enseñado en

La [lección capstone de traces](../../../phases/19-capstone-projects/28-observability-otel-traces/) advierte que las convenciones renombraron attributes y te dice que fijes la versión, y la [lección de convenciones](../../../phases/14-agent-engineering/23-otel-genai-conventions/) da el stability opt-in.