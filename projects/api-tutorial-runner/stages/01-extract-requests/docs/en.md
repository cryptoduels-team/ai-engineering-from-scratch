# Extrae las peticiones explícitas de un tutorial escrito a mano

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Identifica los ejemplos ejecutables de un tutorial sin adivinar intenciones a partir de bloques de código arbitrarios.

## Contrato público

```typescript
extractRequests(markdown:string):RequestStep[]
```

Solo se analizan como JSON los cercados cuya línea de apertura es exactamente ```request. Cada petición lleva id, method, path, status y, de forma opcional, body, assert y capture. Los métodos son GET, POST, PUT, PATCH y DELETE; la ruta empieza con una barra y el estado esperado va de 100 a 599. Assert asigna rutas con puntos de la respuesta a valores JSON esperados. Capture asigna nombres de variable a `{path,type:string|number|boolean}`. Devuelve `line` como la línea de apertura del cercado, contada desde 1. Los identificadores son únicos y el máximo es de 20 pasos.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los datos de entrada originales. Modifica `main.ts`; la CLI ya está incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que indica `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Un cercado de petición que se abre en la línea 5 del tutorial conserva `line:5` en el manifiesto. Un párrafo de prosa que lo rodee o un cercado `json` corriente no se ejecutan como petición.

```figure
pj-api-tutorial-runner-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py api-tutorial-runner --init my-api-tutorial-runner
python3 scripts/project_test.py api-tutorial-runner --stage 1 --path my-api-tutorial-runner --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error explícito de función no implementada. Conserva las firmas y rechaza las entradas mal formadas con errores que indiquen qué hacer. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar la demostración no basta.

## Casos de fallo y pistas

Ignora los cercados JSON corrientes. Rechaza los bloques explícitos mal formados o sin cerrar, los métodos no admitidos y las rutas que puedan salirse del origen elegido.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON tuyo por el mismo punto de entrada:

```bash
cd my-api-tutorial-runner
node cli.ts sample.json output
```

Obtienes un manifiesto de peticiones reproducible, resultados JUnit y HTML de tutorial anotado. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade el nombre del archivo de origen junto a la línea para tutoriales con varios archivos.

Alcance: el fixture por defecto es un servidor HTTP temporal real en loopback que sirve rutas JSON escritas a mano. Es un verificador de tutoriales, no un probador de carga de producción. Los puntos de prueba externos requieren la opción `--allow-network`. Las respuestas son JSON; las redirecciones, los protocolos de streaming, las credenciales y la validación completa de OpenAPI quedan fuera de este subconjunto.
