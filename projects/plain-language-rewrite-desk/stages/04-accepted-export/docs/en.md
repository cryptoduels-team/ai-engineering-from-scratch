# Exporta revisiones aceptadas y un registro de cambios

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Aplica solo las propuestas aceptadas explícitamente y verificadas en cuanto a hechos, y conserva todo el texto original restante.

## Contrato público

```typescript
exportRevisions(comparisons,value?):{markdown,changeRecord,decisions,unresolved}; renderDesk(comparisons,state):string
```

Una revisión `{schemaVersion:1,decisions:[{id,decision:"accept"|"reject"|"pending",candidate}]}` vincula las decisiones al texto exacto del candidato. Las decisiones desconocidas, duplicadas o caducadas fallan. Una aceptación con problemas falla. Los párrafos pendientes y rechazados conservan el texto original. Exporta accepted.md, changes.md, las decisiones versionadas y los ids pendientes.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y las entradas originales de prueba. Cambia `main.ts`; la CLI ya viene provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Acepta p1 y rechaza p2 en la interfaz, descarga las decisiones y vuelve a ejecutar. accepted.md contiene el primer párrafo más corto y el original segundo sin cambios. Una revisión modificada que acepta p2 es rechazada por la CLI.

```figure
pj-plain-language-rewrite-desk-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py plain-language-rewrite-desk --init my-plain-language-rewrite-desk
python3 scripts/project_test.py plain-language-rewrite-desk --stage 4 --path my-plain-language-rewrite-desk --strict
```

Inicializa una sola vez. La primera etapa en un espacio nuevo falla de forma intencionada con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar la demostración por sí sola no basta.

## Casos de fallo y pistas

Una aprobación anterior no puede arrastrarse a un texto de propuesta cambiado. Volver a comprobar al importar la CLI protege la frontera aunque se edite un archivo descargado.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-plain-language-rewrite-desk
node cli.ts sample.json output
```

Markdown aceptado, una comparación HTML por párrafos y revision-decisions.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina. Pasa el revision-decisions.json descargado como tercer argumento de la CLI. accepted.md es un documento completo: los párrafos aceptados usan las revisiones; los pendientes y rechazados conservan los originales.

## Amplía la solución

Registra la identidad de quien revisa y las marcas de tiempo que proporcione el autor.

Alcance: La base usa sustituciones deterministas de frases y propuestas registradas por el autor. No se incluye ningún adaptador de modelo en vivo. Las comprobaciones de números, términos protegidos y definiciones son salvaguardas léxicas, no una prueba de que cada hecho o matiz se conserve. El autor revisa el significado.
