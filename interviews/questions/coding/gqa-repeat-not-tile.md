---
id: gqa-repeat-not-tile
title: GQA that pairs query heads with the wrong group
card: coding
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [gqa, kv-heads, attention-variants]
minutes: 10
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [grouped-query-attention]
cheatsheet: [attention-variants]
related: [coding/gqa-checkpoint-pooling, coding/split-heads-reshape]
updated: 2026-11-03
---

Una implementación de GQA repite las clave y value heads hasta el conteo de cabezas de consulta con esta línea, donde `kv` tiene forma batch, grupos, tokens, tamaño de head:

```python
kv_full = np.tile(kv, (1, n_heads // n_kv_heads, 1, 1))
```

Las formas coinciden y las salidas están mal en toda configuración con más de un grupo. Explica qué query head termina con qué grupo, y escribe la expansión correcta.

## Respuesta corta

El tiling repite el bloque completo de grupos, así que el query head `h` lee el grupo `h` módulo el número de grupos. La convención es que los query heads consecutivos comparten grupo: el head `h` lee el grupo `h` dividido piso por el factor de repetición. Repite cada grupo in situ a lo largo del eje de heads en vez de tilear el bloque.

## Respuesta completa

### Los dos layouts

Con cuatro cabezas de consulta y dos grupos el factor de repetición es dos. La expansión correcta da la secuencia de grupos `0, 0, 1, 1`: los dos primeros query heads comparten el grupo cero y los dos siguientes comparten el grupo uno. Tilear da `0, 1, 0, 1`, así que los heads uno y dos intercambian compañero. Cada head aún tiene un tensor de clave y value de la forma correcta, por eso ningún chequeo de forma falla, pero la mitad de los heads atiende con las claves incorrectas.

### La corrección

```python
def repeat_kv(kv, n_heads):
    B, G, T, d_head = kv.shape
    if n_heads % G:
        raise ValueError("query heads must be a multiple of kv heads")
    r = n_heads // G
    return np.repeat(kv, r, axis=1)
```

`np.repeat` a lo largo del eje de grupos copia cada grupo `r` veces junto a sí mismo, lo que produce el mapeo por división piso. El chequeo de divisibilidad pertenece aquí, porque un factor de repetición no entero trunca en silencio y tira heads.

### Por qué el mapeo es una convención y no una elección

Los pesos de proyección de un checkpoint entrenado se aprendieron bajo un mapeo. La lección de multi-head describe el linaje: multi-head attention con un grupo por head, multi-query attention con un único grupo compartido, y la forma grouped en el medio con los primeros `r` heads en el grupo cero. Un modelo convertido desde pesos multi-head por pooling de heads consecutivos solo funciona si la atención lee los grupos en el mismo orden consecutivo.

### Por qué existe

Solo `G` key y value heads viven en el cache en vez de `H`, así que el cache se encoge por el factor `H / G` mientras la calidad permanece cerca de la multi-head attention estándar. El ejemplo de la lección es un modelo abierto grande que empareja 64 query heads contra solo 8 grupos compartidos.

## Preguntas de seguimiento

- **Nivel 3:** Con un grupo, ¿qué calcula la función? Esperado: multi-query attention; cada consulta head comparte el único key y value head.
- **Nivel 3:** ¿De dónde sale el factor de escala después del repeat? Esperado: de la raíz cuadrada del tamaño de head, la misma que en multi-head attention; dividir por la raíz de todo el ancho es un bug común aparte.
- **Nivel 4:** ¿Cómo evita un framework materializar las copias repetidas? Esperado: propagación (broadcast) del eje de grupos dentro del kernel de atención, o la llamada de atención acepta directamente menos key y value heads, para que la memoria sostenga solo los grupos.

## Respuestas equivocadas

- "Tile y repeat dan el mismo resultado cuando las formas coinciden." Dan asignaciones head-a-grupo distintas; solo una coincide con los pesos entrenados.
- "Promedia los grupos y usa un solo tensor de key para todos los heads." Eso convierte el modelo en multi-query attention con pesos para los que no fue entrenado.
- "El mapeo no importa porque la atención es invariante a permutaciones." La atención es invariante sobre las claves dentro de un head, no sobre qué key head lee una cabeza de consulta.

## Enseñado en

La [lección de multi-head attention](../../../phases/07-transformers-deep-dive/03-multi-head-attention/) da la variante grouped-query y su repeat, y la [práctica de grouped-query](../../../practice/grouped-query-attention/) revisa el mapeo head-a-grupo.