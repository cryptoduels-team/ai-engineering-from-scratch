# Carga un SVG y valida los nodos y las aristas declarados

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Comprueba que cada explicación escrita por el autor apunte a un elemento SVG real.

## Contrato público

```typescript
loadDiagram(svg: string, value: unknown): {svg:string;graph:Graph}
```

Los nodos del grafo son `{id,label,explanation}`; las aristas son `{from,to,label}`. Los identificadores son únicos y deben existir en el SVG. El SVG tiene como máximo 500000 caracteres y usa un subconjunto estructural probado: svg, g, rect, circle, ellipse, line, polyline, polygon, path, text, tspan, title, desc. Solo se admiten atributos de dibujo e identidad entrecomillados; se rechazan scripts, enlaces, foreignObject, eventos, style y fuentes de pintura url(). Conserva el SVG original si es seguro.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya viene incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Se puede referenciar el SVG `<rect id="check"/>` desde el nodo de grafo check. Un nodo llamado inspect sin un id SVG que le corresponda debe fallar antes de construir ningún recorrido.

```figure
pj-diagram-reading-companion-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py diagram-reading-companion --init my-diagram-reading-companion
python3 scripts/project_test.py diagram-reading-companion --stage 1 --path my-diagram-reading-companion --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Exige una única raíz svg equilibrada. Rechaza los extremos de arista desconocidos y los pares dirigidos duplicados. Este es un formato de SVG escrito por el autor y acotado, no una ingesta general de SVG.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-diagram-reading-companion
node cli.ts sample.json output
```

Obtendrás un recorrido HTML navegable del diagrama y un manifiesto del grafo revisado. Abre `output/report.html` e inspecciona los archivos asociados legibles por máquina.

## Amplía la solución

Añade un validador del lado del autor que resalte los metadatos que faltan.

Alcance: Las relaciones del grafo se escriben explícitamente; la herramienta no infiere significado a partir de la geometría del SVG ni afirma comprender imágenes. El SVG admitido es un subconjunto de dibujo seguro y acotado. El orden de lectura es una propuesta revisable, no una prueba de pedagogía.
