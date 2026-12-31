# Propón versiones más sencillas de los párrafos

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Haz visible la fuente de la propuesta en lugar de presentar la edición determinista como razonamiento del modelo.

## Contrato público

```typescript
proposeParagraphs(paragraphs:Paragraph[],recorded?:Record<string,string>):{id,candidate,method}[]
```

Busca la propuesta guardada para el identificador de cada párrafo. Si no existe, aplica estas sustituciones al texto visible: in order to -> to, utilize -> use, approximately -> about, prior to -> before, subsequent to -> after, due to the fact that -> because, at this point in time -> now. Conserva la identidad del párrafo. Rechaza ids de propuesta desconocidos y candidatos vacíos.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y las entradas originales de prueba. Cambia `main.ts`; la CLI ya viene provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

`In order to utilize the map scale prior to measuring` se convierte en `to use the map scale before measuring`. El campo method dice sustituciones de frases visibles; no afirma que un LLM generó el candidato.

```figure
pj-plain-language-rewrite-desk-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py plain-language-rewrite-desk --init my-plain-language-rewrite-desk
python3 scripts/project_test.py plain-language-rewrite-desk --stage 2 --path my-plain-language-rewrite-desk --strict
```

Inicializa una sola vez. La primera etapa en un espacio nuevo falla de forma intencionada con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar la demostración por sí sola no basta.

## Casos de fallo y pistas

Alguna sustitución podría tocar términos protegidos; la etapa de comparación debe detectarlo. No aceptes ninguna propuesta en silencio.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-plain-language-rewrite-desk
node cli.ts sample.json output
```

Markdown aceptado, una comparación HTML por párrafos y revision-decisions.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un adaptador real de proveedor detrás de credenciales explícitas e informa de su modelo y versión por separado.

Alcance: La base usa sustituciones deterministas de frases y propuestas registradas por el autor. No se incluye ningún adaptador de modelo en vivo. Las comprobaciones de números, términos protegidos y definiciones son salvaguardas léxicas, no una prueba de que cada hecho o matiz se conserve. El autor revisa el significado.
