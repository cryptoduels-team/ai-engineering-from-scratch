---
id: modernize-a-2017-block
title: Review a 2017-style block against today's defaults
card: transformers
kind: design
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [design-review, ml-depth]
tags: [transformer-block, rmsnorm, swiglu, rope, grouped-query-attention, design-review]
minutes: 12
lessons: [phases/07-transformers-deep-dive/05-full-transformer, phases/07-transformers-deep-dive/14-build-a-transformer-capstone, phases/07-transformers-deep-dive/04-positional-encoding]
manuals: []
practice: [layer-norm-rms-norm, rope]
cheatsheet: [transformers-attention]
related: [transformers/pre-norm-vs-post-norm, transformers/residual-stream-and-dropout]
updated: 2026-11-03
---

Heredas un bloque de decodificador escrito al estilo 2017: normalización de capa después del residual add, una red feed-forward ReLU a cuatro veces el ancho, posiciones absolutas sinusoidales sumadas a la entrada, términos de sesgo en cada capa lineal, y atención multi-cabeza completa. Revísalo contra lo que los decodificadores de producción envían hoy y justifica cada cambio que pidas.

## Respuesta corta

Mueve la normalización al frente de cada subcapa y cámbiala a RMSNorm; reemplaza la red ReLU con SwiGLU a unas 2.6 veces el ancho para que sus tres matrices igualen el conteo de parámetros viejo; reemplaza la sinusoidal con rotación de las consultas y las claves; suelta los sesgos; y usa grouped-query attention para encoger la caché en tiempo de decodificación. Cada cambio es una sustitución de función y las formas de los tensores no se mueven. La evidencia: pre-norm entrena profundo sin trucos de warmup, SwiGLU gana unos media punto de perplejidad en los papers de modelos publicados, la rotación da posición relativa y una perilla para contexto largo, y grouped-query recorta la memoria de caché por la razón de cabezas de consulta a cabezas de clave y valor.

## Respuesta completa

### La tabla de revisión

| Componente | Como está escrito | Pedir | Por qué |
|---|---|---|---|
| Normalización | LayerNorm después del add | RMSNorm antes de la subcapa | pre-norm entrena pilas profundas sin warmup; RMSNorm suelta la sustracción de la media con igual estabilidad |
| Activación de la FFN | ReLU | SwiGLU | unas 0.5 punto de perplejidad en las comparaciones publicadas |
| Expansión de la FFN | 4 con dos matrices | ~2.6 con tres matrices | mismo presupuesto de parámetros |
| Posición | sinusoidal en el embedding | rotación de Q y K | posición relativa gratis y una base para escalar para contexto largo |
| Atención | multi-cabeza completa | grouped-query, o latente | menos cabezas de clave y valor en la caché, casi toda la calidad |
| Términos de sesgo | sí | no | ligera ganancia de perplejidad y un modelo más pequeño |

### Lo que se queda

El esqueleto: embedding, una pila de bloques que cada uno agrega atención y una FFN al flujo residual, una norm final y una cabeza. La cross-entropy shift-by-one. La máscara causal. La arquitectura del capstone en la lección es exactamente este esqueleto con las piezas modernas enchufadas, y su cabeza está atada al token embedding.

### Cómo aterrizas los cambios con seguridad

1. Haz cada sustitución detrás de un indicador y confirma la forma de la salida después de cada cambio, del modo en que el paso de construcción de la lección lo hace.
2. Entrena el bloque viejo y el nuevo en una tarea pequeña de copia por un número fijo de pasos y compara la pérdida; el ejercicio de la lección usa 100 pasos de una tarea de juguete.
3. Usa la llamada de atención fusionada del framework para que se despache un kernel teselado cuando las entradas lo permitan.
4. Mantén una norm final antes de la cabeza, que pre-norm requiere y post-norm no.

### Qué necesita un re-entrenamiento

Todos estos cambian la función que el bloque computa, así que un checkpoint entrenado con el bloque viejo no puede adoptarlos editando código. Grouped-query es la excepción que la literatura trata especialmente: un checkpoint multi-cabeza entrenado puede convertirse y hacer ajuste fino.

## Seguimientos

- **Nivel 3:** ¿Por qué la expansión de SwiGLU es ~2.6 y no 4? Esperado: tres matrices en vez de dos, escogidas para que los parámetros totales igualen a los de la red vieja.
- **Nivel 3:** ¿Cuál de los seis cambios se puede aplicar a un checkpoint existente sin re-entrenamiento? Esperado: ninguno limpiamente; grouped-query se puede convertir con un ajuste fino, el resto cambian la función y necesitan entrenamiento.
- **Nivel 4:** ¿Qué te negarías a cambiar en la revisión? Esperado: el esqueleto residual, la máscara causal y la pérdida de siguiente token; el bloque moderno refinó las piezas, no el marco.
- **Nivel 4:** El equipo quiere mantener la sinusoidal porque no tiene parámetros. ¿Tu respuesta? Esperado: la rotación tampoco tiene parámetros, aplica dentro de la atención, codifica distancia relativa y extiende a contextos más largos escalando su base.

## Respuestas equivocadas

- "RMSNorm es una aproximación más barata que cuesta precisión." La lección la registra como al menos tan estable con una operación menos.
- "SwiGLU duplica los parámetros de la feed-forward." A unas 2.6 veces el ancho sus tres matrices igualan el conteo viejo de dos matrices.
- "Pre-norm remueve la necesidad de cualquier normalización final." Agrega la necesidad: el flujo residual está sin normalizar, así que la cabeza necesita una norm final.

## Enseñado en

La [lección del transformer completo](../../../phases/07-transformers-deep-dive/05-full-transformer/) da la tabla de 2017 contra 2026, el [capstone](../../../phases/07-transformers-deep-dive/14-build-a-transformer-capstone/) ensambla el bloque moderno, y la [lección de codificación posicional](../../../phases/07-transformers-deep-dive/04-positional-encoding/) cubre la rotación.