# Exporta el recorrido navegable y los datos del grafo

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Conecta botones de nodo que reciben el foco con la imagen escrita por el autor y exporta una revisión reutilizable.

## Contrato público

```typescript
renderWalkthrough(svg:string, review:ReturnType<typeof reviewGraph>):string
```

La página independiente incluye el SVG validado, un editor de explicaciones por nodo, los controles Anterior/Siguiente, un orden editable, la evidencia de ramas y ciclos y la descarga de graph-review.json. Esa descarga la aceptan reviewGraph y el tercer argumento de la CLI.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya viene incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Edita la explicación de clarify, marca el orden como revisado y descarga graph-review.json. Vuelve a ejecutar la CLI con ese archivo e inspecciona graph.json para ver reviewed:true y el texto revisado.

```figure
pj-diagram-reading-companion-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py diagram-reading-companion --init my-diagram-reading-companion
python3 scripts/project_test.py diagram-reading-companion --stage 4 --path my-diagram-reading-companion --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Usa identificadores de elemento seguros, ya validados al importar. El texto se inserta con textContent y el JSON debe escapar los delimitadores de script.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-diagram-reading-companion
node cli.ts sample.json output
```

Obtendrás un recorrido HTML navegable del diagrama y un manifiesto del grafo revisado. Abre `output/report.html` e inspecciona los archivos asociados legibles por máquina. Ejecuta `node cli.ts sample.json reviewed-output graph-review.json` después de editar la página. graph.json registra el estado de revisión, el texto revisado de la explicación y el orden exacto.

## Amplía la solución

Añade descripciones para lectura en voz alta con las API de accesibilidad del navegador.

Alcance: Las relaciones del grafo se escriben explícitamente; la herramienta no infiere significado a partir de la geometría del SVG ni afirma comprender imágenes. El SVG admitido es un subconjunto de dibujo seguro y acotado. El orden de lectura es una propuesta revisable, no una prueba de pedagogía.
