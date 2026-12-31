# Exporta un directorio con buscador y un informe de traspaso con citas

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Exporta un traspaso local con cada respuesta de propiedad enlazada a su evidencia.

## Contrato público

```typescript
handoffPacket(catalog:Catalog,path:string):{schemaVersion:1,ownership,runbook,dependencies}; renderDirectory(catalog,packet):string
```

El paquete incluye la propiedad resuelta, el informe local del runbook y las listas de propietarios del catálogo para las dependencias directas del servicio. El HTML incluye un directorio buscable, el contenido del runbook, una tabla de fuentes y la descarga exacta de handoff.json.

El espacio de trabajo inicial contiene tipos públicos, esqueletos de funciones, la CLI y fixtures de entrada originales. Cambia `main.ts`; la CLI ya viene dada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El JSON de traspaso nombra la ruta exacta de búsqueda, el propietario efectivo, todas las líneas de reglas coincidentes, la referencia de rollback ausente y los propietarios de la dependencia queue. La búsqueda HTML puede encontrar un servicio por su raíz o por el propietario del catálogo.

```figure
pj-service-ownership-navigator-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py service-ownership-navigator --init my-service-ownership-navigator
python3 scripts/project_test.py service-ownership-navigator --stage 4 --path my-service-ownership-navigator --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas intactas. Cada etapa incluye entradas reservadas y separadas; pasar solo la demostración es insuficiente.

## Casos de fallo y pistas

No notifiques a los propietarios ni sugieras que el runbook se ejercitó. Escapa el Markdown escrito como texto plano en lugar de inyectarlo como HTML.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-service-ownership-navigator
node cli.ts sample.json output
```

Directorio estático de servicios y JSON de búsqueda de propiedad respaldado por las fuentes. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina. Importa loadCatalog y handoffPacket para búsquedas programáticas. JSON.parse(handoff.json) expone ownership.owners, ownership.evidence y runbook.issues para el siguiente paso del traspaso.

## Amplía la solución

Integra la interfaz de búsqueda JSON con un lanzador de comandos local.

Alcance: este proyecto usa un formato local documentado de reglas de propiedad. No implementa el formato completo de CODEOWNERS de GitHub. Opera por completo sobre datos locales suministrados. Comprueba referencias de runbook sin ejecutar instrucciones ni enviar notificaciones.
