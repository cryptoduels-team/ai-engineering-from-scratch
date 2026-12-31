# Carga los metadatos de los servicios y las reglas de asignación de responsables

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Conserva las posiciones de origen al combinar metadatos de servicio y reglas del repositorio.

## Contrato público

```typescript
parseOwnershipRules(text:string,source?:string):Rule[]; loadCatalog(value:unknown):Catalog
```

El servicio `{id,name,root,owners,runbook,dependencies}` tiene un id y una raíz únicos, y dependencias con identificadores conocidos. Los propietarios son nombres @user o @org/team. Los runbooks de entrada asignan rutas relativas al repositorio a Markdown. El subconjunto de CODEOWNERS admite comentarios, listas de propietarios separadas por espacios y patrones con *,**,? con barra inicial o final opcional. Rechaza la negación, los patrones con corchetes, las barras invertidas y el recorrido hacia el directorio padre. Las reglas conservan la línea y la fuente, numeradas desde 1.

El espacio de trabajo inicial contiene tipos públicos, esqueletos de funciones, la CLI y fixtures de entrada originales. Cambia `main.ts`; la CLI ya viene dada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

La línea 2 `/services/ @fictional/platform` conserva la fuente CODEOWNERS y la línea 2. El catálogo dice por separado que images pertenece a @fictional/media; esa es evidencia con un origen distinto.

```figure
pj-service-ownership-navigator-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py service-ownership-navigator --init my-service-ownership-navigator
python3 scripts/project_test.py service-ownership-navigator --stage 1 --path my-service-ownership-navigator --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas intactas. Cada etapa incluye entradas reservadas y separadas; pasar solo la demostración es insuficiente.

## Casos de fallo y pistas

Resuelve las rutas relativas dentro del espacio de nombres del repositorio suministrado, nunca del sistema de archivos del host. Las raíces de servicio duplicadas son ambiguas.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-service-ownership-navigator
node cli.ts sample.json output
```

Directorio estático de servicios y JSON de búsqueda de propiedad respaldado por las fuentes. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un análisis de catálogo con números de línea si la evidencia de una entrada de catálogo necesita el número exacto de línea JSON.

Alcance: este proyecto usa un formato local documentado de reglas de propiedad. No implementa el formato completo de CODEOWNERS de GitHub. Opera por completo sobre datos locales suministrados. Comprueba referencias de runbook sin ejecutar instrucciones ni enviar notificaciones.
