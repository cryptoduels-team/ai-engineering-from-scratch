# Revisa las explicaciones y el orden de lectura

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Aplica una revisión del autor sin perder las relaciones originales del grafo.

## Contrato público

```typescript
reviewGraph(graph: Graph, value?: unknown): {schemaVersion:1;graph:Graph;order:string[];reviewed:boolean}
```

La revisión opcional `{schemaVersion:1,order,reviewed,explanations?:Record<string,string>}` debe contener cada nodo una sola vez. Las explicaciones conocidas se pueden reemplazar por texto no vacío; las aristas permanecen sin cambios. Si no hay revisión, usa el orden candidato y reviewed:false. Devuelve una copia profunda.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya viene incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Quien revisa puede elegir collect,check,clarify,share y explicar primero la rama sin etiqueta. El orden es una permutación completa; un check duplicado no puede sustituir a share.

```figure
pj-diagram-reading-companion-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py diagram-reading-companion --init my-diagram-reading-companion
python3 scripts/project_test.py diagram-reading-companion --stage 3 --path my-diagram-reading-companion --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

No etiquetes como revisado un orden que no lo está. Rechaza los identificadores obsoletos y las explicaciones vacías.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-diagram-reading-companion
node cli.ts sample.json output
```

Obtendrás un recorrido HTML navegable del diagrama y un manifiesto del grafo revisado. Abre `output/report.html` e inspecciona los archivos asociados legibles por máquina.

## Amplía la solución

Añade un registro de cambios de explicaciones para la revisión colaborativa.

Alcance: Las relaciones del grafo se escriben explícitamente; la herramienta no infiere significado a partir de la geometría del SVG ni afirma comprender imágenes. El SVG admitido es un subconjunto de dibujo seguro y acotado. El orden de lectura es una propuesta revisable, no una prueba de pedagogía.
