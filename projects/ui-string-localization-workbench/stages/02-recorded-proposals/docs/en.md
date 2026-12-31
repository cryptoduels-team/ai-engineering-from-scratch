# Genera propuestas de traducción acotadas

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Acota las propuestas de traducción registradas e informa de los problemas de contrato antes de la revisión.

## Contrato público

```typescript
proposeTranslations(messages:Message[],recorded:unknown,locale:string):Proposal[]
```

Valida la configuración regional con Intl.Locale. Las propuestas registradas son cadenas indexadas por clave, cada una de 1..2000 caracteres. Las claves desconocidas fallan; las claves ausentes producen una traducción nula y un problema de propuesta ausente. Conserva los marcadores exactamente como multiconjunto y expón los problemas de sintaxis y de discrepancia. Devuelve `{key,translation,issues,needsContext}`.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de función, la CLI y casos de entrada originales. Cambia `main.ts`; la CLI ya está suministrada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo de aprendizaje seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

La propuesta de muestra para borrow.count omite {count}, así que recibe Placeholder multiset changed. borrow.return no tiene problema de marcador pero sigue siendo ambiguo, porque Return podría describir una acción o una navegación.

```figure
pj-ui-string-localization-workbench-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; la evaluación ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py ui-string-localization-workbench --init my-ui-string-localization-workbench
python3 scripts/project_test.py ui-string-localization-workbench --stage 2 --path my-ui-string-localization-workbench --strict
```

Inicializa una vez. La primera etapa recién inicializada falla a propósito con un error nombrado de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas aparte; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Una propuesta no se aprueba automáticamente. Los marcadores ausentes son fallos visibles aunque la traducción se lea con naturalidad.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-ui-string-localization-workbench
node cli.ts sample.json output
```

JSON de configuración regional revisado, una vista previa interactiva de mensajes y unresolved-strings.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un adaptador real de proveedor que registre proveedor/versión y nunca se salte la revisión.

Alcance: las traducciones son propuestas originales registradas y suministradas en la entrada, no una integración con un proveedor en vivo ni una garantía de calidad. Este subconjunto didáctico admite marcadores simples con nombre, no mensajes ICU. Las etiquetas de idioma afectan a los metadatos de idioma de la vista previa; quien revisa juzga el significado de la traducción.
