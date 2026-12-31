# Ingeniería asistida por agente: evidencia de tarea

Copia esta plantilla en tu propio repositorio bajo `learning-artifacts/`. Sustituye los prompts por observaciones reales y rutas de evidencia relativas. Mantén los datos privados y los secretos fuera de la evidencia. Marca la evidencia faltante como `unverified`; nunca la sustituyas por un resultado inventado.

## Contrato de tarea

- Repositorio y revisión de partida:
- Aprendiz y usuario u operador previsto:
- Agente de programación y configuración relevante:
- Objetivo observable y no objetivos:
- Rutas permitidas y acciones que requieren aprobación:
- Marco de tarea y plan consciente de dependencias:
- Afirmación de aceptación y resultado esperado definido de forma independiente:

## Autonomía y entorno

- Modo de trabajo y motivo, considerando incertidumbre, consecuencias y reversibilidad:
- Presupuesto de tiempo de reloj; límite de tokens o coste si está disponible:
- Condiciones de parada o escalado, siguiente acción y dueño de la decisión:
- Implementación, llamador, tests e instrucciones seleccionados, con motivos:
- Herramienta o extensión retenida, necesidad de la tarea, permisos y coste de contexto:
- Habilidad, herramienta MCP, gancho o plugin propuestos y rechazados, con motivo:
- Memoria obsoleta o instrucción revalidada, fuente actual y decisión de retiro o reemplazo:
- Comprobación reejecutada tras esa decisión y su evidencia:

Usa solo las extensiones que esta tarea necesite. Registra como no disponibles las mediciones de uso que no estén disponibles. Una decisión de retener una instrucción revalidada es válida cuando retirarla perdería una restricción necesaria.

## Línea base e implementación

| Ejecución | Revisión o artefacto | Comando exacto o recorrido observado | Resultado real | Ruta de evidencia |
|---|---|---|---|---|
| Antes del cambio | | | | |
| Después del cambio | | | | |

- Por qué la prueba seleccionada observa la UI cambiada, la respuesta de red, la CLI u otra superficie:
- Qué no establece esa prueba:
- Intervenciones del agente, intentos fallidos o cambios de contrato, con motivos:
- Lista final de archivos modificados y diff:

## Prueba de la comprobación de aceptación

Usa una copia desechable. Introduce un comportamiento erróneo del contrato de tarea sin romper el runner de tests. Mantén la comprobación de aceptación sin cambios en el primer desafío.

- Resultado deliberadamente incorrecto:
- Aserción u observación esperada que debería rechazarlo:
- Fallo real, comando exacto, revisión y ruta de evidencia:
- Si el resultado incorrecto pasó, qué hizo que la comprobación fuera demasiado débil y cómo se mejoró:
- Resultado correcto restaurado, reejecución aprobada y ruta de evidencia:
- Confirmación de que la mutación deliberada está ausente del diff final:

Un error de sintaxis, una dependencia ausente o un setup fallido no son evidencia de que la comprobación detecte el defecto de comportamiento.

## Revisión independiente

- Sesión de un par o de un revisor separado:
- Evidencia y diff inspeccionados, incluidos los cambios en tests:
- Comprobación de aceptación más débil desafiada o reproducida:
- Hallazgos, cambios realizados y desacuerdos restantes:

## Operación y recuperación

- Entorno: `local`, `staging` o `live`:
- Revisión en ejecución o identidad del artefacto y momento de la observación:
- Señal de fallo, umbral, ventana de observación, dueño y respuesta:
- Inyección segura de fallos y evidencia observada:
- Objetivo de rollback bueno conocido y procedimiento de recuperación:
- Ensayo de rollback, comportamiento restaurado y evidencia:
- Implicaciones sobre datos persistentes, si las hay:
- Comportamiento operativo sin verificar y límites de la afirmación:

El ensayo local es suficiente para este ejercicio. Etiquétalo con precisión y no insinúes que prueba el comportamiento de producción.

## Iteración y handoff

- Línea base frente al resultado final:
- Tiempo transcurrido real, datos de uso disponibles e intervenciones humanas:
- Una corrección promovida a control durable:
- Reejecución que prueba que el control funciona:
- Rama y revisión finales, trabajo deliberadamente sin confirmar y ubicaciones de artefactos:
- Cambios temporales retirados, riesgos abiertos y bloqueos restantes:
- Siguiente acción y el comando o la evidencia con la que debe arrancar la siguiente sesión:

## Decisión del revisor

Inspecciona los artefactos referenciados y reproduce la comprobación de aceptación más débil. Usa `demonstrated`, `needs revision` o `unverified`, con un motivo. Esto es una revisión manual de evidencia, no una puntuación por completar campos de prosa.

| Dimensión | Estado | Evidencia inspeccionada y motivo |
|---|---|---|
| Contrato de tarea y autonomía justificada | | |
| Contexto, herramientas y decisión de retiro | | |
| Prueba antes/después y resultado incorrecto rechazado | | |
| Revisión del diff y recuperación operativa | | |
| Mejora verificada y handoff limpio | | |

- Afirmación de finalización defendible:
- Revisiones requeridas o límites sin verificar:
