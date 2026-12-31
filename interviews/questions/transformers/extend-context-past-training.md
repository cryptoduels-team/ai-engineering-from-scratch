---
id: extend-context-past-training
title: Take a model from 8K to 128K
card: transformers
kind: design
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [long-context, rope, yarn, positional-encoding, fine-tuning]
minutes: 12
lessons: [phases/07-transformers-deep-dive/04-positional-encoding, phases/19-capstone-projects/32-token-positional-embeddings]
manuals: []
practice: [rope]
cheatsheet: [positional-encoding]
related: [transformers/rope-relative-from-absolute, transformers/permutation-blind-attention]
updated: 2026-11-03
---

Un modelo fue entrenado con un contexto de 8K tokens. El producto ahora necesita 128K. Tienes un presupuesto modesto de ajuste fino y ningún presupuesto para re-entrenar. Despliega las opciones según la forma en que el modelo codifica la posición, y dame el plan que correrías.

## Respuesta corta

La respuesta depende del esquema posicional, así que lee la config primero. Una tabla absoluta aprendida no tiene fila más allá de la longitud entrenada y no puede extenderse sin parámetros nuevos. Con rotary embeddings escalas la base o interpolas las posiciones, con NTK-aware scaling, YaRN o LongRoPE, y haces ajuste fino sobre secuencias largas; la referencia de la lección es una familia de modelos que pasó de 8K a 128K así. La atención con sesgo lineal extrapola por construcción, pero no puedes cambiar un modelo entrenado a él gratis.

## Respuesta completa

### Opción por esquema

| Esquema en el checkpoint | ¿Puede alcanzar 128K? | Cómo |
|---|---|---|
| Tabla absoluta aprendida | No sin filas nuevas | Agrega filas y entrénalas, o re-entrena |
| Sinusoidal fija | La fórmula extiende, el modelo no | El modelo nunca vio esas fases; espera calidad pobre |
| Rotary | Sí | Escala la base o interpola posiciones, luego ajuste fino |
| Sesgo lineal | Sí por diseño | Ya extrapola; es una elección de tiempo de entrenamiento |

### La caja de herramientas rotary

- **Interpolación de posición más ajuste fino.** Encoge las posiciones por el factor de extensión para que los ángulos se queden dentro del rango entrenado, luego haz ajuste fino con 1 a 5B tokens. Simple y efectivo.
- **NTK-aware scaling.** Re-escala la base a `base * scale_factor ** (d / (d - 2))` al ir de 4K a 16K y más allá, para que los pares de alta frecuencia no se aprieten.
- **YaRN.** Una mezcla por dimensión de interpolación y extrapolación que preserva la entropía de la atención en contextos largos; necesita una etapa de ajuste fino.
- **LongRoPE.** Una búsqueda sobre factores de escala por dimensión; usada para contextos muy largos.

### El plan

1. Confirma el esquema desde la config del modelo y lee el bloque de rope scaling corriente.
2. Escoge YaRN o interpolación de posición, fija el factor para 128K, y construye un conjunto de ajuste fino de secuencias largas.
3. Antes del entrenamiento, mide perplejidad en secuencias más largas que la longitud entrenada con y sin la escala, del modo en que el ejercicio de la lección lo hace en longitudes 256 y 1024.
4. Ajusta el modelo, luego mide de nuevo en la longitud objetivo y en la longitud original, para que una ganancia en inputs largos no esconda una regresión en los cortos.
5. Presupuesta la memoria. La caché de claves y valores crece linealmente con el contexto, y 128K es dieciséis veces 8K.

### Qué decirle al equipo de producto

El esquema posicional es la puerta. Un modelo rotary te da una perilla limpia y un trabajo corto de ajuste fino. Un modelo con tabla aprendida o sinusoidal necesita un re-entrenamiento o un modelo distinto.

## Seguimientos

- **Nivel 3:** ¿Por qué falla un modelo rotary cuando simplemente lo corres a 128K sin cambio? Esperado: los pares de giro rápido alcanzan ángulos que el modelo nunca vio, de modo que las puntuaciones a larga distancia son ruido.
- **Nivel 3:** ¿Qué dos mediciones insistes en hacer antes de salir? Esperado: perplejidad o calidad de tarea en la longitud nueva, y la misma en la longitud original para atrapar una regresión.
- **Nivel 4:** El equipo propone cambiar el modelo a la atención con sesgo lineal porque extrapola bien. ¿Tu respuesta? Esperado: eso es una elección de tiempo de entrenamiento; un checkpoint entrenado con rotación no puede intercambiarse a un sesgo de puntuación sin re-entrenamiento.
- **Nivel 4:** ¿Qué se rompe en el lado del servicio a 128K aun si la calidad está bien? Esperado: la memoria por claves y valores de cada token, que crece con el contexto; la pila de atención necesita grouped-query o atención latente y un kernel teselado.

## Respuestas equivocadas

- "Sube la posición máxima en la config y envía." Una tabla aprendida no tiene fila para las posiciones nuevas, y un modelo rotary necesita su base escalada y un ajuste fino.
- "La sinusoidal extiende a cualquier longitud, así que el modelo funciona." La fórmula extiende; el modelo nunca fue entrenado a leer esas fases y su calidad cae.
- "La interpolación de posición no necesita entrenamiento." La receta de la lección es encoger las posiciones y luego hacer ajuste fino con 1 a 5B tokens.

## Enseñado en

La [lección de codificación posicional](../../../phases/07-transformers-deep-dive/04-positional-encoding/) lista los trucos de escala y la extensión a 128K, y el [capstone de embeddings](../../../phases/19-capstone-projects/32-token-positional-embeddings/) explica por qué una tabla aprendida está acotada.