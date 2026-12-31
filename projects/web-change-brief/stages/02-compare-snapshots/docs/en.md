# Compara texto exacto y conserva los duplicados

> Construye instantáneas estables y cuenta apariciones de texto agregadas y eliminadas.

**Tipo:** Construcción  
**Lenguaje:** Go  
**Etapa:** 2 de 4  
**Tiempo:** Unas 2 horas

## Qué construyes

Un conjunto pierde el texto repetido. Usa conteos por bloque normalizado para que la desaparición de un aviso repetido siga siendo un cambio. La comparación ignora el orden de los bloques a propósito: mover un aviso sin cambios entre secciones no es una edición de texto en este proyecto. Ordena las filas de salida para informes estables.

```figure
pj-web-change-brief-2
```

## Recorre un ejemplo

Antes contiene A, A, B; después contiene A, B, C. El informe quita una aparición de A, agrega una C y cuenta dos bloques sin cambios. Reordenar A y B por sí solo no cambia ni el informe ni el hash de contenido.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Conserva el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `CanonicalURL(raw string) (string, error)`
- `NewSnapshot(rawURL, input string, ignores []string) (Snapshot, error)`
- `Compare(before, after Snapshot) (Brief, error)`

Canonicaliza las URL HTTP(S) rechazando credenciales, pasando el host a minúsculas, quitando fragmentos y poniendo `/` para una ruta vacía. Conserva las cadenas de consulta. Compara solo instantáneas con exactamente la misma URL canónica. Calcula el hash SHA-256 de la serialización JSON de los bloques ordenados. Las entradas agregadas y eliminadas contienen texto y conteo; los conteos sin cambios conservan las apariciones.

Mantén pasando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje, dejando cerrada la solución de referencia mientras recorres el ejemplo.

## Pistas y casos de fallo

Construye dos mapas de conteos por bloque y después usa el mínimo para las apariciones sin cambios y las diferencias positivas para agregados y eliminados. La serialización JSON evita la ambigüedad entre un solo bloque con separadores y varios bloques.

## Ejecuta tu etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py web-change-brief --init my-web-change-brief
python3 scripts/project_test.py web-change-brief --stage 2 --path my-web-change-brief
```

El espacio de trabajo inicial lanza a propósito un error de implementación. La inicialización posterior conserva tu fuente en lugar de reemplazarla. Un resultado aprobado exige que se ejecuten todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Por qué un hash de contenido no establece quién publicó la página ni cuándo? ¿Qué cambios son invisibles a propósito cuando se ignora el orden?

## Conéctalo al artefacto terminado

Alcance: un informe de cambios independiente, changes.json y una instantánea baseline.json reutilizable. El extractor es un escáner de bloques legibles deliberadamente limitado, no un DOM HTML5 ni un navegador. No ejecuta JavaScript, no evalúa visibilidad CSS ni obtiene recursos enlazados. El orden de los bloques se ignora; se conservan los conteos de texto repetido. Filtrar frases puede ocultar cambios útiles, así que usa la misma política explícita de filtro para ambas instantáneas.

Después de completar el proyecto, prueba tus propias entradas:

```bash
cd my-web-change-brief
go run . --before fixtures/before.html --after fixtures/after.html --url https://example.invalid/makerspace --out ./web-change-output
```

Agrega un informe aparte de cambios de orden usando un algoritmo de secuencias. Mantén distintas las adiciones de texto para que un párrafo movido no se convierta en una eliminación más una adición engañosas.

## Referencia principal

[Documentación oficial de la API](https://pkg.go.dev/net/http). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
