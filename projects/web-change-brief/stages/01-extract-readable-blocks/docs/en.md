# Extrae texto antes de comparar páginas

> Escanea HTML en bloques legibles normalizados y excluye las regiones de ruido conocidas.

**Tipo:** Construcción  
**Lenguaje:** Go  
**Etapa:** 1 de 4  
**Tiempo:** Unas 2 horas

## Qué construyes

Un diff de HTML crudo está dominado por marcas de tiempo, navegación y marcado. Extrae primero una secuencia de bloques de texto legibles. Este proyecto escanea límites de etiquetas respetando atributos entrecomillados, descarta comentarios e ignora las regiones `head`, `script`, `style`, `nav`, `footer` y `noscript`. Los párrafos, encabezados, elementos de lista y contenedores estructurales forman límites de bloque.

```figure
pj-web-change-brief-1
```

## Recorre un ejemplo

Para `<nav>Visits 12</nav><p>Bring a mug &amp; a spoon.</p>`, devuelve un bloque: `Bring a mug & a spoon.`. Cambiar el conteo de visitas no debería cambiar el resultado. Una etiqueta `strong` en línea dentro de un párrafo debería conservar el texto adyacente sin crear otro bloque.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Conserva el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `ExtractBlocks(input string, ignorePhrases []string) ([]string, error)`

Normaliza entidades y espacios. Omite los bloques vacíos. Las frases no vacías opcionales eliminan un bloque completo que coincida sin distinguir mayúsculas. Rechaza entradas de más de 2.000.000 de bytes, etiquetas, comentarios o regiones ignoradas sin cerrar y más de 10.000 bloques. Mantén visible el subconjunto soportado por este escáner: no es un analizador completo de navegador y no puede inferir visibilidad visual.

Mantén pasando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje, dejando cerrada la solución de referencia mientras recorres el ejemplo.

## Pistas y casos de fallo

Rastrea si hay una comilla abierta mientras buscas el corchete angular de cierre de una etiqueta. Vuelca el texto acumulado solo en los límites de bloque. Salta las regiones ignoradas antes de agregar texto. Una etiqueta vacía debe producir un error o una operación nula segura, nunca un pánico de índice.

## Ejecuta tu etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py web-change-brief --init my-web-change-brief
python3 scripts/project_test.py web-change-brief --stage 1 --path my-web-change-brief
```

El espacio de trabajo inicial lanza a propósito un error de implementación. La inicialización posterior conserva tu fuente en lugar de reemplazarla. Un resultado aprobado exige que se ejecuten todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué texto útil podría colocar quien autoriza la página en un pie de página? ¿Por qué eliminar un bloque completo que coincide con una frase necesita una política explícita?

## Conéctalo al artefacto terminado

Alcance: un informe de cambios independiente, changes.json y una instantánea baseline.json reutilizable. El extractor es un escáner de bloques legibles deliberadamente limitado, no un DOM HTML5 ni un navegador. No ejecuta JavaScript, no evalúa visibilidad CSS ni obtiene recursos enlazados. El orden de los bloques se ignora; se conservan los conteos de texto repetido. Filtrar frases puede ocultar cambios útiles, así que usa la misma política explícita de filtro para ambas instantáneas.

Después de completar el proyecto, prueba tus propias entradas:

```bash
cd my-web-change-brief
go run . --before fixtures/before.html --after fixtures/after.html --url https://example.invalid/makerspace --out ./web-change-output
```

Agrega una regla de extracción por sitio documentada y un fixture del HTML real que quieras monitorear. Mantén visible un fallo del analizador en lugar de devolver una instantánea vacía exitosa.

## Referencia principal

[Documentación oficial de la API](https://pkg.go.dev/net/http). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
