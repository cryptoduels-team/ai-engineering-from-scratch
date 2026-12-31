# Importa marcadores con su jerarquía original

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Aplana un árbol de carpetas conservando las URL originales y cada carpeta ascendente.

## Contrato público

```typescript
importBookmarks(input: unknown): Bookmark[]
```

La entrada es un arreglo de carpetas `{title,children}` o marcadores `{id,title,url,notes?}`. Devuelve `{id,title,url,notes,folders:string[]}`. Los ids deben ser únicos; `notes` vale una cadena vacía por defecto. Valida URL HTTP(S) absolutas sin credenciales. Limita el anidamiento de carpetas a 32. La etapa 1 puede validar las URL directamente; `normalizeURL` se presenta en la etapa 2.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Una carpeta `Maps / Basics` que contiene el marcador `a` produce `folders:["Maps","Basics"]`; el `https://EXAMPLE.invalid/#intro` original permanece literal. Una entrada vacía devuelve `[]`.

```figure
pj-bookmark-path-organizer-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py bookmark-path-organizer --init my-bookmark-path-organizer
python3 scripts/project_test.py bookmark-path-organizer --stage 1 --path my-bookmark-path-organizer --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Rechaza ids duplicados, títulos ausentes, notas que no sean cadenas y protocolos inseguros. Recursa con una copia del arreglo de ancestros, no con un solo arreglo compartido.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-bookmark-path-organizer
node cli.ts sample.json output
```

Una página de ruta de lectura independiente y `bookmarks.json` con las URL originales retenidas. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Agrega un adaptador de importación para un formato de exportación de navegador manteniendo esta frontera tipada.

Alcance: el importador consume el árbol JSON de carpetas documentado, no HTML arbitrario de navegador. La igualdad de URL está orientada al documento porque se eliminan los fragmentos; las cadenas de consulta siguen siendo significativas. El ordenamiento usa tokens léxicos, no un modelo remoto. Los enlaces nunca se solicitan.
