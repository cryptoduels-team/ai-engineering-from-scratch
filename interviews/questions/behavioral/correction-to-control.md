---
id: correction-to-control
title: The same correction for the third time
card: behavioral
kind: concept
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [behavioral]
tags: [feedback, controls, root-cause, agent-workbench]
minutes: 10
lessons: [phases/14-agent-engineering/46-turn-feedback-into-system]
manuals: []
practice: []
cheatsheet: [delegation-feedback, agent-workbench-ops]
related: [behavioral/retire-a-rule, behavioral/feedback-ratchet-owner]
updated: 2026-11-03
---

Por tercera vez este mes le dices a un coding agent que no edite el README del proyecto durante un cambio de característica. Cada vez se disculpó y corrigió la ejecución. Cuéntame qué haces ahora, y por qué la solución no es un prompt mejor.

## Respuesta corta

Una corrección que vive en el chat arregla una ejecución. Yo trato la repetición como evidencia sobre el sistema de trabajo: el límite de scope no era ejecutable. Busco la causa detrás del síntoma y luego coloco un control en la capa más temprana que puede detener la recurrencia, que aquí es una política de scope o de permisos y no otro párrafo en las instrucciones. El control tiene un dueño, una verificación y una fecha para revisarlo o retirarlo.

## Respuesta completa

### Separa la causa del síntoma

"El agent editó el README" es un síntoma. La causa puede ser cualquiera de estas:

- la tarea permitía escrituras en la raíz del repositorio;
- la documentación se trataba como segura por defecto;
- el plan agrupaba implementación y documentación en un solo ítem;
- dos workers tenían ownership superpuesto.

Cada causa pertenece a un control distinto. Una regla que solo repite el síntoma falla en el siguiente caso ligeramente distinto.

### Promueve a la capa efectiva más temprana

| Falla recurrente | Destino duradero |
|---|---|
| Resultado incorrecto o regresión | Test o evaluación |
| Acción fuera de scope o insegura | Política de scope o permisos |
| Error de setup o de comando repetido | Automatización o herramienta |
| Error de formato de salida repetido | Ejemplo canónico más validador |
| Convención local ambigua | Instrucción con una comprobación de escenario |
| Desacuerdo de producto | Registro de decisión humana |

Los controles más tempranos son más baratos. Un permiso que hace imposible la escritura es más fuerte que un comentario de revisión que lo atrapa después, y un test enfocado es más fuerte que un párrafo que le pide al agent que lo recuerde.

### El registro

Para cada corrección promovida capturo el síntoma, la causa raíz, la consecuencia, el contador de recurrencias, el control elegido, cómo se verifica el control, el dueño y una fecha para revisarlo o retirarlo. No toda preferencia de una sola vez se promueve. La recurrencia o la consecuencia tiene que justificar la complejidad permanente.

### Por qué no un prompt mejor

El prompt ya era claro tres veces. La falla es que el límite dependía de que el agent lo leyera y lo recordara. Una política que rechaza la escritura no depende de la memoria.

## Preguntas de seguimiento

- **Nivel 2:** Dos correcciones usan palabras distintas para la misma causa. ¿Cómo evitas que se vuelvan dos reglas? Esperado: normalízalas a una fingerprint estable de la causa, para que colapsen en un control sin fusionar fallas no relacionadas.
- **Nivel 2:** Una falla de primera vez borró datos de clientes. ¿Espera la recurrencia? Esperado: no; la ponderación por consecuencia permite promover de inmediato una primera ocurrencia grave.
- **Nivel 3:** ¿Cuándo quitarías el control que agregaste? Esperado: cuando la arquitectura cambió, un control ejecutable más fuerte lo reemplazó, la falla no ha recurrido en una ventana significativa, o el control bloquea más trabajo legítimo del riesgo que previene.
- **Nivel 3:** ¿Cuál es el sistema más pequeño al que apuntas? Esperado: el conjunto más pequeño de controles que preserva el juicio ganado a golpes, no el archivo de instrucciones más largo.

## Respuestas equivocadas

- "Agrega la regla en mayúsculas al inicio de las instrucciones." La instrucción ya existía; una copia más ruidosa sigue dependiendo de que el agent la lea.
- "Promueve toda corrección para no perder nada." Los controles se acumulan, entran en conflicto y hinchan el contexto; la promoción necesita recurrencia o consecuencia.
- "El agent es el problema, cambia de modelo." El límite no era ejecutable; un modelo distinto se topa con el mismo control faltante.

## Enseñado en

La [lección de feedback-a-sistema](../../../phases/14-agent-engineering/46-turn-feedback-into-system/) da la tabla de destinos, el registro de ratchet y las comprobaciones de retiro.