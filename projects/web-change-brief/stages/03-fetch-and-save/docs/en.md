# Obtén una página sin perder la línea base

> Acota el trabajo HTTP en vivo y verifica la integridad de la instantánea guardada.

**Tipo:** Construcción  
**Lenguaje:** Go  
**Etapa:** 3 de 4  
**Tiempo:** Unas 2 horas

## Qué construyes

Una obtención fallida no debe convertirse en la siguiente línea base. Obtén y valida primero; calcula y escribe el informe; reemplaza una línea base anterior solo mediante una acción explícita. La CLI hace esto una vez por invocación. No crea un monitor recurrente.

```figure
pj-web-change-brief-3
```

## Recorre un ejemplo

Una página que devuelve HTTP 503 falla antes de analizarse. Una respuesta HTML exitosa de más de 2 MB también falla. Una redirección a otro host exige una URL nueva explícita. Una línea base guardada válida hace el viaje de ida y vuelta por JSON, mientras que cambiar el texto de sus bloques sin actualizar el resumen hace fallar `LoadSnapshot`.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Conserva el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `FetchHTML(ctx context.Context, rawURL string, client *http.Client) (string, error)`
- `SaveSnapshot(path string, snapshot Snapshot) error`
- `LoadSnapshot(path string) (Snapshot, error)`

Acepta solo URL HTTP(S) sin credenciales, estado 200 y `text/html` o `application/xhtml+xml`. Lee hasta un límite de `MaxHTMLBytes+1` para detectar desbordamiento. Aplica cancelación y un tiempo límite de cliente de 15 segundos por defecto, con como máximo tres solicitudes y redirecciones al mismo host (incluido un puerto explícito sin cambios). Cuando la URL seleccionada usa HTTPS, toda redirección debe mantener HTTPS. Una URL HTTP elegida explícitamente sigue siendo compatible. Guarda mediante un archivo temporal en el mismo directorio seguido de un renombrado. La carga valida la URL canónica y la suma de verificación del contenido.

Mantén pasando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje, dejando cerrada la solución de referencia mientras recorres el ejemplo.

## Pistas y casos de fallo

Usa `httptest.NewServer` para probar respuestas reales sin internet. Prueba el tiempo límite y la cancelación por separado del manejo de estados. Un archivo temporal en el mismo directorio mantiene la semántica de renombrado local a un solo sistema de archivos. Borra los archivos temporales incluso ante errores.

## Ejecuta tu etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py web-change-brief --init my-web-change-brief
python3 scripts/project_test.py web-change-brief --stage 3 --path my-web-change-brief
```

El espacio de trabajo inicial lanza a propósito un error de implementación. La inicialización posterior conserva tu fuente en lugar de reemplazarla. Un resultado aprobado exige que se ejecuten todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Una obtención exitosa significa que viste contenido producido por JavaScript del lado del cliente? ¿Qué comportamiento del servidor o del límite de tasa debe seguir siendo visible para quien ejecuta esta herramienta?

## Conéctalo al artefacto terminado

Alcance: un informe de cambios independiente, changes.json y una instantánea baseline.json reutilizable. El extractor es un escáner de bloques legibles deliberadamente limitado, no un DOM HTML5 ni un navegador. No ejecuta JavaScript, no evalúa visibilidad CSS ni obtiene recursos enlazados. El orden de los bloques se ignora; se conservan los conteos de texto repetido. Filtrar frases puede ocultar cambios útiles, así que usa la misma política explícita de filtro para ambas instantáneas.

Después de completar el proyecto, prueba tus propias entradas:

```bash
cd my-web-change-brief
go run . --before fixtures/before.html --after fixtures/after.html --url https://example.invalid/makerspace --out ./web-change-output
```

Admite solicitudes condicionales con `ETag` o `Last-Modified`, conservando la distinción entre contenido sin cambios, una solicitud fallida y una página vacía. Mantén la programación fuera de la función de obtención.

## Referencia principal

[Documentación oficial de la API](https://pkg.go.dev/net/http). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
