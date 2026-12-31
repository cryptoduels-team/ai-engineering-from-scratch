# Identifica al responsable de cada ruta y resuelve las contradicciones

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Resuelve un archivo concreto con una precedencia de reglas determinista y expón el desacuerdo.

## Contrato público

```typescript
matchesRule(pattern:string,path:string):boolean; resolveOwnership(catalog:Catalog,path:string):Ownership
```

Una barra inicial o un patrón que contiene una barra se ancla a la raíz del repositorio. Los patrones sin barra coinciden con el último segmento de la ruta. * coincide dentro de un segmento, ** cruza segmentos, **/ puede coincidir con cero directorios, ? coincide con un carácter que no es barra; una barra final coincide con el subárbol del directorio. Gana la última regla que coincide. El respaldo es la raíz de catálogo más específica. Devuelve owners, matchedRules, service, conflicts y la evidencia de origen.

El espacio de trabajo inicial contiene tipos públicos, esqueletos de funciones, la CLI y fixtures de entrada originales. Cambia `main.ts`; la CLI ya viene dada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo que selecciona `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Para services/images/cache/store.ts coinciden las tres reglas de muestra. Gana la última regla de caché con @fictional/cache. La propiedad anterior de platform/media y el desacuerdo con el catálogo de servicios siguen siendo conflictos explícitos.

```figure
pj-service-ownership-navigator-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el evaluador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py service-ownership-navigator --init my-service-ownership-navigator
python3 scripts/project_test.py service-ownership-navigator --stage 2 --path my-service-ownership-navigator --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas intactas. Cada etapa incluye entradas reservadas y separadas; pasar solo la demostración es insuficiente.

## Casos de fallo y pistas

Las reglas distintas anteriores y el desacuerdo con el catálogo son conflictos que revisar, no motivos para combinar listas de propietarios en silencio. Las rutas desconocidas devuelven propiedad sin resolver.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-service-ownership-navigator
node cli.ts sample.json output
```

Directorio estático de servicios y JSON de búsqueda de propiedad respaldado por las fuentes. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Amplía el subconjunto solo después de probar los casos límite oficiales de CODEOWNERS.

Alcance: este proyecto usa un formato local documentado de reglas de propiedad. No implementa el formato completo de CODEOWNERS de GitHub. Opera por completo sobre datos locales suministrados. Comprueba referencias de runbook sin ejecutar instrucciones ni enviar notificaciones.
