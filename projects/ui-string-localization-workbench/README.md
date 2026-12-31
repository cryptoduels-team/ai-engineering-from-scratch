# Mesa de trabajo de localización de cadenas de interfaz

Ayuda a un equipo pequeño de producto a localizar catálogos de mensajes JSON conservando claves estables, marcadores de variables y notas de contexto. Compara propuestas grabadas o reales de un proveedor en una vista previa de interfaz, exige revisar las cadenas ambiguas y exporta un catálogo de idioma aprobado y una cola de cadenas sin resolver.

Construyes JSON de idioma revisado, una vista previa interactiva de mensajes y unresolved-strings.json.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes ni tener clave de API, cuenta de red o proveedor.

```bash
cd projects/ui-string-localization-workbench/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es output/report.html. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py ui-string-localization-workbench --init my-ui-string-localization-workbench
python3 scripts/project_test.py ui-string-localization-workbench --stage 1 --path my-ui-string-localization-workbench --strict
python3 scripts/project_test.py ui-string-localization-workbench --all --path my-ui-string-localization-workbench --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores añaden comportamiento en el mismo archivo.

1. [Lee claves de mensaje, marcadores y contexto](stages/01-catalog-contract/docs/en.md)
2. [Genera propuestas de traducción acotadas](stages/02-recorded-proposals/docs/en.md)
3. [Previsualiza cadenas con los valores de interpolación suministrados](stages/03-message-preview/docs/en.md)
4. [Exporta el idioma aprobado y las preguntas sin resolver](stages/04-approved-catalog/docs/en.md)

## Contratos e integración

- `placeholders(text:string):string[]; readCatalog(value:unknown):Message[]`
- `proposeTranslations(messages:Message[],recorded:unknown,locale:string):Proposal[]`
- `previewMessage(template:string,values:Record<string,string|number>):string`
- `reviewTranslations(messages,proposals,value?):{catalog,unresolved,review}; renderWorkbench(messages,proposals,state,locale,values?):string`

Lee la documentación de las etapas para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa de TypeScript. El HTML se ejecuta localmente y sus descargas de revisión pueden pasarse de vuelta a la CLI cuando se documenten; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py ui-string-localization-workbench --all --solution --strict
```

Las traducciones son propuestas originales grabadas suministradas en la entrada, no una integración con un proveedor en vivo ni una garantía de calidad. Este subconjunto didáctico admite marcadores con nombre simples, no mensajes ICU. Las etiquetas de idioma afectan los metadatos del idioma en la vista previa; los revisores juzgan el significado de la traducción.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado de aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
