---
id: attention-for-128k-context
title: Design the attention stack for 128K context on one card
card: transformers
kind: design
level: 4
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [long-context, grouped-query-attention, rope, flash-attention, kv-cache, design]
minutes: 15
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/07-transformers-deep-dive/04-positional-encoding, phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: []
practice: [grouped-query-attention, rope]
cheatsheet: [attention-variants, positional-encoding, inference-optimization]
related: [transformers/gqa-mla-cache-tradeoff, transformers/extend-context-past-training, transformers/flash-attention-is-exact]
updated: 2026-11-03
---

Diseña la pila de atención de un decodificador nuevo de clase 70B que debe servir contextos de 128K tokens en un solo acelerador de 80 GB con tamaño de lote uno. Cubre la disposición de las cabezas, el esquema posicional, el kernel y la aritmética de memoria que los ata.

## Respuesta corta

Empieza por la memoria, porque decide el resto. Con 8 cabezas de clave y valor, 80 capas y un tamaño de cabeza de 128 en un tipo de 16 bits, las claves y los valores almacenados cuestan 4096 bytes por token por capa, unos 10 GiB a 32K y 40 GiB a 128K antes de cargar un solo peso. Así que la disposición de las cabezas es grouped-query o atención latente, el tipo almacenado se reduce a FP8 para bajar esos bytes a la mitad, el esquema posicional es rotación con escala de la base para que el modelo alcance 128K sin una tabla de posiciones, y el kernel es uno teselado para que las puntuaciones de N por N nunca toquen la memoria principal. Luego cuenta de nuevo: a 16 bits los pesos de un modelo de clase 70B solos son más grandes que la tarjeta de 80 GB, así que los pesos también necesitan un tipo de 4 bits antes de que la caché y las activaciones puedan caber a su lado.

## Respuesta completa

### Disposición de las cabezas

La atención multi-cabeza simple con 64 cabezas de clave y valor a esta escala costaría unas 8 veces más, unos 80 GiB a 32K, que es toda la tarjeta. Grouped-query con 8 cabezas de clave y valor es el valor predeterminado de producción y mantiene casi toda la calidad. Si la memoria aún no alcanza, la atención latente comprime las claves y los valores a un vector de bajo rango y paga FLOPs en cada paso para descomprimirlos. Las cabezas de consulta se quedan en 64 con un tamaño de cabeza de 128 en cualquier caso.

### La tabla de memoria

```text
por token y por capa = 2 * n_kv_heads * d_head * bytes
                      = 2 * 8 * 128 * 2 = 4096 bytes (4 KiB)
contexto de 32K       = unos 10 GiB
contexto de 128K      = unos 40 GiB
```

Reduce a la mitad los bytes por valor con una caché FP8 y la cifra de 128K se reduce a la mitad. Luego suma los pesos. A 16 bits un modelo de clase 70B necesita dos bytes por parámetro, que es más que toda la tarjeta de 80 GB antes de almacenar ninguna caché. A 8 bits los pesos aún llenan la mayor parte de la tarjeta. Solo un tipo de peso de 4 bits deja espacio para la caché FP8 a 128K y para las activaciones. El tamaño de lote uno es el requisito enunciado; cada solicitud concurrente adicional agrega otra caché.

### Esquema posicional

Rotación de las consultas y las claves, con una base escalada para la longitud objetivo mediante NTK-aware scaling o YaRN. No agrega parámetros, codifica distancia relativa, y la familia de referencia de la lección alcanzó 128K desde 8K así. Una tabla aprendida necesitaría 128K filas y se detendría ahí. La atención con sesgo lineal (linear-bias attention) es una alternativa válida en tiempo de entrenamiento con fuerte extrapolación, pero la rotación da una perilla más limpia y encaja con el ecosistema.

### Kernel

La atención está limitada por la memoria desde unos 2K tokens, así que un kernel teselado no es opcional a 128K. Usa la implementación teselada actual para el hardware, con FP8 donde la generación lo soporte, y mantén el kernel de entrenamiento en la versión que tiene pasada hacia atrás (backward).

### Qué medir antes de comprometerse

1. Perplejidad en la longitud objetivo y en la longitud corta original después del ajuste fino de contexto largo.
2. Memoria pico a 128K con los pesos cuantizados, la caché y las activaciones en la tarjeta, y la pérdida de calidad de los pesos de 4 bits.
3. Tiempo por token a 128K contra 8K, para confirmar que el kernel y la caché se comportan linealmente.

## Seguimientos

- **Nivel 3:** ¿Por qué no elegir la atención con sesgo lineal por su extrapolación? Esperado: es una elección justa para un modelo nuevo, pero la rotación tiene las herramientas de contexto largo y una base para escalar, y ninguno se puede intercambiar después del entrenamiento.
- **Nivel 4:** El producto pide después tamaño de lote 8 a 128K. ¿Qué cambia? Esperado: la caché se multiplica por 8, así que atención latente, un tipo almacenado más pequeño, una longitud máxima más corta o más tarjetas; los pesos no cambian.
- **Nivel 4:** ¿Grouped-query desde cero o convertir un checkpoint multi-cabeza? Esperado: desde cero para un modelo nuevo; la conversión con un ajuste fino es para checkpoints existentes y necesita una comprobación de calidad.
- **Nivel 4:** ¿Dónde deja de ayudar Flash Attention? Esperado: elimina el tráfico de N por N; no encoge la caché, que aún crece linealmente con el contexto, así que la aritmética de la caché domina a 128K.

## Respuestas equivocadas

- "Usa atención multi-cabeza completa por calidad; la memoria es barata." A 128K la caché completa por sí sola excede la tarjeta.
- "La función sinusoidal maneja cualquier longitud, así que el esquema de posiciones está resuelto." La fórmula extiende, pero el modelo nunca vio esas fases; la rotación con escala de la base es lo que alcanzó 128K en la práctica.
- "Sáltate el kernel teselado en un modelo de calidad porque cambia la salida." Es exacto salvo por el reordenamiento de 16 bits y es lo que hace asequible el contexto largo.

## Enseñado en

La [lección de atención multi-cabeza](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da las variantes de cabezas, la [lección de codificación posicional](../../../phases/07-transformers-deep-dive/04-positional-encoding/) da los trucos de escala, y la [lección de caché KV y Flash Attention](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) hace la aritmética de memoria.