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

Diseña el stack de atención de un decoder nuevo de clase 70B que debe servir contextos de 128K tokens en un solo acelerador de 80 GB en batch size uno. Cubre el layout de heads, el esquema posicional, el kernel, y la aritmética de memoria que los ata.

## Respuesta corta

Empieza por la memoria, porque decide el resto. Con 8 key-value heads, 80 capas y un head size de 128 en un tipo de 16 bits, las keys y values almacenados cuestan 4096 bytes por token por capa, unos 10 GiB a 32K y 40 GiB a 128K antes de cargar un solo peso. Así que el layout de heads es grouped-query o latent attention, el tipo almacenado se reduce a FP8 para reducir esos bytes a la mitad, el esquema posicional es rotación con scaling de base para que el modelo alcance 128K sin una tabla de posiciones, y el kernel es uno tileado para que los scores N por N nunca toquen la memoria principal. Luego cuenta de nuevo: a 16 bits los pesos de un modelo de clase 70B solos son más grandes que la tarjeta de 80 GB, así que los pesos también necesitan un tipo de 4 bits antes de que el cache y las activaciones puedan caber a su lado.

## Respuesta completa

### Layout de heads

La atención multi-head simple con 64 key-value heads a esta escala sostendría unas 8 veces más, unos 80 GiB a 32K, que es toda la tarjeta. Grouped-query con 8 key-value heads es el default de producción y mantiene casi toda la calidad. Si la memoria aún no cierra, latent attention comprime las keys y values a un vector de bajo rango y paga FLOPs en cada paso para descomprimir. Los query heads se quedan en 64 con un head size de 128 en cualquier caso.

### La tabla de memoria

```text
per token per layer = 2 * n_kv_heads * d_head * bytes
                    = 2 * 8 * 128 * 2 = 4096 bytes (4 KiB)
32K context         = about 10 GiB
128K context        = about 40 GiB
```

Reduce a la mitad los bytes por valor con un cache FP8 y la cifra de 128K se reduce a la mitad. Luego suma los pesos. A 16 bits un modelo de clase 70B necesita dos bytes por parámetro, que es más que toda la tarjeta de 80 GB antes de almacenar ningún cache. A 8 bits los pesos aún llenan la mayor parte de la tarjeta. Solo un tipo de peso de 4 bits deja espacio para el cache FP8 a 128K y para las activaciones. Batch size uno es el requisito enunciado; cada solicitud concurrente adicional agrega otro cache.

### Esquema posicional

Rotación de las queries y keys, con una base escalada para la longitud objetivo a través de NTK-aware scaling o YaRN. No agrega parámetros, codifica distancia relativa, y la familia de referencia de la lección alcanzó 128K desde 8K así. Una tabla aprendida necesitaría 128K filas y se detendría ahí. Linear-bias attention es una alternativa válida en tiempo de entrenamiento con fuerte extrapolación, pero la rotación da una perilla más limpia y hace match con el ecosistema.

### Kernel

La atención es memory-bound desde unos 2K tokens, así que un kernel tileado no es opcional a 128K. Usa la implementación tileada actual para el hardware, con FP8 donde la generación lo soporte, y mantén el kernel de entrenamiento en la versión que tiene backward pass.

### Qué medir antes de comprometerse

1. Perplejidad en la longitud objetivo y en la longitud corta original después del fine-tune de contexto largo.
2. Memoria pico a 128K con los pesos cuantizados, el cache y las activaciones en la tarjeta, y la pérdida de calidad de los pesos de 4 bits.
3. Tiempo por token a 128K contra 8K, para confirmar que el kernel y el cache se comportan linealmente.

## Seguimientos

- **Nivel 3:** ¿Por qué no elegir linear-bias attention por su extrapolación? Esperado: es una elección justa para un modelo nuevo, pero la rotación tiene el tooling de contexto largo y una base para escalar, y ninguno se puede intercambiar después del entrenamiento.
- **Nivel 4:** El producto pide después batch size 8 a 128K. ¿Qué cambia? Esperado: el cache se multiplica por 8, así que latent attention, un tipo almacenado más pequeño, una longitud máxima más corta o más tarjetas; los pesos no cambian.
- **Nivel 4:** ¿Grouped-query desde cero o convertir un checkpoint multi-head? Esperado: desde cero para un modelo nuevo; la conversión con un fine-tune es para checkpoints existentes y necesita un chequeo de calidad.
- **Nivel 4:** ¿Dónde deja de ayudar Flash Attention? Esperado: remueve el tráfico N por N; no encoge el cache, que aún crece linealmente con el contexto, así que la matemática del cache domina a 128K.

## Respuestas equivocadas

- "Usa full multi-head attention por calidad; la memoria es barata." A 128K el cache completo solo excede la tarjeta.
- "La funcion sinusoidal maneja cualquier longitud, así que el esquema de posiciones está resuelto." La fórmula extiende pero el modelo nunca vio esas fases; la rotación con scaling de base es lo que alcanzó 128K en la práctica.
- "Sáltate el kernel tileado en un modelo de calidad porque cambia la salida." Es exacto salvo por reordenamiento de 16 bits y es lo que hace asequible el contexto largo.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da las variantes de heads, la [lección de encoding posicional](../../../phases/07-transformers-deep-dive/04-positional-encoding/) da los trucos de scaling, y la [lección de KV cache y Flash Attention](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) hace la aritmética de memoria.