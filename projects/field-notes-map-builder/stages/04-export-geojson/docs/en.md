# Exporta GeoJSON y un informe de mapa portable

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Produce un artefacto de intercambio cartográfico y un mapa sin conexión que se puede revisar.

## Contrato público

```typescript
exportGeoJSON(items:Observation[],review):{type:string;features:any[]}; renderMap(items,groups,review):string
```

La FeatureCollection de GeoJSON contiene una feature Point por cada observación original. Las coordenadas son [longitude,latitude]; las propiedades conservan note, timestamp, photo y el id del grupo revisado. El HTML usa un trazado esquemático equirectangular, con la longitud desenvuelta alrededor del primer punto, una tabla de evidencia original, las distancias y la descarga de la revisión de grupos.

El espacio de trabajo inicial contiene los tipos públicos, los stubs de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

La feature a usa la geometría `{type:"Point",coordinates:[77.59,12.97]}` y las propiedades de nota y marca de tiempo. Un grupo de dos registros cercanos sigue exportando dos features Point, nunca una ubicación promediada inventada.

```figure
pj-field-notes-map-builder-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py field-notes-map-builder --init my-field-notes-map-builder
python3 scripts/project_test.py field-notes-map-builder --stage 4 --path my-field-notes-map-builder --strict
```

Inicializa una sola vez. La primera etapa, recién creada, falla de forma intencionada con un error con nombre de «no implementado». Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas retenidas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

No colapses a los miembros de un grupo en una coordenada representativa. El trazado esquemático no es un mapa de navegación ni una escala de distancias.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-field-notes-map-builder
node cli.ts sample.json output
```

Una FeatureCollection de GeoJSON, un mapa HTML autónomo y los grupos de observaciones revisados. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina. Vuelve a ejecutar `node cli.ts sample.json reviewed-output group-review.json` para aplicar la revisión descargada. Analiza observations.geojson como GeoJSON y comprueba que el número de features coincida con el de observaciones originales.

## Amplía la solución

Importa observations.geojson en otro programa cartográfico e inspecciona sus propiedades.

Alcance: Las distancias usan una tierra esférica y componentes conectados, adecuados para inspección y no para agrimensura. El mapa es un trazado esquemático sin teselas de red. La evidencia de las fotos se enlaza, no se descarga. GeoJSON sigue el orden longitud/latitud de WGS84 (RFC 7946).
