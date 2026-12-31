---
id: nan-scores-raise-the-mean
title: The judge failed to parse and the mean went up
card: evaluation
kind: debug
level: 3
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [debugging, design-review]
tags: [llm-as-judge, parse-failure, nan, aggregation]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/mean-hides-the-tail]
updated: 2026-11-03
---

Tu judge retorna un objeto JSON con una puntuación para cada caso. El pipeline lo analiza, y la fidelidad media subió de una semana a la siguiente sin ningún cambio en el producto. Los registros muestran que la salida del evaluador falló el parseo en una porción creciente de casos. Explica la subida y arregla el pipeline.

## Respuesta corta

Una falla de parseo se vuelve un score faltante, y el agregado descarta los scores faltantes en silencio. Los casos que fallan el parseo suelen ser las peores salidas, así que descartarlos levanta la media. Atrapa la falla explícitamente, regístrala como su propio outcome, cuéntala contra la puntuación o repórtala junto a la media, y alerta cuando la porción de fallas crece.

## Respuesta completa

### El mecanismo

El JSON malo del evaluador se vuelve un valor "not a number". Una media sobre una columna con tales valores los excluye. La lección nombra esto como la segunda falla silenciosa de un evaluador y pide que el parseo falle en voz alta con su propio estado.

### Por qué la exclusión está sesgada

El evaluador rompe su formato con más frecuencia en salidas largas, extrañas o rechazadas. Esas también son las salidas de puntuación bajo. Así que la exclusión remueve el fondo de la distribución, y la media sube por una razón que no tiene nada que ver con la calidad.

### La corrección

1. Envuelve el parseo en una comprobación explícita y dale a cada caso un estado: scored, parse failed, judge error.
2. Reporta la porción analizada con cada ejecución. Una porción de fallas en aumento reprueba la ejecución.
3. Publica la media de dos maneras: con las fallas contadas como cero y con las fallas excluidas. Si las dos difieren mucho, las fallas no son aleatorias.
4. Permite un reintento con un prompt de reparación, registra que ocurrió un reintento, y topa los reintentos.
5. Almacena el texto crudo del evaluador para que un revisor pueda leer qué se rompió.

### Verifica el diagnóstico

Recomputa la media de la semana pasada contando las fallas como cero. Si la subida desaparece, tienes la causa.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué los casos fallidos no son una muestra aleatoria? Esperado: el evaluador rompe su formato más en salidas largas, extrañas o rechazadas, que también son las de puntuación bajo.
- **Nivel 3:** ¿Puntúas un parseo fallido como cero o lo dejas fuera? Esperado: ambos, con la porción analizada; una puerta debería tratar una porción de fallas en aumento como una ejecución fallida.
- **Nivel 4:** ¿Cómo diseñas la salida del evaluador para que esto no pueda pasar en silencio de nuevo? Esperado: un esquema estricto, un validador que rechace cualquier otra cosa, un campo de estado por caso, y una métrica de fallas de parseo a nivel de ejecución con una alerta.

## Respuestas equivocadas

- "La media subió, así que la calidad subió." Nada en el producto cambió; el denominador sí.
- "Reintenta hasta que parseé." Los reintentos sin registro esconden la falla y pueden cambiar la puntuación; registra cada reintento y tópalos.
- "Excluye las fallas, son bugs del judge." La exclusión está sesgada hacia las malas salidas; el número del producto está mal cualquiera que sea la causa.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) lista las fallas de parseo JSON como una falla silenciosa del judge y requiere un modo de falla explícito.