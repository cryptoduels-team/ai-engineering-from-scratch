---
id: eval-pipeline-take-home
title: Build an offline eval pipeline for a small model
card: evaluation
kind: take-home
level: 4
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [take-home]
tags: [eval-pipeline, perplexity, exact-match, token-f1, mock-judge]
minutes: 60
lessons: [phases/19-capstone-projects/41-eval-pipeline, phases/11-llm-engineering/10-evaluation, phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/regression-gate-ci, evaluation/perplexity-padding-and-shift, evaluation/exact-match-vs-token-f1]
updated: 2026-11-03
---

Take-home. Te damos un modelo pequeño instruction tuned, un corpus held-out, un set de prompts fácticos cortos con respuestas gold, un set de prompts de forma abierta con respuestas de referencia, y sin acceso a red. Construye un pipeline de evaluación que reporte más de un número y explique su agregado, y describe cómo correría en CI una vez que haya red y un modelo judge. ¿Qué entregas, y qué dejas fuera a propósito?

## Respuesta corta

Entrega un archivo runnable con cuatro evals: perplexity held-out con contabilidad honesta de tokens, exact match normalizado sobre el set fáctico, token F1 sobre el set abierto, y un mock judge determinista en una escala de 1 a 5 con la misma interfaz que tendrá un evaluador real. Reporta cada número por eval, un agregado ponderado con los pesos en una configuración, y registros por ejemplo para diagnóstico. Deja fuera el evaluador real, los intervalos del agregado y todo lo que necesite red, y dilo en el readme.

## Respuesta completa

### Los cuatro evals

Cada eval cubre una dimensión que las demás pierden. La perplexity dice si el modelo encaja con el lenguaje en absoluto. El exact match dice si produce la cadena gold en respuestas cortas. El token F1 perdona la paráfrasis en respuestas abiertas. El evaluador puntúa calidad que las métricas de cadena no ven. Cada uno es una función del modelo y un dataset hacia un resultado con la métrica, los detalles por ejemplo y un nombre.

### Los detalles que revisa un revisor

- **Perplexity.** Suma la pérdida sobre las posiciones de objetivo reales, excluye los objetivos pad del denominador, desplaza los objetivos en uno, y divide una vez al final.
- **Normalización.** Minúsculas, strip, colapsa espacios en blanco, quita la puntuación terminal final cuando los lados solo difieren en ella. El token F1 es uno cuando ambos lados están vacíos y cero cuando solo uno lo está.
- **Mock judge.** Un 5 cuando las cadenas normalizadas coinciden, un 4 con token F1 de al menos 0.8, un 3 entre 0.5 y 0.8, un 2 entre 0.2 y 0.5, un 1 en otro caso, con una razón de una línea. No es un evaluador. Fija la interfaz para que un modelo real sea un swap de una función.

### El agregado

Normaliza cada eval al rango unitario: perplexity como uno entre uno más el registro de la perplexity, exact match y F1 como están, el evaluador dividido entre 5. Los pesos por defecto son 0.2, 0.3, 0.3 y 0.2. Ponlos en una configuración e imprímelos en el reporte, porque la elección es una decisión de producto, no un hecho. Escribe el reporte con keys JSON estables y una tabla para el terminal.

### La historia de CI

Cuando exista una red, cambia el mock judge por uno real y calíbralo contra al menos 50 casos etiquetados a mano, con una correlación de Spearman de 0.7 o más, antes de que sus scores gateen algo. Crece la suite a unos 200 casos, compara dos ejecuciones con intervalos Wilson y bootstrap, bloquea sobre una regresión más allá de 0.3 en cualquier criterio, dispara sobre rutas de prompt y modelo, y sube el reporte como artifact.

### Qué dejar fuera y por qué

El evaluador real, porque no hay red ni etiquetas humanas para calibrarlo. Intervalos en el agregado, porque los pesos lo hacen un número de producto; pon intervalos en los componentes. Chequeos de contaminación, porque el corpus de entrenamiento no está provisto. Di cada omisión en el readme.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué mantener un mock judge en la entrega en absoluto? Esperado: fija la interfaz y el camino de agregación para que el evaluador real sea un swap de una función, y mantiene el bucle runnable offline.
- **Nivel 3:** ¿Por qué la media ponderada es una decisión de producto? Esperado: los pesos codifican lo que el producto valora; el pipeline los expone en config y reporta cada componente para que un revisor vea lo que el agregado esconde.
- **Nivel 4:** ¿Cuál es lo primero que agregas cuando aparece una red? Esperado: un evaluador real detrás de la misma función, luego una ejecución de calibración contra etiquetas a mano antes de que ninguno de sus scores gatee algo.

## Respuestas equivocadas

- "Un número de precisión es la entrega." Una métrica única nunca describe un modelo; el brief pide varias y una explicación del agregado.
- "Sáltate la perplexity, no es una métrica de tarea." Es la comprobación más barata de que el modelo encaja con el lenguaje en absoluto, y la contabilidad equivocada allí es lo que busca un revisor.
- "Fija los pesos en el código duro." Los pesos son la decisión de producto; expónlos e imprímelos junto a los números.

## Enseñado en

El [capstone del pipeline de eval](../../../phases/19-capstone-projects/41-eval-pipeline/) construye los cuatro evals y el agregador, la [lección de evaluación y testing](../../../phases/11-llm-engineering/10-evaluation/) agrega la puerta de CI, y la [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) da las reglas de calibración del judge.