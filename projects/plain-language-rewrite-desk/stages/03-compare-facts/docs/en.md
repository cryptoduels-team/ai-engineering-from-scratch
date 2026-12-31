# Compara omisiones, números y medidas de legibilidad

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Compara los cambios de edición observables y expón las violaciones registradas de hechos.

## Contrato público

```typescript
measures(text:string):{words,sentences,averageWords,longWords}; compareParagraphs(paragraphs,proposals,definitions?):Comparison[]
```

Exige exactamente una propuesta por párrafo. Cuenta tokens de palabra Unicode, oraciones separadas por puntuación, medias de palabras por oración redondeadas a 2 decimales y palabras de más de 8 caracteres. Los problemas informan de un multiconjunto numérico cambiado, un término protegido exacto ausente y una frase de definición requerida ausente sin distinguir mayúsculas. Devuelve original/candidato, medidas antes/después y los problemas.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y las entradas originales de prueba. Cambia `main.ts`; la CLI ya viene provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

La segunda propuesta de la muestra cambia 15% por 10% y pierde la frase exacta de definición requerida. Ambos problemas siguen a la vista aunque la medida de longitud de oración disminuya.

```figure
pj-plain-language-rewrite-desk-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py plain-language-rewrite-desk --init my-plain-language-rewrite-desk
python3 scripts/project_test.py plain-language-rewrite-desk --stage 3 --path my-plain-language-rewrite-desk --strict
```

Inicializa una sola vez. La primera etapa en un espacio nuevo falla de forma intencionada con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar la demostración por sí sola no basta.

## Casos de fallo y pistas

Una media más baja no es prueba de comprensión. Un literal numérico cambiado de 15% a 10% debe bloquear la aceptación aunque la prosa parezca más simple.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-plain-language-rewrite-desk
node cli.ts sample.json output
```

Markdown aceptado, una comparación HTML por párrafos y revision-decisions.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade una lista de verificación humana de significado sin pretender que las comprobaciones léxicas cubran cada omisión.

Alcance: La base usa sustituciones deterministas de frases y propuestas registradas por el autor. No se incluye ningún adaptador de modelo en vivo. Las comprobaciones de números, términos protegidos y definiciones son salvaguardas léxicas, no una prueba de que cada hecho o matiz se conserve. El autor revisa el significado.
