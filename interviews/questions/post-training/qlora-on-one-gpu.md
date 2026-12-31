---
id: qlora-on-one-gpu
title: Fit a 7B fine-tune on a 24 GB GPU
card: post-training
kind: estimate
level: 2
roles: [applied-ai-engineer, inference-engineer]
rounds: [screen, system-design]
tags: [qlora, lora, gpu-memory, nf4, fine-tuning]
minutes: 10
lessons: [phases/11-llm-engineering/08-fine-tuning-lora]
manuals: []
practice: [lora-forward]
cheatsheet: [lora-fine-tuning, quantization]
related: [post-training/lora-parameter-count]
updated: 2026-11-03
---

Tienes una GPU con 24 GB de memoria y quieres hacer fine-tuning de un modelo de 7B con tus propios datos de instrucciones. Recórreme la memoria para un update completo, para LoRA y para QLoRA, y di qué hace que el último quepa.

## Respuesta corta

Un update completo de un modelo de 7B necesita unos 56 GB: los pesos en media precisión, los gradientes, y dos estados de optimizer por parámetro, todo en media precisión. LoRA conserva los pesos en media precisión pero entrena solo adapters pequeños, así que los gradientes y estados de optimizer se encogen y la ejecución toma unos 18 GB. QLoRA almacena la base congelada en 4-bit, unos 3.5 GB de pesos, y entrena los adapters en media precisión, así que la ejecución toma unos 6 GB y deja espacio para activaciones en una tarjeta de 24 GB.

## Respuesta completa

### La tabla de memoria

| Método | Pesos | Total de entrenamiento | Cabe en |
|---|---|---|---|
| Update completo, FP16 | 14 GB | unos 56 GB antes de activaciones, que dependen de la carga de trabajo | una GPU de datacenter de 80 GB |
| LoRA sobre base FP16 | 14 GB | unos 18 GB | una GPU de 40 GB |
| QLoRA, base 4-bit | 3.5 GB | unos 6 GB | una GPU de consumo de 24 GB |

Los 56 GB vienen de dos bytes por peso, dos bytes por gradiente, y dos estados de optimizer por parámetro; las activaciones se suman encima. Esta estimación mantiene los estados de optimizer en media precisión también. Adam estándar conserva sus estados en FP32, así que un update completo típico necesita más memoria que esto, no menos. Los adapters remueven los gradientes y los estados para cada peso congelado, que es la parte grande.

### Qué añade QLoRA

1. NF4. Un tipo de 4-bit cuyos 16 niveles se sitúan en los cuantiles de una distribución normal, lo que coincide con cómo se distribuyen los pesos y pierde menos que enteros de 4-bit uniformes.
2. Doble cuantización. Cada bloque de 64 pesos necesita una escala en FP32, unos 0.4 GB para un modelo de 7B; cuantizar las escalas a 8 bits baja eso a unos 0.1 GB.
3. Optimizers pageados. Los estados de optimizer se pagean a memoria de CPU cuando la GPU se queda sin ella, lo que troca algo de rendimiento por ningún crash por falta de memoria de los estados de optimizer. Las activaciones se quedan en la GPU, así que una secuencia larga aún puede quedarse sin memoria.

### Lo que cuesta en calidad

La tabla de la lección sitúa LoRA en rank 16 dentro de cerca de un punto de un update completo, QLoRA en rank 16 una fracción por detrás de eso, y QLoRA en rank 64 a la par del update completo en los benchmarks listados.

### Lo que cuesta en tiempo y dinero

En la tabla de costos de la lección, QLoRA en rank 16 sobre una tarjeta de consumo de 24 GB tomó unas 6 horas y unos 5 dólares para 50,000 ejemplos sobre tres épocas. El update completo tomó unas 8 horas en dos GPUs de datacenter de 80 GB y unos 32 dólares. Los kernels fusionados recortaron la ejecución de QLoRA a unas 2.5 horas.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué LoRA recorta la memoria de entrenamiento mucho más de lo que recorta la memoria de pesos? Esperado: los gradientes y los dos estados de optimizer existen solo para los parámetros del adapter, que son una fracción de un por ciento del modelo.
- **Nivel 2:** Los adapters entrenan en media precisión mientras la base es de 4-bit. ¿Dónde computa el forward pass? Esperado: los pesos de la base se descuantizan bloque por bloque al dtype de cómputo para cada producto de matrices, y la ruta del adapter corre en media precisión.
- **Nivel 3:** ¿Cuándo pagarías aun así por el update completo? Esperado: cuando la tarea necesite cambios que un update de bajo rango no puede expresar, cuando tengas los datos y las GPUs, o cuando el eval muestre una brecha que un rank más alto no cierra.
- **Nivel 3:** ¿Cómo sirves varios fine-tunes QLoRA desde una sola base? Esperado: mantén los adapters separados y cárgalos encima de una copia de la base; haz merge solo cuando envíes un modelo único especializado.

## Respuestas incorrectas

- "Cuantiza todo el modelo a 4-bit y hazle fine-tuning directo." Los gradientes y los estados de optimizer aún necesitan mayor precisión; la base se queda congelada en 4-bit, y solo los adapters entrenan.
- "QLoRA reduce la calidad a la mitad." La tabla de la lección muestra una pérdida de una fracción de punto en rank 16 y paridad en rank 64.
- "Carga la base en 8-bit con LoRA; es lo mismo." Los pesos de 8-bit toman el doble de memoria que NF4, y la doble cuantización y los optimizers pageados son lo que hace la cifra de 6 GB.

## Enseñado en

La [lección de LoRA](../../../phases/11-llm-engineering/08-fine-tuning-lora/) da las tablas de memoria y costo y explica NF4, doble cuantización y optimizers pageados.