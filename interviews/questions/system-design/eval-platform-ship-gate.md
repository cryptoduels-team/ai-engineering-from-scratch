---
id: eval-platform-ship-gate
title: Design the gate that decides whether a model ships
card: system-design
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [eval-gate, manifest, regression, contamination, reproducibility]
minutes: 20
lessons: [phases/10-llms-from-scratch/13-building-complete-llm-pipeline]
manuals: []
practice: []
cheatsheet: [llm-pipeline-capstone, llm-evaluation]
related: [system-design/pipeline-rollback-plan, system-design/finetune-pipeline-design, system-design/rag-service-company-docs]
updated: 2026-11-03
---

Un equipo entrena y alinea modelos en un pipeline multi-etapa y lanza el resultado a serving. Diseña la plataforma de evaluación que decide si un artefacto es lanzable: qué lee, qué es un gate, qué dos gates atrapan la mayoría de los desastres, cómo maneja un gate fallido, y cómo un tercero reproduce una decisión.

## Respuesta corta

La plataforma lee un manifest que describe la ejecución completamente, con una semilla, una revisión de código, y un hash de entrada y salida por cada etapa, y evalúa gates numéricos que se escribieron antes de que la ejecución empezara. Un gate de regresión sostiene al modelo nuevo contra el anterior en benchmarks core y atrapa bugs de entrenamiento; un gate de presupuesto KL plafona qué tan lejos derivó la política alineada respecto de su referencia y atrapa un alineamiento sobre cocinado. Un gate fallido retiene la ejecución para un revisor nombrado cuyo override se registra en el manifest, y cualquiera puede reproducir la decisión porque el reporte de eval está direccionado por contenido y el hash de los datos de eval es parte de él.

## Respuesta completa

### Qué lee la plataforma

El manifest es el único archivo que describe la ejecución lo suficientemente bien como para reproducirla: versión del pipeline, seed, revisión de código, y por etapa una receta, un hash de entrada, un hash de salida, wall clock y costo. El hash de salida de una etapa es el hash de entrada de la siguiente, así que un artefacto corrupto o intercambiado detiene el pipeline antes de cualquier evaluación. Los artefactos son tipados: un reporte de eval porta puntajes de benchmark, diffs de regresión y el hash de los datos de eval, de modo que un reporte no puede confundirse con un checkpoint ni adjuntarse al modelo equivocado.

### Gates

Cada gate es un umbral numérico escrito antes de que empiece el entrenamiento, por ejemplo un benchmark core al menos la línea base más 0.5, un benchmark de código al menos la línea base más 1.0, un benchmark de veracidad sin caída, una tasa de rechazo de seguridad a lo más 0.05, un KL desde la referencia a lo más 25.0, y un costo total a lo más 50000. Nada de gates de "se ve bien" ni aprobaciones subjetivas. Si todos los gates pasan el artefacto se marca lanzable; si alguno falla la ejecución se retiene.

### Los dos gates que más importan

- Regresión: el modelo nuevo debe ser al menos tan bueno como el anterior en el conjunto core. Esto atrapa bugs de entrenamiento, mezclas malas de datos y tokenizers rotos.
- Presupuesto KL: la política alineada no debe derivar más de una cantidad fijada desde su referencia. Esto atrapa un alineamiento que sobrecocinó el modelo hacia una conducta estrecha.

Todo pipeline de producción tiene ambos.

### Contaminación

Un gate que compara el hash de los datos de eval contra los shards de entrenamiento por match exacto o solapamiento de n-gramas largos, y falla cuando el solapamiento pasa una pequeña fracción, mantiene honesta una ganancia de benchmark. El ejercicio de la lección del pipeline fija esa fracción en 0.1% con match de 13-gramas.

### Retenciones, overrides y reproducción

Una ejecución retenida es un punto de decisión, no una falla. Un revisor nombrado aprueba el rollback o sobreescribe, y el override se escribe en el manifest con el nombre. La reproducción funciona porque el manifest, el reporte de eval direccionado por contenido y el hash de los datos de eval identifican los inputs exactos; un compañero en otro continente corre el gate contra los mismos hashes y debe obtener el mismo veredicto. Reproducible no es determinista: los pesos pueden diferir a nivel de redondeo pequeño entre corridas, así que la reproducción comprueba hashes y métricas de titular, no tensores idénticos bit a bit.

### Dónde se enchufa la plataforma

El gate corre después de la evaluación y después de la cuantización, porque los pesos cuantizados deben pasar los mismos umbrales que el modelo completo. Los tres comandos son plan, run y gate; plan es gratis y atrapa umbrales faltantes y hashes viejos antes de que se gaste cómputo alguno.

## Seguimientos

- **Nivel 3:** ¿Por qué los umbrales deben escribirse antes de la ejecución? Esperado: un umbral elegido después de ver los puntajes se mueve para aprobar el modelo; un gate solo es un gate si puede fallar.
- **Nivel 3:** Un cambio al conjunto de eval ¿invalida qué? Esperado: solo la decisión de lanzamiento; el hash de los datos de eval cambia, el reporte se recomputa, y los artefactos de entrenamiento siguen válidos.
- **Nivel 4:** El modelo cuantizado pasa todos los gates salvo la tasa de rechazo de seguridad, que subió ligeramente. ¿Qué lanzas? Esperado: nada sin un override registrado; el gate existe para el artefacto de serving, y la receta de la lección mantiene las evals de seguridad en una cuantización de mayor precisión donde los deltas importan.
- **Nivel 4:** ¿Cómo detiene la plataforma que un modelo entrenado por la etapa equivocada llegue al gate? Esperado: artefactos tipados y firmas de etapa tipadas, de modo que un checkpoint de ajuste por preferencia no pueda alimentarse en la ruta supervisada y el desajuste falla en tiempo de plan.

## Respuestas equivocadas

- "Que un revisor mire muestras y firme." Las aprobaciones subjetivas no son gates; un gate es un número que puede fallar, y el rol del revisor es el override registrado.
- "Vuelve a correr el entrenamiento para confirmar un resultado." Pre-entrenar cuesta semanas; la reproducción comprueba hashes y métricas contra el manifest en su lugar.
- "Un benchmark basta si es el correcto." El conjunto de regresión y el presupuesto KL atrapan fallas distintas, y un gate de seguridad atrapa una tercera.

## Enseñado en

La [lección del pipeline LLM completo](../../../phases/10-llms-from-scratch/13-building-complete-llm-pipeline/) define el manifest, los artefactos tipados, el eval gate y las reglas de override y reproducción.