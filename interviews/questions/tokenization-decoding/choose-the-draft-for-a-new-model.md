---
id: choose-the-draft-for-a-new-model
title: Bake in the draft, train it after, or borrow a small model
card: tokenization-decoding
kind: design
level: 4
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [speculative-decoding, multi-token-prediction, eagle, draft-model, acceptance-rate]
minutes: 15
lessons: [phases/10-llms-from-scratch/18-multi-token-prediction, phases/10-llms-from-scratch/15-speculative-decoding-eagle3, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding, phases/19-capstone-projects/14-speculative-decoding-server]
manuals: []
practice: []
cheatsheet: [speculative-decoding]
related: [tokenization-decoding/mtp-sequential-vs-parallel, tokenization-decoding/hidden-state-drafts]
updated: 2026-11-03
---

Estás por pre-entrenar un modelo que luego se servirá con un volumen alto usando speculative decoding. Tres caminos para conseguir un draft están sobre la mesa: incorporar módulos secuenciales de multi-token en el pre-entrenamiento, entrenar un head de draft de hidden-state después del pre-entrenamiento, o reutilizar un modelo pequeño de la misma familia. Da la decisión con sus costos, y nombra el indicador que mides antes de activar la función.

## Respuesta corta

Si controlo el pre-entrenamiento y el tamaño oculto (hidden size) es al menos 4096, incorporo los módulos secuenciales: un entrenamiento un 10 por ciento más lento compra una señal de supervisión más densa y un draft que acepta 80 por ciento o más en profundidad uno. Si los pesos ya existen, entreno un head post-hoc sobre las características del verifier con unos 60 a 200B tokens; es retrocompatible y alcanza una aceptación de 0.88 a 0.92 en chat general. Un modelo pequeño de la misma familia no necesita entrenamiento y rinde alrededor de 0.55 a 0.70. Sea lo que escoja, el indicador que decide es la aceptación medida sobre mi propia mezcla de tráfico en la concurrencia de producción, con la especulación apagada por debajo de ~0.55, y la latencia de cola observada, no la media.

## Respuesta completa

### Las tres opciones

| Opción | Cuándo se entrena | Funciona con pesos existentes | Parámetros del draft | Aceptación | Beneficio extra |
|---|---|---|---|---|---|
| Módulos secuenciales en pre-entrenamiento | durante el pre-entrenamiento | no | un bloque más una proyección por profundidad | 0.80 y arriba en profundidad uno | señal de entrenamiento más densa |
| Head post-hoc sobre características del verifier | después del pre-entrenamiento | sí | una o dos capas, entrenadas con ~60 a 200B tokens | 0.88 a 0.92 en chat | ninguno más allá de la velocidad |
| Modelo pequeño de la misma familia | ninguno | sí | un modelo pequeño completo | 0.55 a 0.70 | ninguno, y cuesta memoria |

### El árbol de decisión

1. **¿Eres dueño del pre-entrenamiento?** Si sí y el modelo es lo bastante grande, los módulos son la única opción que mejora el modelo y el serving a la vez; el reporte que los introdujo midió ~1.8 veces el rendimiento de generación solo por el draft. A escala de 1B el costo extra lastima más de lo que ayuda.
2. **¿Los pesos ya existen?** Entonces el head post-hoc. Es una tarea de entrenamiento ligero comparado con el verifier, y no toca las salidas del verifier.
3. **¿Cero presupuesto de entrenamiento?** El modelo pequeño, como prototipo, sabiendo que el techo de aceptación es bajo y que el segundo modelo ocupa memoria.

### El criterio de aceptación

La especulación es opt-in en el engine de producción, y la regla de la lección de producción es que activar la especulación sin medir la aceptación en tráfico real es un anti-patrón. El plan:

1. Sirve el target simple y registra tiempo al primer token, latencia inter-token y throughput en la concurrencia objetivo.
2. Activa el draft y vuelve a correr el mismo benchmark.
3. Lee del engine los draft tokens aceptados y los draft tokens propuestos por solicitud y divide el primero por el segundo para obtener la aceptación.
4. Por debajo de ~0.55 en concurrencia de producción, apaga la especulación o entrena un head específico de dominio.
5. Confirma que la latencia inter-token de cola no empeoró, porque un draft rechazado cuesta una verify y un re-roll.

### Mezcla de tráfico

Un head entrenado en chat general rinde 0.6 a 0.8 allí y cae a 0.4 a 0.6 en tráfico médico, legal o de código. Pondera la aceptación por parte de tráfico antes de decidir, y mide cada slice por su cuenta; un número combinado puede esconder un slice donde la especulación es neta negativa. El ejercicio del capstone pide exactamente esto para una mezcla de 70 por ciento chat y 30 por ciento código con aceptaciones de 0.7 y 0.4.

### Operarlo

La aceptación deriva cuando el target cambia de versión y el draft no, así que alerta sobre ella por slice, y mantén un mecanismo alternativo sin draft o de n-gram para los slices donde el head deja de rendir.

## Seguimientos

- **Nivel 3:** El tráfico es 70 por ciento chat con aceptación 0.7 y 30 por ciento código con 0.4. ¿Cómo decides? Esperado: pondera por parte de tráfico, luego comprueba cada slice contra el piso; el código es el único que está bajo él, así que dirige el código a decodificación simple o entrena un head de código.
- **Nivel 4:** El target recibe una nueva versión el próximo trimestre. ¿Qué le pasa a cada opción? Esperado: los módulos incorporados se mueven con el modelo; el head post-hoc debe reentrenarse contra el nuevo target; el modelo pequeño deriva más; alerta sobre la aceptación por versión.
- **Nivel 4:** ¿Qué lee un head de hidden-state en la generación actual? Esperado: características de varias capas del target, no solo la última, que es parte de por qué la aceptación subió.
- **Nivel 4:** ¿Dónde sigue ganando la opción del modelo pequeño? Esperado: un prototipo sin presupuesto de entrenamiento, o un despliegue en CPU donde el engine solo trae la ruta de draft simple.

## Respuestas equivocadas

- "Usa siempre el draft de hidden-state más reciente; es estrictamente el mejor." Necesita entrenamiento contra tu target y su aceptación en tráfico de dominio puede caer a 0.4; los módulos incorporados te dan un draft y un mejor modelo si eres dueño del pre-entrenamiento.
- "Incorpora los módulos después con un fine-tune." Son una elección de pre-entrenamiento; a un modelo denso existente se le da un head post-hoc en su lugar.
- "Escoge por la ganancia en un benchmark público." La aceptación depende de tu tráfico; el criterio se mide en tu propia mezcla con tu concurrencia.

## Enseñado en

La [lección de multi-token prediction](../../../phases/10-llms-from-scratch/18-multi-token-prediction/) y la [lección de EAGLE-3](../../../phases/10-llms-from-scratch/15-speculative-decoding-eagle3/) dan las dos opciones entrenadas y sus costos, la [lección de producción de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/) fija el criterio de medición, y el [capstone del servidor de speculative decoding](../../../phases/19-capstone-projects/14-speculative-decoding-server/) cubre deriva y fallback.