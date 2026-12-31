# Reproduce los intentos en un calendario visible

> Deriva las fechas de vencimiento de eventos de intento estables y fechados.

**Tipo:** Construcción  
**Lenguaje:** TypeScript  
**Etapa:** 3 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Guarda los intentos como eventos para poder recalcular el progreso. Cada evento tiene un ID, un ID de tarjeta, una fecha y una respuesta. Los eventos duplicados exactos no deben hacer avanzar una tarjeta dos veces. Un ID reutilizado con contenido distinto es un error. Ordena por fecha y después por ID de evento para que el orden dentro del mismo día sea determinista.

```figure
pj-source-grounded-study-coach-3
```

## Trabaja con un ejemplo

Una primera respuesta correcta el 1 de septiembre mueve una tarjeta a la caja 1, con vencimiento el 2 de septiembre. Una respuesta correcta el 2 de septiembre la mueve a la caja 2, con vencimiento el 4 de septiembre. Una respuesta incorrecta reinicia la caja a 0 y programa el día siguiente. Las cajas llegan como máximo a 5, cuyo intervalo correcto es de 16 días.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Mantén el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `parseDay(value: string): number`
- `buildProgress(deck, attempts, initialDate): Progress[]`
- `dueCards(progress, date): Progress[]`

Acepta solo fechas reales YYYY-MM-DD; el 31 de septiembre debe fallar. Los intentos no pueden ser anteriores a initialDate ni referirse a tarjetas desconocidas. Empieza cada tarjeta en la caja 0 con vencimiento en initialDate. Las respuestas correctas avanzan una caja y usan 2^(box-1) días; las incorrectas reinician y usan un día. Devuelve el progreso en el orden del mazo; dueCards selecciona los que vencen en una fecha <= date y ordena por fecha de vencimiento y luego por ID de tarjeta.

Mantén en funcionamiento las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja cerrada la solución de referencia mientras trabajas el ejemplo.

## Pistas y casos de fallo

Haz la aritmética de calendario a medianoche UTC para evitar los cambios de horario de verano locales. Deduplica los eventos antes de procesarlos. Compara una lista de entrada desordenada con su equivalente ordenada y una fecha en el límite de mes con una fecha esperada explícita.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py source-grounded-study-coach --init my-source-grounded-study-coach
python3 scripts/project_test.py source-grounded-study-coach --stage 3 --path my-source-grounded-study-coach
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Por qué dos intentos correctos el mismo día pueden exagerar el aprendizaje aunque el programador sea determinista? ¿Qué política de programación cambiarías para personas que aprenden de verdad?

## Integra el resultado en el artefacto final

Una página de práctica independiente con revelación de respuestas y un progress.json con tarjetas pendientes y estado de programación reproducible. El núcleo usa preguntas escritas a mano y coincidencia exacta de respuestas normalizadas. No juzga ensayos arbitrarios ni infiere comprensión. Los intervalos de repaso son una política didáctica determinista, no una afirmación validada empíricamente sobre resultados de aprendizaje. Los desplazamientos de origen usan unidades de código UTF-16 de JavaScript.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-source-grounded-study-coach
node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output
```

Añade un tope documentado de avance dentro del mismo día o una política de programación alternativa. Compara el comportamiento con el mismo registro de intentos en lugar de afirmar que hay más aprendizaje por la duración del intervalo.

## Referencia principal

[Documentación oficial de la API](https://nodejs.org/api/typescript.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se indican arriba.
