# Mesa de reescritura en lenguaje llano

Ayuda a un autor técnico a revisar prosa densa con medidas visibles de oraciones y vocabulario, términos protegidos y un proveedor real de reescritura opcional. Compara párrafos originales y propuestos, expone números cambiados y definiciones faltantes, y exporta solo las revisiones aceptadas por el autor con un registro de cambios en Markdown.

Construyes Markdown aceptado, una comparación HTML por párrafos y revision-decisions.json.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes ni tener clave de API, cuenta de red o proveedor.

```bash
cd projects/plain-language-rewrite-desk/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es output/report.html. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py plain-language-rewrite-desk --init my-plain-language-rewrite-desk
python3 scripts/project_test.py plain-language-rewrite-desk --stage 1 --path my-plain-language-rewrite-desk --strict
python3 scripts/project_test.py plain-language-rewrite-desk --all --path my-plain-language-rewrite-desk --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores añaden comportamiento en el mismo archivo.

1. [Segmenta la prosa y registra términos y hechos protegidos](stages/01-record-facts/docs/en.md)
2. [Produce párrafos candidatos más simples](stages/02-propose-rewrites/docs/en.md)
3. [Compara omisiones, números y medidas de legibilidad](stages/03-compare-facts/docs/en.md)
4. [Exporta las revisiones aceptadas y un registro de cambios](stages/04-accepted-export/docs/en.md)

## Contratos e integración

- `segmentProse(text:string,protectedTerms?:string[]):Paragraph[]`
- `proposeParagraphs(paragraphs:Paragraph[],recorded?:Record<string,string>):{id,candidate,method}[]`
- `measures(text:string):{words,sentences,averageWords,longWords}; compareParagraphs(paragraphs,proposals,definitions?):Comparison[]`
- `exportRevisions(comparisons,value?):{markdown,changeRecord,decisions,unresolved}; renderDesk(comparisons,state):string`

Lee la documentación de las etapas para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa de TypeScript. El HTML se ejecuta localmente y sus descargas de revisión pueden pasarse de vuelta a la CLI cuando se documenten; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py plain-language-rewrite-desk --all --solution --strict
```

La línea base usa sustituciones deterministas de frases y propuestas de autor registradas. No se incluye ningún adaptador de modelo en vivo. Las comprobaciones numéricas, de términos protegidos y de definiciones son salvaguardas léxicas, no una prueba de que se preserve cada hecho o matiz. El autor revisa el significado.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado de aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
