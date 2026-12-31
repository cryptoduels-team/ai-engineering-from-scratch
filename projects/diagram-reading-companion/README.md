# Acompañante de lectura de diagramas

Ayuda a un educador a convertir un diagrama SVG creado para este proyecto y un manifiesto explícito de nodos y aristas en una explicación navegable por teclado. Comprueba que los nodos referenciados existan, expone ramas y ciclos, deja que el autor revise el orden de lectura y exporta un recorrido HTML accesible más el grafo en JSON.

Construyes un recorrido HTML navegable del diagrama y un manifiesto de grafo revisado.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes ni tener clave de API, cuenta de red o proveedor.

```bash
cd projects/diagram-reading-companion/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es output/report.html. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py diagram-reading-companion --init my-diagram-reading-companion
python3 scripts/project_test.py diagram-reading-companion --stage 1 --path my-diagram-reading-companion --strict
python3 scripts/project_test.py diagram-reading-companion --all --path my-diagram-reading-companion --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores añaden comportamiento en el mismo archivo.

1. [Carga un SVG y valida los nodos y aristas declarados](stages/01-load-diagram/docs/en.md)
2. [Calcula ramas, ciclos y un orden de lectura candidato](stages/02-analyze-graph/docs/en.md)
3. [Revisa explicaciones y orden de lectura](stages/03-review-explanations/docs/en.md)
4. [Exporta el recorrido navegable y los datos del grafo](stages/04-export-walkthrough/docs/en.md)

## Contratos e integración

- `loadDiagram(svg: string, value: unknown): {svg:string;graph:Graph}`
- `analyzeGraph(graph: Graph): Analysis`
- `reviewGraph(graph: Graph, value?: unknown): {schemaVersion:1;graph:Graph;order:string[];reviewed:boolean}`
- `renderWalkthrough(svg:string, review:ReturnType<typeof reviewGraph>):string`

Lee la documentación de las etapas para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa de TypeScript. El HTML se ejecuta localmente y sus descargas de revisión pueden pasarse de vuelta a la CLI cuando se documenten; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py diagram-reading-companion --all --solution --strict
```

Las relaciones del grafo se escriben de forma explícita; la herramienta no infiere significado de la geometría del SVG ni afirma comprensión de imágenes. El SVG admitido es un subconjunto de dibujo seguro y acotado. El orden de lectura es un candidato revisable, no una prueba de pedagogía.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado de aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
