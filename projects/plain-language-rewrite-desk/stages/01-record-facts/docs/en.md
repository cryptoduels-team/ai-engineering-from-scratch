# Segmenta la prosa y registra términos protegidos y hechos

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Separa los párrafos y registra los hechos que las revisiones posteriores deben conservar.

## Contrato público

```typescript
segmentProse(text:string,protectedTerms?:string[]):Paragraph[]
```

Divide por líneas en blanco, recorta cada párrafo no vacío y asigna p1,p2,... Devuelve `{id,text,numbers,protectedTerms}`. Los números son expresiones numéricas literales ordenadas, con porcentaje opcional o unidades comunes km,cm,mm,ms,kg,m,s. Los términos protegidos son cadenas exactas sensibles a mayúsculas presentes en ese párrafo.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y las entradas originales de prueba. Cambia `main.ts`; la CLI ya viene provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El párrafo `A projection uses 15%.` registra numbers ["15%"] y protectedTerms ["projection"]. Las líneas en blanco crean nuevas identidades; un simple salto de línea no lo hace.

```figure
pj-plain-language-rewrite-desk-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py plain-language-rewrite-desk --init my-plain-language-rewrite-desk
python3 scripts/project_test.py plain-language-rewrite-desk --stage 1 --path my-plain-language-rewrite-desk --strict
```

Inicializa una sola vez. La primera etapa en un espacio nuevo falla de forma intencionada con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar la demostración por sí sola no basta.

## Casos de fallo y pistas

Las apariciones numéricas repetidas importan; usa un multiconjunto, no solo un conjunto. Estas comprobaciones no pueden establecer equivalencia semántica.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-plain-language-rewrite-desk
node cli.ts sample.json output
```

Markdown aceptado, una comparación HTML por párrafos y revision-decisions.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade extractores de fechas e identificadores con pruebas explícitas.

Alcance: La base usa sustituciones deterministas de frases y propuestas registradas por el autor. No se incluye ningún adaptador de modelo en vivo. Las comprobaciones de números, términos protegidos y definiciones son salvaguardas léxicas, no una prueba de que cada hecho o matiz se conserve. El autor revisa el significado.
