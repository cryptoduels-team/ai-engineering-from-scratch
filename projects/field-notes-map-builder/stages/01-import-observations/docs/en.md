# Importa coordenadas, marcas de tiempo y evidencia

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Conserva cada ubicación y su evidencia original como una observación independiente.

## Contrato público

```typescript
importObservations(value: unknown): Observation[]
```

Exige un id único, longitud finita en [-180,180], latitud en [-90,90], una marca de tiempo ISO UTC explícita y válida y una nota no vacía. La foto opcional es un enlace de evidencia HTTP(S). Devuelve registros copiados `{id,longitude,latitude,timestamp,note,photo?}`.

El espacio de trabajo inicial contiene los tipos públicos, los stubs de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Un banco en longitud 77.59 y latitud 12.97 sigue siendo una observación con su marca de tiempo y su nota. Una latitud en cadena "12.97" se rechaza para que un tipado accidental de CSV no cambie la geometría en silencio.

```figure
pj-field-notes-map-builder-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py field-notes-map-builder --init my-field-notes-map-builder
python3 scripts/project_test.py field-notes-map-builder --stage 1 --path my-field-notes-map-builder --strict
```

Inicializa una sola vez. La primera etapa, recién creada, falla de forma intencionada con un error con nombre de «no implementado». Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas retenidas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Rechaza cadenas numéricas, fechas imposibles, identidades duplicadas y esquemas de foto inseguros. En los datos de intercambio, la coordenada va primero la longitud.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-field-notes-map-builder
node cli.ts sample.json output
```

Una FeatureCollection de GeoJSON, un mapa HTML autónomo y los grupos de observaciones revisados. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un adaptador CSV explícito con asignación de columnas.

Alcance: Las distancias usan una tierra esférica y componentes conectados, adecuados para inspección y no para agrimensura. El mapa es un trazado esquemático sin teselas de red. La evidencia de las fotos se enlaza, no se descarga. GeoJSON sigue el orden longitud/latitud de WGS84 (RFC 7946).
