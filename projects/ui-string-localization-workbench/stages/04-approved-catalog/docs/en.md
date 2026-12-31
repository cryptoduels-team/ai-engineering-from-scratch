# Exporta la configuración regional aprobada y las preguntas sin resolver

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Exporta solo las traducciones aprobadas explícitamente, con sus comprobaciones de contexto.

## Contrato público

```typescript
reviewTranslations(messages,proposals,value?):{catalog,unresolved,review}; renderWorkbench(messages,proposals,state,locale,values?):string
```

La revisión `{schemaVersion:1,decisions:{[key]:{decision:"pending"|"approve"|"reject",translation,acknowledgeContext:boolean}}}` vincula cada decisión al texto exacto de la propuesta. La aprobación exige que no haya problemas y que se reconozca el contexto de las cadenas ambiguas. Las claves pendientes o rechazadas quedan en unresolved; se omiten de locale.json. La vista previa en el navegador permite editar variables y descargar la revisión.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de función, la CLI y casos de entrada originales. Cambia `main.ts`; la CLI ya está suministrada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo de aprendizaje seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Aprueba borrow.hello y reconoce el contexto antes de aprobar borrow.return. La configuración regional exportada contiene solo esas dos claves; borrow.count sigue sin resolver hasta que se corrija su propuesta registrada y se revise otra vez.

```figure
pj-ui-string-localization-workbench-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; la evaluación ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py ui-string-localization-workbench --init my-ui-string-localization-workbench
python3 scripts/project_test.py ui-string-localization-workbench --stage 4 --path my-ui-string-localization-workbench --strict
```

Inicializa una vez. La primera etapa recién inicializada falla a propósito con un error nombrado de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas aparte; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Vuelve a validar en la CLI las decisiones descargadas. Las traducciones obsoletas y los archivos de aprobación editados no deben saltarse los marcadores ni la ambigüedad.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-ui-string-localization-workbench
node cli.ts sample.json output
```

JSON de configuración regional revisado, una vista previa interactiva de mensajes y unresolved-strings.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina. Ejecuta `node cli.ts sample.json reviewed-output locale-review.json`; consume locale.json como un catálogo de clave a cadena. Las claves no aprobadas siguen ausentes, con los motivos en unresolved-strings.json.

## Amplía la solución

Usa la cola de sin resolver para planificar la siguiente pasada editorial.

Alcance: las traducciones son propuestas originales registradas y suministradas en la entrada, no una integración con un proveedor en vivo ni una garantía de calidad. Este subconjunto didáctico admite marcadores simples con nombre, no mensajes ICU. Las etiquetas de idioma afectan a los metadatos de idioma de la vista previa; quien revisa juzga el significado de la traducción.
