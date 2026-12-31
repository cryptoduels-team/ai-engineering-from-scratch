# Exporta un informe que una persona pueda inspeccionar

> Muestra las declaraciones exactas agregadas y eliminadas junto a la fuente y los hashes.

**Tipo:** Construcción  
**Lenguaje:** Go  
**Etapa:** 4 de 4  
**Tiempo:** Unas 2 horas

## Qué construyes

El informe debe responder qué cambió sin exigir que alguien lea HTML crudo. Enumera las declaraciones normalizadas exactas agregadas y eliminadas, sus conteos de aparición y el número de bloques sin cambios. Incluye la URL de origen y ambos hashes para que otra herramienta pueda relacionar el informe con las instantáneas guardadas.

```figure
pj-web-change-brief-4
```

## Recorre un ejemplo

El fixture de makerspace cambia el inicio de reparación de 14:00 a 15:00, reduce la disponibilidad de voluntarios de tres plazas a una y agrega una nota de entrada sin escalones. Cambiar el conteo de navegación y la marca de tiempo del pie no aparece. El informe conserva las declaraciones de antes y después en lugar de inventar un resumen de su intención.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Conserva el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `ExportBrief(brief Brief, directory string) error`
- `CLI flags: --before, --after, --url, --out, --fetch, --baseline, --accept, --ignore`

Escribe `changes.json` e `index.html`. Usa `html/template` para que el texto no confiable de la página se escape y los contextos de URL se manejen con seguridad. Las listas de cambios vacías muestran un mensaje explícito de sin cambios. La CLI también escribe la instantánea nueva en el directorio de salida; el modo en vivo sobrescribe una línea base existente solo cuando se suministra `--accept`. Los errores devuelven un código de salida distinto de cero.

Mantén pasando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje, dejando cerrada la solución de referencia mientras recorres el ejemplo.

## Pistas y casos de fallo

Construye un `Brief` con un bloque de texto que parezca un script y verifica que el HTML contiene el texto escapado. Decodifica el informe JSON e inspecciona los conteos de aparición. Ejecuta la CLI real sobre archivos guardados distintos y después abre su salida en lugar de juzgar la página solo por la fuente de la plantilla.

## Ejecuta tu etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py web-change-brief --init my-web-change-brief
python3 scripts/project_test.py web-change-brief --stage 4 --path my-web-change-brief
```

El espacio de trabajo inicial lanza a propósito un error de implementación. La inicialización posterior conserva tu fuente en lugar de reemplazarla. Un resultado aprobado exige que se ejecuten todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué puede confirmar directamente la persona a partir de este informe y qué requeriría el HTML original o la página renderizada? ¿Por qué una narrativa generada nunca debe reemplazar la evidencia exacta del cambio?

## Conéctalo al artefacto terminado

Alcance: un informe de cambios independiente, changes.json y una instantánea baseline.json reutilizable. El extractor es un escáner de bloques legibles deliberadamente limitado, no un DOM HTML5 ni un navegador. No ejecuta JavaScript, no evalúa visibilidad CSS ni obtiene recursos enlazados. El orden de los bloques se ignora; se conservan los conteos de texto repetido. Filtrar frases puede ocultar cambios útiles, así que usa la misma política explícita de filtro para ambas instantáneas.

Después de completar el proyecto, prueba tus propias entradas:

```bash
cd my-web-change-brief
go run . --before fixtures/before.html --after fixtures/after.html --url https://example.invalid/makerspace --out ./web-change-output
```

Agrega un campo de nota de revisión o una exportación a Markdown para el traspaso a un equipo. Mantén las notificaciones salientes automáticas como una integración configurada por separado con sus propias pruebas.

## Referencia principal

[Documentación oficial de la API](https://pkg.go.dev/net/http). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
