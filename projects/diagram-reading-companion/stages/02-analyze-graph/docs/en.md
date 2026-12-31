# Identifica ramas y ciclos y propone un orden de lectura

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Mantén visibles las ramas y los ciclos, en lugar de aplanar un grafo en una lista engañosa.

## Contrato público

```typescript
analyzeGraph(graph: Graph): Analysis
```

Devuelve `{order,branches,cycles,unreachable}`. Visita las raíces (grado de entrada cero) en el orden de los nodos, en profundidad y siguiendo el orden de las aristas; después visita los nodos restantes. Una rama tiene más de un destino saliente. Los ciclos son caminos de arista atrás del DFS con el inicio repetido al final, no una enumeración de todos los ciclos simples. Unreachable enumera los nodos a los que no se llega desde ninguna raíz de grado de entrada cero.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya viene incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

collect -> check se ramifica hacia share y clarify. El orden candidato es collect,check,share,clarify. Añadir clarify -> check crea el ciclo de arista atrás [check,clarify,check] y conserva todos los nodos.

```figure
pj-diagram-reading-companion-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py diagram-reading-companion --init my-diagram-reading-companion
python3 scripts/project_test.py diagram-reading-companion --stage 2 --path my-diagram-reading-companion --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Un componente formado solo por un ciclo no tiene raíz, pero aun así pertenece al orden candidato. Marca los nodos visitados antes de seguir las aristas.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-diagram-reading-companion
node cli.ts sample.json output
```

Obtendrás un recorrido HTML navegable del diagrama y un manifiesto del grafo revisado. Abre `output/report.html` e inspecciona los archivos asociados legibles por máquina.

## Amplía la solución

Ofrece el orden en anchura como alternativa revisada de forma explícita.

Alcance: Las relaciones del grafo se escriben explícitamente; la herramienta no infiere significado a partir de la geometría del SVG ni afirma comprender imágenes. El SVG admitido es un subconjunto de dibujo seguro y acotado. El orden de lectura es una propuesta revisable, no una prueba de pedagogía.
