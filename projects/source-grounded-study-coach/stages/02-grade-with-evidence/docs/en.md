# Devuelve retroalimentación que muestre su fuente

> Califica respuestas cortas restringidas y revela el pasaje que las respalda.

**Tipo:** Construcción  
**Lenguaje:** TypeScript  
**Etapa:** 2 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

En un proyecto para principiantes, un contrato de calificación limitado es más fácil de inspeccionar que una puntuación de modelo sin explicación. Normaliza las formas de compatibilidad Unicode, las mayúsculas y minúsculas, los espacios en blanco y la puntuación final de la oración. Compara con la respuesta canónica y con las variantes aprobadas explícitamente por quien escribió el mazo. Otra forma de decirlo puede ser correcta en el lenguaje corriente y aun así necesitar revisión manual en este caso.

```figure
pj-source-grounded-study-coach-2
```

## Trabaja con un ejemplo

Para paper envelopes, la respuesta PAPER   ENVELOPES! se acepta después de normalizarla. Plastic envelopes falla. Una respuesta vacía falla aunque la puntuación desaparezca durante la normalización. Si el autor incluye paper envelope como variante, esa variante normalizada exacta también se acepta.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Mantén el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `normalizeAnswer(answer: string): string`
- `gradeAnswer(deck, cardId, response)`

Devuelve cardId, correct, expected, quote, sourceId, start, end, method y feedback. Los IDs de tarjeta desconocidos y las respuestas que no son cadenas lanzan un error. Conserva la respuesta esperada original y la cita en la retroalimentación; la normalización pertenece a la comparación, no a la reescritura de la evidencia.

Mantén en funcionamiento las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja cerrada la solución de referencia mientras trabajas el ejemplo.

## Pistas y casos de fallo

Prueba casos cercanos que deban pasar y fallar. Una regla de subcadena aceptaría incorrectamente not paper envelopes. Mantén la igualdad exacta y las variantes explícitas visibles en el campo method. No interpretes la corrección como una puntuación de confianza.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py source-grounded-study-coach --init my-source-grounded-study-coach
python3 scripts/project_test.py source-grounded-study-coach --stage 2 --path my-source-grounded-study-coach
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué le ocurre a un sinónimo científicamente válido que falta en accepted? ¿Cómo dejarías que un docente revise esos falsos negativos sin debilitar los requisitos de evidencia?

## Integra el resultado en el artefacto final

Una página de práctica independiente con revelación de respuestas y un progress.json con tarjetas pendientes y estado de programación reproducible. El núcleo usa preguntas escritas a mano y coincidencia exacta de respuestas normalizadas. No juzga ensayos arbitrarios ni infiere comprensión. Los intervalos de repaso son una política didáctica determinista, no una afirmación validada empíricamente sobre resultados de aprendizaje. Los desplazamientos de origen usan unidades de código UTF-16 de JavaScript.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-source-grounded-study-coach
node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output
```

Añade un evento de apelación que guarde la respuesta de la persona que aprende para un docente. Mantén los resultados de revisión separados de las calificaciones automáticas y versiona las ediciones de las respuestas aceptadas.

## Referencia principal

[Documentación oficial de la API](https://nodejs.org/api/typescript.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se indican arriba.
