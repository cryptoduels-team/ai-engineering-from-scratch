---
id: mtp-sequential-vs-parallel
title: Which multi-token design gives a free draft
card: tokenization-decoding
kind: concept
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, design-review]
tags: [multi-token-prediction, speculative-decoding, pretraining, causal-chain, shared-head]
minutes: 10
lessons: [phases/10-llms-from-scratch/18-multi-token-prediction]
manuals: []
practice: []
cheatsheet: [speculative-decoding]
related: [tokenization-decoding/hidden-state-drafts]
updated: 2026-11-03
---

Un equipo de pre-entrenamiento quiere supervisar cada posición en más de un token hacia adelante. Un diseño pone varias cabezas de salida independientes en el backbone. Otro encadena módulos pequeños, uno por profundidad extra. ¿Qué diseño te da un draft de speculative usable en inferencia, y qué cuesta durante el entrenamiento?

## Respuesta corta

El diseño encadenado. El módulo k toma el estado oculto de la profundidad anterior y el embedding del siguiente token real, corre su propio bloque transformer pequeño y reutiliza el embedding compartido y la cabeza de salida compartida, así que su predicción del token en t más k más 1 está condicionada al token en t más k, que es la misma cadena causal que sigue un decodificador y le permite al módulo proponer tokens en inferencia con aceptación en profundidad uno de 80 por ciento o más para ~1.8 veces el rendimiento. Las cabezas independientes leen todas el mismo estado oculto y no pueden condicionarse entre sí. El costo de entrenamiento es un pre-entrenamiento ~10 por ciento más lento y ~14 h al cuadrado de parámetros por módulo, con un peso de pérdida de 0.3 temprano y 0.1 después.

## Respuesta completa

### La receta secuencial

Para un prefijo hasta la posición i, la profundidad cero es el backbone principal, y la profundidad k se construye sobre la profundidad k menos 1:

```text
h_i^(k) = T_k( M_k · concat( RMSNorm(h_i^(k-1)), RMSNorm(E(t_{i+k})) ) )
logits_{i+k+1} = Out( h_i^(k) )
L_k = cross-entropy( logits_{i+k+1}, t_{i+k+1} )
L_MTP = (lambda / D) · sum over k of L_k
```

`E` es la tabla de embedding y `Out` es la cabeza de salida, ambas compartidas con el modelo principal. `M_k` combina el estado oculto previo y el embedding del siguiente token en un vector. `T_k` es un bloque transformer. La pérdida total es la pérdida principal de siguiente token más `L_MTP`, con lambda en 0.3 para el primer 10 por ciento del entrenamiento y 0.1 después.

### Por qué importa la cadena

Para predecir dos tokens adelante, el módulo uno ve cuál fue el siguiente token realmente. En inferencia le alimentas el token propuesto por el draft en su lugar, y él predice el que va después. Así funciona exactamente un draft de hidden-state, de modo que el módulo entrenado es una red de draft gratis. Las cabezas paralelas disparan desde un estado oculto, así que la cabeza dos no puede usar la respuesta de la cabeza uno. Un verifier aún puede comprobar sus conjeturas, pero se aceptan con menos frecuencia.

### La contabilidad

Por módulo: la proyección es `2 h^2`, el bloque son ~`12 h^2` para la atención y un MLP gateado, así que ~`14 h^2`. Con un tamaño oculto de 7168 y un módulo eso son ~720M en papel; la cifra publicada es 14B en un modelo principal de 671B, ~2 por ciento, porque el MLP del módulo hereda la estructura de expertos del modelo principal. El embedding y la cabeza no agregan nada, porque están compartidos.

### Qué obtienes

1. Una señal de entrenamiento más densa: cada estado oculto es supervisado en D más 1 objetivos, y el reporte muestra ganancias consistentes en evaluaciones de razonamiento, matemáticas y código.
2. Un draft en inferencia con 80 por ciento o más de aceptación en profundidad uno, para ~1.8 veces el rendimiento de generación, y el costo en tiempo de entrenamiento se paga de vuelta la primera vez que el modelo sirve.

### Contra un draft post-hoc

| | Draft de hidden-state post-hoc | Módulos incorporados |
|---|---|---|
| Cuándo se entrena | después del pre-entrenamiento | durante el pre-entrenamiento |
| Funciona con pesos existentes | sí | no, reentrenar |
| Parámetros del draft | una o dos capas | un bloque más una proyección |
| Aceptación | 0.88 a 0.92 | 0.80 y arriba en profundidad uno |
| Beneficio más allá de la velocidad | ninguno | señal de entrenamiento más densa |

Usa el diseño incorporado cuando controlas el pre-entrenamiento y el tamaño oculto es al menos 4096; a escala de 1B el costo extra lastima más de lo que ayuda. Usa el draft post-hoc cuando los pesos ya existen.

## Seguimientos

- **Nivel 3:** ¿Por qué compartir el embedding y la cabeza de salida con el modelo principal? Esperado: ningún parámetro extra, y el módulo predice en el mismo espacio de vocabulario que el backbone.
- **Nivel 3:** ¿Por qué el costo extra de parámetros publicado es mayor que la estimación de `14 h^2`? Esperado: el MLP del módulo tiene la misma estructura de expertos que el modelo principal, lo cual multiplica sus parámetros.
- **Nivel 4:** Con dos módulos, ¿qué toma el segundo como entrada? Esperado: el estado oculto del primer módulo y el embedding del token dos adelante, para predecir el token tres adelante.
- **Nivel 4:** Un equipo quiere agregar esto a un modelo denso existente fine-tuneando una cabeza nueva. ¿Tu respuesta? Esperado: el módulo no está entrenado y el backbone no fue moldeado por la pérdida extra; la posición de la lección es que necesita una ejecución de pre-entrenamiento, y un draft post-hoc es la herramienta correcta para pesos existentes.

## Respuestas equivocadas

- "La pérdida extra reemplaza la predicción de siguiente token." Se agrega a la pérdida principal con un peso pequeño; el objetivo principal se queda.
- "El módulo se puede atornillar a un modelo entrenado con un fine-tune rápido." El diseño es una elección de pre-entrenamiento; los pesos existentes reciben un draft post-hoc en su lugar.

## Enseñado en

La [lección de multi-token prediction](../../../phases/10-llms-from-scratch/18-multi-token-prediction/) da la receta secuencial, la pérdida, la contabilidad de parámetros y la comparación con drafts post-hoc.