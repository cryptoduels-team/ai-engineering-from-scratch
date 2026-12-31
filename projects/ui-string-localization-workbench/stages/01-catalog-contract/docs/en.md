# Lee claves de mensaje, marcadores y contexto

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Registra claves estables y contratos de interpolación exactos antes de traducir.

## Contrato público

```typescript
placeholders(text:string):string[]; readCatalog(value:unknown):Message[]
```

El catálogo asigna claves a `{text,context,ambiguous?}`. Las claves empiezan por una letra y contienen letras, números, punto, guion bajo y guion; los nombres reservados de prototipo fallan. Exige texto y contexto no vacíos. Admite solo marcadores simples `{name}`, y devuelve un multiconjunto ordenado que incluye duplicados. Rechaza las llaves sin pareja o anidadas y la sintaxis de plural ICU.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de función, la CLI y casos de entrada originales. Cambia `main.ts`; la CLI ya está suministrada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo de aprendizaje seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El recuento de mensajes tiene el texto `You selected {count} tools` y un contexto que describe su posición como resumen. El multiconjunto de marcadores almacenado es ["{count}"]. Una traducción que pierda la cuenta no puede aprobarse.

```figure
pj-ui-string-localization-workbench-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; la evaluación ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py ui-string-localization-workbench --init my-ui-string-localization-workbench
python3 scripts/project_test.py ui-string-localization-workbench --stage 1 --path my-ui-string-localization-workbench --strict
```

Inicializa una vez. La primera etapa recién inicializada falla a propósito con un error nombrado de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas aparte; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Dos apariciones de {count} exigen dos apariciones traducidas. El contexto es obligatorio para los textos breves y ambiguos de la interfaz.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-ui-string-localization-workbench
node cli.ts sample.json output
```

JSON de configuración regional revisado, una vista previa interactiva de mensajes y unresolved-strings.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un analizador de ICU como extensión aparte con sus propios contratos.

Alcance: las traducciones son propuestas originales registradas y suministradas en la entrada, no una integración con un proveedor en vivo ni una garantía de calidad. Este subconjunto didáctico admite marcadores simples con nombre, no mensajes ICU. Las etiquetas de idioma afectan a los metadatos de idioma de la vista previa; quien revisa juzga el significado de la traducción.
