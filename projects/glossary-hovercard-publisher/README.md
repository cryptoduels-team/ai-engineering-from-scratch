# Publicador de tarjetas de glosario

Ayuda a un educador a agregar definiciones contextuales a una lección HTML existente mediante un glosario revisado y coincidencia de la frase más larga. Conserva el código y los enlaces, admite definiciones accesibles por teclado y exporta una lección anotada independiente con un archivo de glosario reutilizable.

Construyes una lección HTML anotada, glossary.json y un informe de cobertura de términos.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes, ni clave de API, ni cuenta de red, ni proveedor.

```bash
cd projects/glossary-hovercard-publisher/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es output/report.html. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py glossary-hovercard-publisher --init my-glossary-hovercard-publisher
python3 scripts/project_test.py glossary-hovercard-publisher --stage 1 --path my-glossary-hovercard-publisher --strict
python3 scripts/project_test.py glossary-hovercard-publisher --all --path my-glossary-hovercard-publisher --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores agregan comportamiento en el mismo archivo.

1. [Valida términos, alias y definiciones originales](stages/01-validate-glossary/docs/en.md)
2. [Empareja frases dentro de nodos de texto elegibles](stages/02-match-text/docs/en.md)
3. [Renderiza definiciones accesibles en contexto](stages/03-accessible-definitions/docs/en.md)
4. [Exporta la lección y el paquete de glosario reutilizable](stages/04-publish-bundle/docs/en.md)

## Contratos e integración

- `validateGlossary(value: unknown): Term[]`
- `matchTerms(text: string, terms: Term[]): Match[]`
- `annotateLesson(html: string, terms: Term[]): {html: string; coverage: Coverage[]}`
- `publishGlossary(lesson: string, terms: Term[]): {html: string; glossary: Term[]; coverage: Coverage[]}`

Lee la documentación de cada etapa para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa TypeScript. El HTML se ejecuta localmente y sus descargas de revisión se pueden devolver a la CLI cuando esté documentado; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py glossary-hovercard-publisher --all --solution --strict
```

El HTML de entrada es un fragmento balanceado dentro de un subconjunto deliberadamente pequeño, no una página web arbitraria. Las frases nunca cruzan elementos ni límites de entidad. Los botones nativos aportan la interacción por teclado; la calidad del glosario sigue siendo una decisión editorial.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado al aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
