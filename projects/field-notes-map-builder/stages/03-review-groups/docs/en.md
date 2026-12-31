# Revisa grupos sin fusionar observaciones

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Permite que quien revisa separe un grupo calculado sin borrar ninguna observación.

## Contrato público

```typescript
reviewGroups(groups:Groups,value?:unknown):{schemaVersion:1;groups;decisions}
```

Revisa `{schemaVersion:1,decisions:Record<groupId,"pending"|"keep-group"|"keep-separate">}`. Las decisiones ausentes quedan pendientes por defecto; un id de grupo desconocido falla. keep-separate expande los miembros en grupos de un solo elemento. Conserva la evidencia de distancias por separado.

El espacio de trabajo inicial contiene los tipos públicos, los stubs de funciones, la CLI y los fixtures de entrada originales. Modifica `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

La revisión `{schemaVersion:1,decisions:{"a":"keep-separate"}}` divide a,b,c en tres grupos de un elemento. Las tres observaciones originales y las dos aristas de distancia calculadas siguen disponibles.

```figure
pj-field-notes-map-builder-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py field-notes-map-builder --init my-field-notes-map-builder
python3 scripts/project_test.py field-notes-map-builder --stage 3 --path my-field-notes-map-builder --strict
```

Inicializa una sola vez. La primera etapa, recién creada, falla de forma intencionada con un error con nombre de «no implementado». Conserva las firmas y rechaza las entradas mal formadas con errores útiles. No modifiques las entradas. Cada etapa incluye entradas retenidas propias; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Pendiente no es aprobación. Las decisiones de grupo cambian los metadatos de agrupación, nunca las coordenadas ni las notas.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-field-notes-map-builder
node cli.ts sample.json output
```

Una FeatureCollection de GeoJSON, un mapa HTML autónomo y los grupos de observaciones revisados. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Permite reasignar miembros explícitamente uno por uno con una traza de auditoría.

Alcance: Las distancias usan una tierra esférica y componentes conectados, adecuados para inspección y no para agrimensura. El mapa es un trazado esquemático sin teselas de red. La evidencia de las fotos se enlaza, no se descarga. GeoJSON sigue el orden longitud/latitud de WGS84 (RFC 7946).
