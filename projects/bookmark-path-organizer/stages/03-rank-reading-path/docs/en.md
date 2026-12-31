# Ordena los temas y crea una ruta de lectura

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Ordena una colección de lectura con evidencia visible de palabras clave.

## Contrato público

```typescript
readingPath(groups: Group[], topics: Record<string,string[]>): Reading[]
```

Empareja tokens de palabra Unicode en minúsculas. Cada palabra clave única vale 3 si algún título de grupo la contiene y 1 si alguna nota la contiene; los marcadores duplicados no multiplican las puntuaciones. Suma las puntuaciones de tema y ordena de forma descendente y luego por id. Devuelve `{id,title,url,originals,folders,topics,score,evidence}` usando el primer registro guardado como identidad. Las palabras clave de tema deben ser cadenas no vacías y están pensadas como tokens únicos.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Para el tema `Mapping:["map"]`, el título `Map basics` suma 3; las notas `Read this map first` suman 1. El total es 4. Un guardado duplicado del mismo título aporta cero puntos adicionales. `Mapping guide` no contiene el token `map`.

```figure
pj-bookmark-path-organizer-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py bookmark-path-organizer --init my-bookmark-path-organizer
python3 scripts/project_test.py bookmark-path-organizer --stage 3 --path my-bookmark-path-organizer --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Prueba una palabra clave solo en notas y una palabra incrustada dentro de otra palabra. Conserva los registros sin coincidencia con puntuación cero.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-bookmark-path-organizer
node cli.ts sample.json output
```

Una página de ruta de lectura independiente y `bookmarks.json` con las URL originales retenidas. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Admite aristas de prerrequisito especificadas por el usuario antes de ordenar temas independientes.

Alcance: el importador consume el árbol JSON de carpetas documentado, no HTML arbitrario de navegador. La igualdad de URL está orientada al documento porque se eliminan los fragmentos; las cadenas de consulta siguen siendo significativas. El ordenamiento usa tokens léxicos, no un modelo remoto. Los enlaces nunca se solicitan.
