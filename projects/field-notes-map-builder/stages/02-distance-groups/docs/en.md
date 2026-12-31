# Calcula distancias y explica los grupos cercanos

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Agrupa los registros cercanos con una regla de distancia reproducible y conserva la evidencia de cada par.

## Contrato público

```typescript
distanceMeters(a,b): number; groupNearby(items:Observation[],radiusMeters:number):Groups
```

Calcula la distancia haversine sobre un radio de 6371008.8 m. El radio debe ser finito en 0..1000000. Añade una arista por cada par a distancia <= radio. Los componentes conectados son grupos transitivos, incluidas las observaciones aisladas; el primer miembro se convierte en el id del grupo. Devuelve `{radiusMeters,groups:[{id,members}],edges:[{from,to,meters}]}`.

El espacio de trabajo inicial contiene los tipos públicos, los stubs de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

En el ecuador, las longitudes 0, 0.001 y 0.002 están a unos 111 m entre registros adyacentes. Un radio de 120 m produce las aristas a-b y b-c y un único grupo transitivo a,b,c.

```figure
pj-field-notes-map-builder-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py field-notes-map-builder --init my-field-notes-map-builder
python3 scripts/project_test.py field-notes-map-builder --stage 2 --path my-field-notes-map-builder --strict
```

Inicializa una sola vez. La primera etapa, recién creada, falla de forma intencionada con un error con nombre de «no implementado». Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas retenidas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

A-B y B-C pueden compartir un grupo aunque A-C supere el umbral. Resuelve las diferencias en la línea de cambio de fecha y los puntos idénticos.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-field-notes-map-builder
node cli.ts sample.json output
```

Una FeatureCollection de GeoJSON, un mapa HTML autónomo y los grupos de observaciones revisados. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Compara distancias esféricas y elipsoidales para un requisito de precisión declarado.

Alcance: Las distancias usan una tierra esférica y componentes conectados, adecuados para inspección y no para agrimensura. El mapa es un trazado esquemático sin teselas de red. La evidencia de las fotos se enlaza, no se descarga. GeoJSON sigue el orden longitud/latitud de WGS84 (RFC 7946).
