# Haz que la lectura sirva como página de práctica

> Exporta una vista portable de revelación y repaso con progreso reproducible.

**Tipo:** Construcción  
**Lenguaje:** TypeScript  
**Etapa:** 4 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

La página terminada te deja escribir una respuesta y luego revelar la respuesta esperada y la cita que la respalda. También muestra cuándo vence cada tarjeta. Después de revelar la fuente, la persona que aprende comprueba y registra localmente la respuesta realmente escrita. La página muestra la siguiente fecha de vencimiento y descarga los intentos anteriores junto con los nuevos como JSON para la CLI. Volver a registrar una tarjeta edita su intento de la sesión actual, y recargar antes de descargar lo descarta. La página no hace ninguna petición de red.

```figure
pj-source-grounded-study-coach-4
```

## Trabaja con un ejemplo

El mazo semilla escrito a mano contiene tres tarjetas. Después de dos respuestas correctas sobre storage y una incorrecta sobre harvest-year, el informe del 3 de septiembre lista como pendientes la tarjeta de sorting que no se tocó y la de harvest-year. La tarjeta de storage vence el 4 de septiembre. Exportar los mismos eventos reproduce estas fechas.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Mantén el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `renderPractice(deck, progress, date): string`
- `exportPractice(deck, attempts, initialDate, date, out)`
- `proposeCard(source, endpoint, model, apiKey="")`

Escribe progress.json e index.html. Rechaza una fecha de informe anterior a la fecha inicial o anterior a cualquier intento. Escapa las preguntas, las respuestas, los títulos de las fuentes y las citas. Incluye los métodos de calificación exacta y del programador didáctico. El adaptador opcional de propuestas por HTTP real debe exigir pregunta, respuesta y cita no vacías; la respuesta aparece dentro de la cita y la cita dentro de la fuente. Guarda las propuestas del modelo por separado para la revisión de autoría.

Mantén en funcionamiento las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja cerrada la solución de referencia mientras trabajas el ejemplo.

## Pistas y casos de fallo

Usa details/summary nativos para revelar la respuesta, para que la página funcione sin framework ni servidor. Prueba un título de fuente con aspecto de HTML. Para el adaptador, levanta un servidor HTTP local que inspeccione la petición saliente y devuelva tanto evidencia válida como fabricada.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py source-grounded-study-coach --init my-source-grounded-study-coach
python3 scripts/project_test.py source-grounded-study-coach --stage 4 --path my-source-grounded-study-coach
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué puede hacer sin conexión una persona que aprende con solo index.html? ¿Qué debe conservar para recalcular el progreso o pasar a otra interfaz?

## Integra el resultado en el artefacto final

Una página de práctica independiente con revelación de respuestas y un progress.json con tarjetas pendientes y estado de programación reproducible. El núcleo usa preguntas escritas a mano y coincidencia exacta de respuestas normalizadas. No juzga ensayos arbitrarios ni infiere comprensión. Los intervalos de repaso son una política didáctica determinista, no una afirmación validada empíricamente sobre resultados de aprendizaje. Los desplazamientos de origen usan unidades de código UTF-16 de JavaScript.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-source-grounded-study-coach
node --experimental-strip-types main.ts --deck ./fixtures/deck.json --attempts ./fixtures/attempts.json --initial-date 2026-09-01 --date 2026-09-03 --out ./study-output
```

Usa el botón Download attempts JSON y luego pasa ese archivo a --attempts con la fecha de repaso seleccionada como --date. Añade una evaluación reservada e independiente de las preguntas generadas; un transporte que funciona y una exportación de eventos del navegador no establecen la calidad de las preguntas.

## Referencia principal

[Documentación oficial de la API](https://nodejs.org/api/typescript.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se indican arriba.
