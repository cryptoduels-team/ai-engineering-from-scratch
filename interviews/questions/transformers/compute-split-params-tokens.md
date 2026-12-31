---
id: compute-split-params-tokens
title: Split a fixed compute budget between size and tokens
card: transformers
kind: tradeoff
level: 4
roles: [inference-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [scaling-laws, compute-optimal, over-training, pretraining, inference-cost]
minutes: 15
lessons: [phases/07-transformers-deep-dive/13-scaling-laws]
manuals: []
practice: []
cheatsheet: [scaling-laws-pretraining]
related: [transformers/block-parameter-count]
updated: 2026-11-03
---

Lideras una corrida de pre-entrenamiento con un presupuesto de cómputo fijo. Un plan entrena un modelo de 175B parámetros sobre 300B tokens. Otro entrena un modelo mucho más pequeño sobre muchos más tokens. ¿Cuál escoges, cómo lo defiendes ante la dirección, y cuándo entrenarías a propósito más allá del punto que la ley de escala llama óptimo?

## Respuesta corta

El cómputo son unas 6 veces el conteo de parámetros por los tokens de entrenamiento, así que el presupuesto fija el producto y deja abierta la división. La división cómputo-óptima son unas 20 tokens por parámetro; el primer plan tiene unas 1.7 tokens por parámetro, lo que la lección llama diez veces sub-entrenado, y un modelo de 70B entrenado con 1.4T tokens le ganó a ese modelo de 175B en cada benchmark con 2.5 veces menos costo de inferencia. Si el modelo servirá gran volumen, pasa del óptimo a propósito: entrena más pequeño y más largo, porque el entrenamiento se paga una vez y la inferencia se paga para siempre.

## Respuesta completa

### La ley

```text
L(N, D) = A / N^alpha + B / D^beta + E
alpha unos 0.34, beta unos 0.28, E unos 1.69, A unos 406, B unos 411
```

N es el conteo de parámetros sin embedding, D los tokens de entrenamiento, E la pérdida irreducible del dato mismo. Minimiza L bajo `C = 6 N D` y las dos cantidades óptimas crecen con casi la raíz cuadrada del presupuesto:

```text
N_opt unos 0.22 * (C / 6)^0.5
D_opt unos 4.5  * (C / 6)^0.5
D_opt / N_opt unos 20
```

Los exponentes ajustados derivan lento, unos 0.45 para N y 0.55 para D con las constantes de arriba, así que la razón se mueve con el presupuesto; el código de la lección encuentra el óptimo por búsqueda en cuadrícula.

### Cómo se ven los dos planes

| Plan | N | D | Tokens por parámetro |
|---|---|---|---|
| Grande y corto | 175B | 300B | ~1.7 |
| Cómputo-óptimo | 70B | 1.4T | 20 |
| Optimizado para inferencia | 8B | 15T | 1,875 |

Las filas no comparten un presupuesto: la segunda y la tercera usan casi el doble del cómputo de la primera, así que comparan razones, no alternativas al mismo costo. La última fila es una familia de modelos de producción que entrenó un modelo pequeño noventa y cuatro veces más allá de la razón cómputo-óptima. Para un servicio que responde un trillón de tokens al mes, la inferencia domina el costo total, y un modelo que cabe en hardware de consumo con una fracción de la latencia gana aunque su pérdida de entrenamiento por FLOP de entrenamiento fuera peor. El rango de la lección para cargas dominadas por inferencia son 100 a 500 tokens por parámetro según el volumen de servicio.

### Cómo lo defiendes

1. Muestra el presupuesto como `6 N D` y los contornos de pérdida sobre N y D; el primer plan se sienta lejos del valle.
2. Muestra la factura de inferencia al volumen esperado para cada N; el ahorro del modelo pequeño se repite cada mes.
3. Muestra la brecha de pérdida que aceptas por sobre-entrenar, leída de la ley en el N y D escogidos.

### Qué cambia las constantes pero no la forma

La curación de datos puede desplazar las curvas en más de 2 veces el cómputo efectivo. Un modelo mixture-of-experts desacopla los parámetros totales de los FLOPs activos, así que la ley aplica por parámetro activo. Un optimizador mejor desplazó la constante en unas 2 veces en un resultado de 2024. Nada de esto cambia la forma de ley de potencias.

### El corolario del ajuste fino

La regla práctica de la lección: si los datos de tu tarea portan menos de 20 tokens por parámetro del modelo base, espera saturación en algún piso de pérdida. Trátalo como una advertencia para medir, no como una regla para el tamaño del base.

## Seguimientos

- **Nivel 3:** ¿Qué es el término E y por qué ningún presupuesto lo puede remover? Esperado: la pérdida irreducible, la entropía del dato mismo; la ley se le acerca pero nunca la cruza.
- **Nivel 4:** ¿Cómo cambia la planificación una arquitectura de expertos sparse? Esperado: los FLOPs siguen a los parámetros activos, así que el D óptimo se fija contra el N activo mientras el N total fija la memoria.
- **Nivel 4:** Se acaban los tokens de alta calidad de la web para tu presupuesto. ¿Cuáles son las palancas? Esperado: la lección sitúa el inglés filtrado en unos 5 a 10 trillones de tokens; las palancas son datos sintéticos, datos multilingües y multimodales, y mejor curación.
- **Nivel 4:** ¿Cómo chequearías la ley en tu propia pila antes de apostar el presupuesto? Esperado: ajústala en cinco modelos pequeños de 100K a 10M parámetros sobre los mismos datos y compara los exponentes con los publicados.

## Respuestas equivocadas

- "El modelo más grande siempre gana con cómputo fijo." El modelo de 70B entrenado con 1.4T tokens le ganó al modelo de 175B entrenado con 300B.
- "Cómputo-óptimo también es el modelo más barato de servir." Minimiza la pérdida de entrenamiento por FLOP de entrenamiento; el costo de servicio escala con N, que es por lo que los modelos de producción sobre-entrenan.
- "Una predicción de pérdida es inútil porque las habilidades aparecen de repente." La pérdida continua es suave y predecible; los saltos súbitos de benchmark son en su mayoría artefactos del scorer.

## Enseñado en

La [lección de scaling laws](../../../phases/07-transformers-deep-dive/13-scaling-laws/) da la ley, la división óptima y el caso del sobre-entrenamiento.