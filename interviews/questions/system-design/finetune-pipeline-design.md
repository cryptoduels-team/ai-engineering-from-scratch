---
id: finetune-pipeline-design
title: One command from raw data to a served tuned model
card: system-design
kind: design
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design]
tags: [fine-tuning, sft, dpo, quantization, speculative-decoding]
minutes: 25
lessons: [phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline, phases/10-llms-from-scratch/13-building-complete-llm-pipeline]
manuals: []
practice: []
cheatsheet: [lora-fine-tuning, rlhf-dpo, llm-pipeline-capstone]
related: [system-design/eval-platform-ship-gate, system-design/pipeline-rollback-plan, system-design/classifier-head-swap-choice]
updated: 2026-11-03
---

Un equipo quiere adaptar un modelo abierto de la clase 8B a su propio dominio y servirlo a un costo medible por millón de tokens. Diseña el pipeline para que un comando lo corra end to end: las etapas, el hardware por etapa, la higiene de datos, las ablations que exiges, las mediciones de serving, y lo que el release debe incluir.

## Respuesta corta

Cinco etapas, cada una con un archivo de configuración en version control: preparación de datos con deduplicación, un filtro de calidad, limpieza de datos personales y un chequeo de contaminación contra los conjuntos de eval; fine-tuning supervisado por 2-3 épocas en 8xH100 con una schedule coseno y secuencias empaquetadas; una época de ajuste por preferencia en 4xH100 con un beta barrido; cuantización en tres formatos; y serving con draft heads de especulación y autoscaling sobre la espera de cola. El entregable es una tabla de ablation de base, solo SFT, SFT más DPO y SFT más GRPO en los benchmarks de la tarea, números de serving en batch 1, 8 y 32 con la tasa de aceptación del draft y costo por millón de tokens, una tasa de paso de seguridad, y una model card con seeds, configs y hashes de commit.

## Respuesta completa

### Etapas y hardware

| Etapa | Qué | Hardware en el capstone |
|---|---|---|
| Datos | Deduplicar, filtrar calidad, limpiar datos personales, dividir con una semilla | CPU |
| Chequeo de contaminación | Hashing de casi-duplicados de cada split de validación contra los conjuntos de prueba públicos; rechazar solapamiento | CPU |
| SFT | Optimizador sharded, kernels de atención rápidos, secuencias empaquetadas, 2-3 épocas | 8xH100 |
| Ajuste por preferencia | Una época de DPO sobre pares, o GRPO con un reward verificable; barrer beta | 4xH100 |
| Cuantizar | Tres formatos para flexibilidad de despliegue; registrar tamaño y throughput | Una GPU |
| Servir | Draft heads para especulación, autoscaling sobre espera de cola | GPUs de serving |
| Eval y card | Matriz de benchmarks, eval de seguridad, model card | CPU más GPU de eval |

En la ejecución de ejemplo del capstone la etapa de datos conserva 280k de 300k ejemplos, SFT toma 6h12m y mueve la pérdida de validación de 1.42 a 1.03, DPO corre 1h40m con un beta de 0.08, los pesos cuantizados pesan 4.6 GB, y serving muestra una tasa de aceptación del draft de 0.74 con un p99 de 126ms en un lote de 8.

### La calidad de los datos como criterio de aceptación

El chequeo de contaminación corre antes del entrenamiento y falla el pipeline en solapamiento. El ejercicio del capstone filtra una pequeña parte de respuestas de prueba al entrenamiento y observa un salto de benchmark irreal; el chequeo es lo que hace creíble el delta de eval. La lección del pipeline agrega el mecanismo: un manifest con un hash de entrada y salida por etapa, de modo que la etapa de SFT rechaza datos que no coincidan con el hash que el chequeo de contaminación aprobó.

### Las ablations son el entregable

La pregunta que responde el pipeline no es si el modelo mejoró sino qué etapa pagó por ello. Corre la matriz de eval en la base, en solo SFT, en SFT más DPO y en SFT más GRPO. El ejemplo reporta ganancias de +3.2 en un benchmark y +0.41 en otro después de la ejecución completa. Sin la ablation, una regresión del ajuste por preferencia se esconde detrás de la ganancia del SFT.

### Mediciones de serving

Tokens por segundo en batch sizes 1, 8 y 32, la tasa de aceptación de los draft heads, y el costo por cada millón de tokens contra una alternativa hospedada en calidad emparejada. Aceptación medida sobre los datos del dominio, no chat genérico, porque los draft heads fueron entrenados para el dominio y el presupuesto de latencia depende de ello.

### El lanzamiento

Una model card con las fuentes de datos y licencias, los configs de entrenamiento, la matriz de eval, la tasa de paso de seguridad, una sección de reproducibilidad con seeds y hashes de commit, y los deltas de cuantización. Un comando vuelve a correr el pipeline con seeds idénticas; la rúbrica pondera la reproducibilidad y la higiene de datos tan pesadamente como la ganancia de eval.

## Seguimientos

- **Nivel 3:** ¿Por qué el ajuste por preferencia necesita menos GPUs que SFT? Esperado: corre una época sobre un conjunto de pares mucho más pequeño, y el capstone lo dimensiona a la mitad del hardware de SFT.
- **Nivel 3:** ¿Qué etapa se vuelve a correr cuando la eval de seguridad falla en el modelo cuantizado? Esperado: solo cuantización y serving; el rollback de la lección del pipeline invalida la etapa fallida y sus descendientes.
- **Nivel 4:** La tasa de aceptación en tráfico de dominio está muy por debajo del número de datos de chat genérico. ¿Qué le hace a eso al diseño? Esperado: el presupuesto de latencia se fijó con el número equivocado; reentrena los draft heads con datos de dominio o dimensiona serving sin la ganancia de especulación.
- **Nivel 4:** Un modelo más pequeño con un adaptador de bajo rango iguala la calidad a un décimo de la memoria. ¿Cómo cambia el pipeline? Esperado: la etapa de SFT intercambia a entrenamiento de adaptador con los mismos datos y gates de eval, y las etapas de cuantización y serving consumen los pesos fusionados sin cambios.

## Respuestas equivocadas

- "Sáltate el chequeo de contaminación; los datos son internos." Los datos internos copian texto público todo el tiempo, y un conjunto de prueba filtrado hace que toda la tabla de eval pierda sentido.
- "Reporta el modelo final contra la base y termina." Sin la ablation por etapa nadie sabe si el ajuste por preferencia ayudó o perjudicó.
- "Mide serving solo en batch uno." El rendimiento y el costo por millón de tokens vienen del decoding batched; batch uno mide latencia, no economía.

## Enseñado en

El [capstone de fine-tuning end to end](../../../phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline/) da las cinco etapas, el hardware, la corrida de ejemplo y la rúbrica, y la [lección del pipeline LLM completo](../../../phases/10-llms-from-scratch/13-building-complete-llm-pipeline/) da el manifest, la cadena de hashes y el conjunto de rollback.