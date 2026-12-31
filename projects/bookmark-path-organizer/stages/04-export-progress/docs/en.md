# Exporta una colección editable y un archivo de progreso

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Lleva el orden de lectura y el avance entre una revisión en el navegador y el siguiente comando.

## Contrato público

```typescript
applyProgress(items: Reading[], value?: unknown): {items: Reading[]; progress: Progress}; renderCollection(items: Reading[], progress: Progress): string
```

`progress` es `{schemaVersion:1,order:string[],completed:string[]}`. `order` es una permutación completa de los ids actuales; `completed` contiene ids conocidos únicos. El navegador ofrece Mover arriba/abajo, casillas Leído y una descarga JSON. Todo el texto visible se escapa o se asigna con `textContent`.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Si los ids actuales son `["a","b"]`, la revisión `{schemaVersion:1,order:["b","a"],completed:["a"]}` dibuja `b` antes que `a` y marca `a` como leído. `["a","a"]` no es una permutación y debe fallar.

```figure
pj-bookmark-path-organizer-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py bookmark-path-organizer --init my-bookmark-path-organizer
python3 scripts/project_test.py bookmark-path-organizer --stage 4 --path my-bookmark-path-organizer --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Rechaza el progreso obsoleto en lugar de descartar en silencio ids desconocidos. Escapa el texto de cierre de script en el JSON incrustado.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-bookmark-path-organizer
node cli.ts sample.json output
```

Una página de ruta de lectura independiente y `bookmarks.json` con las URL originales retenidas. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina. Devuelve el progreso descargado con `node cli.ts sample.json resumed-output progress.json`; compara el nuevo `progress.json` y el orden mostrado.

## Extiéndelo

Fusiona progreso entre colecciones revisadas con un informe explícito de conflictos.

Alcance: el importador consume el árbol JSON de carpetas documentado, no HTML arbitrario de navegador. La igualdad de URL está orientada al documento porque se eliminan los fragmentos; las cadenas de consulta siguen siendo significativas. El ordenamiento usa tokens léxicos, no un modelo remoto. Los enlaces nunca se solicitan.
