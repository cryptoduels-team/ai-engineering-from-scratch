---
id: pipeline-rollback-plan
title: Write the rollback plan before the training run starts
card: system-design
kind: tradeoff
level: 4
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [rollback, manifest, content-addressed, reproducibility]
minutes: 20
lessons: [phases/10-llms-from-scratch/13-building-complete-llm-pipeline]
manuals: []
practice: []
cheatsheet: [llm-pipeline-capstone]
related: [system-design/eval-platform-ship-gate, system-design/finetune-pipeline-design]
updated: 2026-11-03
---

Un pipeline de entrenamiento de doce etapas corre desde el tokenizador hasta el servidor de inferencia, y la etapa de pre-entrenamiento cuesta semanas y millones de dólares. Antes de que empiece la ejecución debes escribir qué pasa cuando cada etapa falla. Traza el plan, explica cómo el orquestador computa qué volver a correr, y di qué puede y qué no puede prometer "reproducir la corrida".

## Respuesta corta

Ordena las etapas por el costo de volver a correrlas: tokenizer, evaluación, cuantización y el servidor son baratos y se re-corren en horas, el ajuste supervisado y el alineamiento toman días, así que se conserva el checkpoint base y solo se re-corren esas etapas, y el pre-entrenamiento toma semanas y un presupuesto en los millones, así que el plan es el último checkpoint bueno más las etapas downstream revisadas. El conjunto de re-ejecución sale del grafo de dependencias tipado y hasheado: invalida la etapa fallida y todo descendiente. Una reproducción promete el mismo código, receta y hashes de datos fuente y las mismas métricas de titular, no pesos idénticos bit a bit ni los mismos hashes de salida.

## Respuesta completa

### Tres clases de costo

| Clase | Etapas | Plan en falla |
|---|---|---|
| Barata, horas | Tokenizer, eval, cuantización, servidor de inferencia | Re-correr |
| Media, días | SFT, DPO, refinamiento constitucional | Conservar el modelo base, re-correr el alineamiento |
| Cara, semanas y millones | Pre-entrenamiento | Último checkpoint bueno más las etapas downstream revisadas |

Escribir esto antes de la ejecución significa que nadie improvisa a las cuatro de la mañana con un equipo agotado.

### Cómo se computa el conjunto de re-ejecución

Cada etapa tiene inputs y outputs tipados, y el hash de salida de una etapa es el hash de entrada de la siguiente. Una falla en la etapa de SFT la invalida a ella y a todo descendiente: el reward model, la política DPO, la política refinada, el reporte de eval, los pesos cuantizados y el servidor, que son las etapas seis a doce. Una falla en cuantización invalida solo cuantización y el servidor. El orquestador lee el grafo desde el manifest, así que el conjunto de rollback se computa, no se recuerda. Un cambio al tokenizador invalida todo downstream; un cambio al conjunto de eval invalida solo la decisión de lanzamiento.

### Por qué los hashes lo hacen seguro

Los artefactos viven en un almacén inmutable direccionado por hash de contenido, nunca por un nombre como latest. Un re-ejecución parcial comprueba si cada output esperado ya existe en el hash correcto y salta la etapa si existe. Así también un rollback parcial ahorra la mayor parte del wall clock: las etapas uno a ocho quedan en caché mientras las nueve a doce se re-corren. El ejercicio de la lección del pipeline mide exactamente ese ahorro.

### Qué significa reproducir

Reproducible: el mismo manifest, código e infraestructura dan un checkpoint con métricas downstream equivalentes. Determinista: salida idéntica bit a bit. El orden de reduce distribuido, la nondeterminismo de kernels y el redondeo de precisión mixta hacen que el entrenamiento moderno sea reproducible pero no determinista; los pesos difieren a un nivel alrededor de 1e-5 entre corridas mientras las métricas no se mueven. La cura es registrar el hash de entrada, el hash de salida y las métricas de titular por etapa. Si el código, la receta, los hashes de datos fuente y las métricas de titular coinciden, la ejecución está reproducida aunque un artefacto de pesos y los hashes de entrada posteriores obtengan valores nuevos, y un diff a nivel de bit es la herramienta de debugging equivocada. La regla de la lección de que el hash de entrada, el hash de salida y las métricas coinciden todas se sostiene en completo para las etapas con salida determinista, como el tokenizador y los datos de eval; para un artefacto de pesos, que no puede ser idéntico bit a bit, las métricas llevan el chequeo.

### Presupuesto como parte del plan

La estimación de costo pre-corrida usa seis por parámetros por tokens para el cómputo de entrenamiento, dividido entre throughput y utilización pico, a la tarifa de alquiler. Si la estimación excede el gate de costo el pipeline se niega a empezar. Después de cada etapa se re-chequea el presupuesto restante, de modo que un exceso en una etapa cambia el gate de la siguiente en vez de descubrirse cuando el dinero se acabó.

## Seguimientos

- **Nivel 3:** ¿Por qué no nombrar artefactos por cadena de versión? Esperado: dos artefactos pueden compartir un nombre y diferir en contenido; el hash es la identidad, y un nombre como latest es una trampa.
- **Nivel 4:** El reward model y la política DPO dependen ambos del checkpoint de SFT. ¿Qué puede correr en paralelo y qué debe esperar? Esperado: los dos pueden correr juntos después de SFT; la política refinada espera a ambos, y su hash de entrada debe ser una combinación determinista de ambas salidas.
- **Nivel 4:** Se descubre un checkpoint corrupto después de que terminó el alineamiento. ¿Qué plan aplica? Esperado: la clase cara; toma el último checkpoint bueno de pre-entrenamiento y re-corre las etapas media y barata, nunca el pre-entrenamiento completo.
- **Nivel 4:** Un compañero reporta que su reproducción tiene pesos distintos. ¿Está rota la ejecución? Esperado: no por sí sola; compara el código, la receta, los hashes de datos fuente y las métricas de titular, y solo una discrepancia ahí significa que la ejecución no está reproducida.

## Respuestas equivocadas

- "Vuelve a correr desde el inicio por seguridad." La etapa cara cuesta semanas; el grafo tipado te dice exactamente qué etapas son inválidas.
- "Conserva el archivo de checkpoint latest y sobreescribe cada paso." Un nombre mutable no se puede verificar ni reproducir; el direccionamiento por contenido es lo que hace confiable el conjunto de rollback.
- "Si los pesos no son idénticos bit a bit, el pipeline no es reproducible." El entrenamiento distribuido no es determinista; la reproducibilidad se define sobre el código, la receta, los hashes de datos fuente y las métricas.

## Enseñado en

La [lección del pipeline LLM completo](../../../phases/10-llms-from-scratch/13-building-complete-llm-pipeline/) da las tres clases de costo, la regla de descendientes, el almacén direccionado por contenido y la distinción entre reproducible y determinista.