# Bloc de autocompletado de vocabulario

Ayuda a quien escribe a reutilizar su propia terminología con un pequeño modelo local de autocompletado construido a partir de conteos de tokens, prefijos e historiales breves de palabras. Muestra la evidencia detrás de cada sugerencia y exporta un bloc de escritura interactivo más un modelo de vocabulario portable para otro editor.

Construyes una página local de escritura con autocompletado y `vocabulary-model.json`.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes, ni clave de API, ni cuenta de red, ni proveedor.

```bash
cd projects/vocabulary-autocomplete-pad/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es `output/report.html`. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py vocabulary-autocomplete-pad --init my-vocabulary-autocomplete-pad
python3 scripts/project_test.py vocabulary-autocomplete-pad --stage 1 --path my-vocabulary-autocomplete-pad --strict
python3 scripts/project_test.py vocabulary-autocomplete-pad --all --path my-vocabulary-autocomplete-pad --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores agregan comportamiento en el mismo archivo.

1. [Tokeniza un corpus y cuenta historiales de palabras](stages/01-count-histories/docs/en.md)
2. [Ordena candidatos por prefijo y palabra siguiente](stages/02-rank-candidates/docs/en.md)
3. [Acepta sugerencias en un bloc de escritura](stages/03-accept-suggestions/docs/en.md)
4. [Exporta el modelo aprendido y la función de editor](stages/04-portable-model/docs/en.md)

## Contratos e integración

- `tokenize(text: string): string[]; train(corpus: unknown): Model`
- `suggest(model: Model, prefix: string, history?: string[], limit?: number): Suggestion[]`
- `completeText(model: Model, text: string, limit?: number): {prefix:string;history:string[];suggestions:Suggestion[]}; acceptSuggestion(text:string,prefix:string,word:string):string`
- `importModel(value: unknown): Model; renderPad(model: Model, initial?: string): string`

Lee la documentación de cada etapa para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa TypeScript. El HTML se ejecuta localmente y sus descargas de revisión se pueden devolver a la CLI cuando esté documentado; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py vocabulary-autocomplete-pad --all --solution --strict
```

Este es un modelo de lenguaje local transparente basado en conteos, no un LLM alojado. Sugiere un único token siguiente con hasta dos tokens de contexto. El editor del navegador opera al final de la entrada. No se implica ningún adaptador de proveedor.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado al aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
