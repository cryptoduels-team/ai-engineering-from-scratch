# Normaliza enlaces y explica los grupos de duplicados

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Explica exactamente por qué dos enlaces guardados apuntan al mismo documento.

## Contrato público

```typescript
normalizeURL(value: string): string; groupDuplicates(items: Bookmark[]): Group[]
```

Usa la representación WHATWG URL: host en minúsculas, quitar el puerto por defecto y quitar el fragmento. Conserva la consulta y su orden, las mayúsculas de la ruta y la barra final. Devuelve grupos `{url,items,reason}` en orden de primera aparición con los registros originales copiados.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

`https://EXAMPLE.invalid:443/maps#intro` y `https://example.invalid/maps#scale` se normalizan a `https://example.invalid/maps`. `?view=print` sigue siendo un grupo separado. La muestra importa 12 registros guardados en 11 grupos de documentos.

```figure
pj-bookmark-path-organizer-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py bookmark-path-organizer --init my-bookmark-path-organizer
python3 scripts/project_test.py bookmark-path-organizer --stage 2 --path my-bookmark-path-organizer --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Una consulta con aspecto de seguimiento puede cambiar una página. No elimines parámetros de consulta ni fusiones HTTP con HTTPS. Rechaza las credenciales.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-bookmark-path-organizer
node cli.ts sample.json output
```

Una página de ruta de lectura independiente y `bookmarks.json` con las URL originales retenidas. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Agrega una política explícita de parámetros de seguimiento aprobada por el usuario, con su propio recibo.

Alcance: el importador consume el árbol JSON de carpetas documentado, no HTML arbitrario de navegador. La igualdad de URL está orientada al documento porque se eliminan los fragmentos; las cadenas de consulta siguen siendo significativas. El ordenamiento usa tokens léxicos, no un modelo remoto. Los enlaces nunca se solicitan.
