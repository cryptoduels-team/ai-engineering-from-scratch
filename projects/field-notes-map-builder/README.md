# Constructor de mapas de notas de campo

Ayuda a un grupo comunitario de mapeo a explorar observaciones suministradas como coordenadas, notas y fotos opcionales. Valida las ubicaciones, agrupa los registros cercanos con una regla de distancia explícita, conserva las observaciones originales durante la revisión y exporta GeoJSON con un mapa autónomo y una tabla de observaciones.

Construyes un FeatureCollection de GeoJSON, un mapa HTML autónomo y grupos de observaciones revisados.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes ni tener clave de API, cuenta de red o proveedor.

```bash
cd projects/field-notes-map-builder/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es output/report.html. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py field-notes-map-builder --init my-field-notes-map-builder
python3 scripts/project_test.py field-notes-map-builder --stage 1 --path my-field-notes-map-builder --strict
python3 scripts/project_test.py field-notes-map-builder --all --path my-field-notes-map-builder --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores añaden comportamiento en el mismo archivo.

1. [Importa coordenadas, marcas de tiempo y evidencia](stages/01-import-observations/docs/en.md)
2. [Calcula distancias y explica los grupos cercanos](stages/02-distance-groups/docs/en.md)
3. [Revisa grupos sin fusionar observaciones](stages/03-review-groups/docs/en.md)
4. [Exporta GeoJSON y un informe de mapa portable](stages/04-export-geojson/docs/en.md)

## Contratos e integración

- `importObservations(value: unknown): Observation[]`
- `distanceMeters(a,b): number; groupNearby(items:Observation[],radiusMeters:number):Groups`
- `reviewGroups(groups:Groups,value?:unknown):{schemaVersion:1;groups;decisions}`
- `exportGeoJSON(items:Observation[],review):{type:string;features:any[]}; renderMap(items,groups,review):string`

Lee la documentación de las etapas para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa de TypeScript. El HTML se ejecuta localmente y sus descargas de revisión pueden pasarse de vuelta a la CLI cuando se documenten; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py field-notes-map-builder --all --solution --strict
```

Las distancias usan una tierra esférica y componentes conexos, adecuados para inspección y no para topografía. El mapa es un trazado esquemático sin teselas de red. La evidencia de fotos se enlaza, no se descarga. GeoJSON sigue el orden de longitud y latitud de WGS84 (RFC 7946).

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado de aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.
