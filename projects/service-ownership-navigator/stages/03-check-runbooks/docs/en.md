# Verifica los enlaces locales del manual de operaciones

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Comprueba que un traspaso apunta a un runbook suministrado y a referencias locales resolubles.

## Contrato público

```typescript
checkRunbook(catalog:Catalog,service:Service):{path,exists,headings,links,issues}
```

Comprueba la presencia del runbook y las líneas de encabezado de Markdown. Analiza los enlaces Markdown en línea; resuelve las rutas relativas desde el directorio del runbook y verifícalas contra los archivos suministrados. Ignora los enlaces HTTP(S) y los fragmentos de la misma página porque no se recuperan. Detecta el recorrido por encima de la raíz del repositorio, los archivos enlazados ausentes y los documentos sin encabezados.

El espacio de trabajo inicial contiene tipos públicos, esqueletos de funciones, la CLI y fixtures de entrada originales. Cambia `main.ts`; la CLI ya viene dada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

runbooks/images.md enlaza queue.md, que se resuelve en runbooks/queue.md y existe. rollback.md se resuelve en runbooks/rollback.md y se informa como ausente; el informe no inventa un procedimiento de recuperación.

```figure
pj-service-ownership-navigator-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py service-ownership-navigator --init my-service-ownership-navigator
python3 scripts/project_test.py service-ownership-navigator --stage 3 --path my-service-ownership-navigator --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas intactas. Cada etapa incluye entradas reservadas y separadas; pasar solo la demostración es insuficiente.

## Casos de fallo y pistas

Esto comprueba existencia y estructura, no exactitud operativa ni salud de URL remotas. Conserva la evidencia de enlaces ausentes.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-service-ownership-navigator
node cli.ts sample.json output
```

Directorio estático de servicios y JSON de búsqueda de propiedad respaldado por las fuentes. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un comprobador HTTP opcional con plazos y una lista blanca explícita de destinos.

Alcance: este proyecto usa un formato local documentado de reglas de propiedad. No implementa el formato completo de CODEOWNERS de GitHub. Opera por completo sobre datos locales suministrados. Comprueba referencias de runbook sin ejecutar instrucciones ni enviar notificaciones.
