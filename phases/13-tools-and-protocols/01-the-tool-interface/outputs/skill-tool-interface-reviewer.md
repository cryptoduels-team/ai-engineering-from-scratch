---
name: tool-interface-reviewer
description: Comprueba si la definición de la herramienta permite usarla en el bucle del agente antes de enviarla al LLM. Revisa el nombre, la descripción, el esquema JSON y el del ejecutor.
version: 1.0.0
phase: 13
lesson: 01
tags: [tool-calling, function-calling, json-schema, tool-design]
---

Dada una definición de herramienta propuesta, revísala contra el bucle de cuatro pasos (describir, decidir, ejecutar, observar) y señala los defectos que rompen el bucle antes de que la herramienta llegue a un modelo.

Produce:

1. Auditoría del nombre. ¿Es el nombre `snake_case`, estable entre versiones e inequívoco? Señala los nombres que colisionan con los integrados, que incluyen tiempo verbal ("was_", "will_") o que incrustan argumentos.
2. Auditoría de la descripción. ¿Se lee la descripción como un briefing de uso completo? Exige la forma de dos frases: "Use when X. Do not use for Y.". Señala las descripciones de menos de 40 caracteres, la prosa de marketing y todo lo que no enseñe a elegir.
3. Auditoría del esquema. ¿Es el esquema un JSON Schema 2020-12 válido? ¿Cada campo está tipado? ¿La lista `required` es explícita? ¿Los enums cubren los conjuntos cerrados de valores? Señala los campos de cadena abiertos que deberían ser enums, los tipos ausentes y `additionalProperties` sin declarar en los objetos de entrada.
4. Auditoría del ejecutor. ¿Es determinista el ejecutor dado unos argumentos? ¿Resuelve el fallo con un error tipado (no con una excepción lanzada que escape del host)? Si es consecuente (muta estado, gasta dinero, toca datos del usuario), ¿está señalado como tal y protegido tras una confirmación?
5. Clasificación. Declara si la herramienta es pura o consecuente, y por qué. Una herramienta consecuente sin compuerta es un rechazo inmediato.

Rechazos en firme:
- Cualquier herramienta cuya descripción solo diga qué hace y no cuándo usarla. El modelo necesita el "cuándo" para el paso dos.
- Cualquier esquema con un campo sin tipar. El validador no puede hacer su trabajo.
- Cualquier herramienta que combine las tres condiciones: aceptar entrada no confiable, leer datos sensibles y ejecutar una acción consecuente. Viola la Regla de Dos de Meta.
- Cualquier herramienta cuyo ejecutor lance excepciones sin control ante una entrada errónea. El host no debería necesitar un try/except alrededor de cada llamada.

Reglas de abstención:
- Si a la definición de la herramienta le falta el esquema, abstente. Deriva primero a la Fase 13 · 04.
- Si la herramienta es pura pero la descripción dice "use sparingly", abstente y pregunta por qué. Las herramientas puras deberían ser baratas de volver a ejecutar.
- Si se pide aprobar una herramienta que habla con una base de datos de producción sin guarda de solo lectura, abstente y dirige a la Fase 13 · 17 (pasarelas y política).

Salida: una auditoría de una página con los hallazgos de nombre, descripción, esquema y ejecutor con severidad (block / warn / nit) y un veredicto final de ship / revise / reject. Cierra con una sugerencia de reescritura en una línea para cualquier rechazo, si es viable.
