---
id: mobile-ui-agent-vlm
title: Design a VLM for an on-device UI agent
card: multimodal
kind: design
level: 4
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [system-design]
tags: [vlm-design, ui-agent, resolution, grounding]
minutes: 20
lessons: [phases/12-multimodal-ai/07-open-weight-vlm-recipes, phases/04-computer-vision/25-vision-language-models, phases/12-multimodal-ai/05-llava-visual-instruction-tuning]
manuals: []
practice: []
cheatsheet: [vlm-model-families, vlm-architectures]
related: [multimodal/which-knob-first, multimodal/spatial-reasoning-limit]
updated: 2026-11-03
---

Diseña un modelo vision-language para un asistente móvil on-device que lee la pantalla del teléfono y toca, escribe y hace scroll. Mantén el language model en unos 2B de parámetros. Elige el codificador, el bridge, el plan de resolución y el mix de datos, justifica cada elección con la evidencia de ablación, y nombra la capacidad contra la que te resguardarías de sobre-prometer.

## Respuesta corta

Encoder: el codificador contrastivo más fuerte a resolución nativa, con las características de un encoder auto-supervisado concatenadas para una señal espacial densa, porque el codificador explica cerca del 20 por ciento de la varianza y las características auto-supervisadas lideran las pruebas centradas en visión. Bridge: un MLP de dos capas, ya que el connector explica cerca del 5 por ciento, con características de varias profundidades del codificador apiladas para que la posición fina llegue al language model. Resolución: una rampa de baja a alta, con resolución dinámica hasta unos 1280 píxeles en el lado largo, porque las pantallas son densas en texto y la lectura gana más con píxeles. Datos: descripciones densas escritas por humanos de pantallas más trazas de acciones con grounding, no captions destilados; y protege la promesa en relaciones espaciales, donde los modelos generales sacan 50 a 60 por ciento y el agente debe acertar el elemento correcto siempre.

## Respuesta completa

### Restricciones primero

Un language model de 2B fija un techo de razonamiento bajo: un language model más grande añade puntos en benchmarks de razonamiento, y este diseño no puede hacerlo crecer. Así que todos los demás ejes deben cargar más, y la tarea debe encuadrarse como percepción más acciones cortas, no razonamiento largo.

### Encoder

| Elección | Por qué |
|---|---|
| El codificador contrastivo fuerte a resolución nativa | añade 3 o más puntos sobre el común en las ablaciones; la resolución nativa mantiene el texto de pantalla legible |
| Features auto-supervisadas concatenadas | lideran los benchmarks centrados en visión por 5 a 7 puntos sobre el contrastivo; el grounding de UI es centrado en visión |
| Features de varias profundidades del codificador | las capas profundas llevan semántica y las superficiales llevan posición fina; apilar ambas tensa el grounding, que un agente que toca necesita |

### Bridge

Un MLP de dos capas. El connector explica cerca del 5 por ciento de la varianza a un conteo de tokens fijo, y el MLP es el más simple de reentrenar cuando cambia el codificador o el language model. El conteo de tokens es la perilla que importa: las pantallas son documentos, así que presupuesta hacia el extremo superior del punto óptimo de 576 a 1024, y por encima para pantallas densas.

### Schedule de resolución

Empieza bajo y sube en rampa. Un entrenamiento plano a baja resolución se estanca; una rampa entrena más rápido y termina más alto. La resolución dinámica con un mínimo de 256 y un máximo cerca de 1280 píxeles en el lado largo maneja el rango de densidades de pantalla, y las ganancias de lectura de documentos de 3 a 5 puntos del splitting aplican a pantallas.

### Mix de datos

- Descripciones densas escritas por humanos de pantallas: qué hay en la pantalla, dónde, y qué es interactivo. Los captions densos escritos por humanos ganan a la destilación en todo en la comparación de referencia.
- Trazas de acciones con grounding: screenshot, instrucción, el elemento y la acción, con coordenadas. El benchmark de agente visual que lideran los modelos frontier tiene esta forma.
- Datos de instrucciones específicos de tarea para las familias de apps a las que haces deploy.
- Datos sintéticos solo donde una descripción humana los ancla, filtrados por grounding.

### La capacidad a proteger

Relaciones espaciales. Los modelos generales sacan 50 a 60 por ciento en arriba, abajo, izquierda, derecha y conteo, y un agente que toca el elemento equivocado falla la tarea. Construye el eval con pantallas reales con las preguntas exactas de selección de elemento, mídelo antes de cualquier promesa, y mantén un paso de verificación en el bucle del agente: lee la pantalla de vuelta después de la acción y revisa el estado.

### Serving en el dispositivo

Un language model de 2B y un encoder fuerte a alta resolución aún necesitan el presupuesto de tokens visuales contado por pantalla; mide la latencia por paso a tu resolución antes de fijar el schedule.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué apilar capas superficiales y profundas del codificador para un agente y no para un captioner? Esperado: un captioner necesita semántica; un agente necesita dónde exactamente, que llevan las capas superficiales y la última capa difumina.
- **Nivel 4:** El language model está fijo en 2B. ¿Sobre qué eje te apoyas más fuerte, y cuál es su límite? Esperado: resolución y conteo de tokens, porque las pantallas son densas en texto; el límite es la latencia por paso en el dispositivo, que fija el conteo de tokens.
- **Nivel 4:** ¿Cómo haces que el agente sea robusto a equivocarse sobre un elemento? Esperado: una lectura de vuelta después de cada acción que compara la nueva pantalla con el estado esperado, y una parada cuando no coinciden; la confianza del propio modelo no es una señal segura.
- **Nivel 4:** ¿Qué no te dice la evidencia de ablación sobre este diseño? Esperado: viene de benchmarks generales en GPUs de datacenter; la latencia en el dispositivo, el dominio de UI y el formato de acción necesitan tu propia ablación, un eje por ejecución.

## Respuestas incorrectas

- "Usa un bridge basado en queries para ahorrar tokens en el dispositivo." Limita los tokens a un conteo demasiado bajo para texto denso de pantalla, y las ablaciones sitúan 64 tokens como demasiado pocos para leer; gasta tokens aquí y ahorra en otro lado.
- "Genera las descripciones de pantalla con un modelo propietario fuerte." Las descripciones destiladas heredan alucinaciones, y un agente que toca un elemento alucinado falla; las descripciones densas escritas por humanos ganaron la comparación de referencia.
- "Un modelo de 2B con un encoder excelente iguala a un agente de 70B." El language model fija el techo de razonamiento; encuadra la tarea como percepción más acciones cortas y verifica cada paso, en vez de prometer razonamiento largo.

## Enseñado en

La [lección de recetas open-weight](../../../phases/12-multimodal-ai/07-open-weight-vlm-recipes/) suministra la evidencia de ablación para cada eje y fija este ejercicio, y la [lección de vision-language models](../../../phases/04-computer-vision/25-vision-language-models/) cubre features multi-nivel, agentes visuales y el límite de razonamiento espacial.