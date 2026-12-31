# Renderiza definiciones accesibles en contexto

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Inserta definiciones operables por teclado sin cambiar el código ni los enlaces.

## Contrato público

```typescript
annotateLesson(html: string, terms: Term[]): {html: string; coverage: Coverage[]}
```

Usa el subconjunto acotado y documentado de fragmentos HTML. El texto elegible excluye ancestros `a`, `pre` y `code`. Los botones nativos exponen las definiciones por teclado y puntero. Cada botón y su definición, oculta inicialmente, usan envoltorios `span`, así las anotaciones siguen siendo válidas dentro de párrafos, encabezados y énfasis. Mantén `aria-expanded` sincronizado con el estado oculto de la definición al alternar. La cobertura es un `{id,term,count}` por término del glosario, incluidos los que tienen cero coincidencias. Las entidades dividen los tramos emparejados. Exige anidamiento balanceado y atributos permitidos entre comillas.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Para `<p>Map</p><code>map</code><a href="https://example.invalid">map</a>`, la cobertura es 1. Solo el párrafo recibe un botón de divulgación en línea y un `span` de definición; el código y el enlace quedan literalmente intactos.

```figure
pj-glossary-hovercard-publisher-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py glossary-hovercard-publisher --init my-glossary-hovercard-publisher
python3 scripts/project_test.py glossary-hovercard-publisher --stage 3 --path my-glossary-hovercard-publisher --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Permite `p`, `h1`-`h4`, `ul`, `ol`, `li`, `em`, `strong`, `span`, `div`, `section`, `article`, `blockquote`, `code`, `pre`, `a`, `br` y `hr`. Atributos: `class`, `id`, `title`, `lang` y `href` en `a`. Solo enlaces HTTP(S) y fragmentos locales. Rechaza scripts, eventos, atributos sin comillas y anidamiento mal formado. Este es un analizador acotado, no un saneador de HTML general.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-glossary-hovercard-publisher
node cli.ts sample.json output
```

Una lección HTML anotada, glossary.json y un informe de cobertura de términos. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Usa un analizador de HTML mantenido si te extiendes más allá de este subconjunto probado explícitamente.

Alcance: el HTML de entrada es un fragmento balanceado dentro de un subconjunto deliberadamente pequeño, no una página web arbitraria. Las frases nunca cruzan elementos ni límites de entidad. Los botones nativos aportan la interacción por teclado; la calidad del glosario sigue siendo una decisión editorial.
