# Da a cada respuesta una ubicación en la fuente

> Valida las tarjetas creadas a mano contra pasajes de origen inmutables.

**Tipo:** Construcción  
**Lenguaje:** TypeScript  
**Etapa:** 1 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Una tarjeta de práctica necesita más que una pregunta y una respuesta. Guarda el ID de la fuente y los desplazamientos de inicio y fin de la cita que la respalda. Así la persona que aprende puede inspeccionar por qué se espera una respuesta, y una persona editora puede detectar cuándo una fuente modificada invalida una tarjeta. Valida antes de crear una cola de práctica.

```figure
pj-source-grounded-study-coach-1
```

## Trabaja con un ejemplo

La fuente dice Each packet records the harvest year. Una tarjeta que pregunta qué año registra un paquete usa la respuesta harvest year y una evidencia que cubre esa oración. Si una persona editora cambia la respuesta a purchase year manteniendo la misma fuente, la validación rechaza la tarjeta.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Mantén el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `validateDeck(value: unknown): Deck`

Exige los arreglos de fuentes y tarjetas, IDs únicos no vacíos, títulos de fuente y texto no vacío. Cada tarjeta nombra una fuente conocida, una pregunta y una respuesta no vacías, y desplazamientos enteros que cumplan 0 <= start < end <= text.length. La respuesta canónica debe aparecer literalmente dentro de esa cita. Las variantes aceptadas son cadenas explícitas no vacías. Devuelve una copia separada para que las ediciones posteriores al objeto de entrada no puedan alterar el mazo validado.

Mantén en funcionamiento las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja cerrada la solución de referencia mientras trabajas el ejemplo.

## Pistas y casos de fallo

Usa un mapa de ID de fuente para la búsqueda. Trata los desplazamientos como posiciones UTF-16, porque slice de JavaScript usa esa unidad. Incluye un emoji antes de una cita en un ejemplo reservado para exponer una indexación accidental por puntos de código.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py source-grounded-study-coach --init my-source-grounded-study-coach
python3 scripts/project_test.py source-grounded-study-coach --stage 1 --path my-source-grounded-study-coach
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Que una respuesta aparezca en un pasaje demuestra que la pregunta está bien escrita? ¿Qué partes necesitan revisión editorial más allá de estas comprobaciones estructurales?

## Integra el resultado en el artefacto final

Una página de práctica independiente con revelación de respuestas y un progress.json con tarjetas pendientes y estado de programación reproducible. El núcleo usa preguntas escritas a mano y coincidencia exacta de respuestas normalizadas. No juzga ensayos arbitrarios ni infiere comprensión. Los intervalos de repaso son una política didáctica determinista, no una afirmación validada empíricamente sobre resultados de aprendizaje. Los desplazamientos de origen usan unidades de código UTF-16 de JavaScript.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-source-grounded-study-coach
node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output
```

Añade una versión del mazo o un resumen de la fuente e invalida los intentos solo bajo una política de migración explícita. No reasignes la evidencia en silencio después de editar la fuente.

## Referencia principal

[Documentación oficial de la API](https://nodejs.org/api/typescript.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se indican arriba.
