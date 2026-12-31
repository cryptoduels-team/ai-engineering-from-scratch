# Organizador de rutas de marcadores

Ayuda a quien lee a recuperar una colección útil de un montón de marcadores exportados. Normaliza las URL de forma conservadora, fusiona duplicados exactos, puntúa temas definidos por el usuario a partir de títulos y notas guardados, y exporta una ruta de lectura editable en HTML y JSON.

Construyes una página de ruta de lectura independiente y `bookmarks.json` con las URL originales retenidas.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes, ni clave de API, ni cuenta de red, ni proveedor.

```bash
cd projects/bookmark-path-organizer/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. Exporta `bookmarks.json`, `progress.json` y `report.html`. Pasa un archivo de progreso descargado como tercer argumento para retomar su orden editado y sus casillas marcadas.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py bookmark-path-organizer --init my-bookmark-path-organizer
python3 scripts/project_test.py bookmark-path-organizer --stage 1 --path my-bookmark-path-organizer --strict
python3 scripts/project_test.py bookmark-path-organizer --all --path my-bookmark-path-organizer --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores agregan comportamiento en el mismo archivo.

1. [Importa marcadores con su jerarquía original](stages/01-import-hierarchy/docs/en.md)
2. [Normaliza enlaces y explica los grupos de duplicados](stages/02-explain-duplicates/docs/en.md)
3. [Ordena temas y arma una ruta de lectura](stages/03-rank-reading-path/docs/en.md)
4. [Exporta una colección editable y un archivo de progreso](stages/04-export-progress/docs/en.md)

## Contratos e integración

- `importBookmarks(input: unknown): Bookmark[]`
- `normalizeURL(value: string): string; groupDuplicates(items: Bookmark[]): Group[]`
- `readingPath(groups: Group[], topics: Record<string,string[]>): Reading[]`
- `applyProgress(items: Reading[], value?: unknown): {items: Reading[]; progress: Progress}; renderCollection(items: Reading[], progress: Progress): string`

Lee la documentación de cada etapa para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa TypeScript. El HTML se ejecuta localmente y sus descargas de revisión se pueden devolver a la CLI cuando esté documentado; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py bookmark-path-organizer --all --solution --strict
```

El importador consume el árbol JSON de carpetas documentado, no HTML arbitrario de navegador. La igualdad de URL está orientada al documento porque se eliminan los fragmentos; las cadenas de consulta siguen siendo significativas. El ordenamiento usa tokens léxicos, no un modelo remoto. Los enlaces nunca se solicitan.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado al aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
