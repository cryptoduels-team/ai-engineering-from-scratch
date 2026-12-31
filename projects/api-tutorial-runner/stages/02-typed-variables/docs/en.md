# Resuelve variables tipadas entre pasos

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Haz explícitas las dependencias y conserva los tipos primitivos capturados.

## Contrato público

```typescript
resolveValue(value:unknown,variables:Record<string,string|number|boolean>):unknown; captureVariables(body,declarations,previous?):Record<string,string|number|boolean>
```

La cadena exacta {{name}} se resuelve al valor primitivo; los marcadores de posición inmersos en texto se interpolan como cadenas. Recorre arreglos y objetos anidados sin modificar la entrada. Las rutas de captura con puntos leen solo propiedades propias, incluidos los índices de arreglo. Exige el tipo primitivo declarado exacto; un nombre no puede sobrescribir variables anteriores. Una variable desconocida lanza un error.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los datos de entrada originales. Modifica `main.ts`; la CLI ya está incluida. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz que indica `PROJECT_WORKSPACE`.

## Ejemplo resuelto

POST /loans devuelve `{id:41}`. Capturar loanId con tipo number produce `{loanId:41}`; el JSON `{"loan":"{{loanId}}"}` se resuelve a `{"loan":41}`, mientras que la ruta de la petición pasa a ser /loans/41.

```figure
pj-api-tutorial-runner-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py api-tutorial-runner --init my-api-tutorial-runner
python3 scripts/project_test.py api-tutorial-runner --stage 2 --path my-api-tutorial-runner --strict
```

Inicializa una sola vez. La primera etapa recién inicializada falla de forma intencional con un error explícito de función no implementada. Conserva las firmas y rechaza las entradas mal formadas con errores que indiquen qué hacer. No modifiques las entradas. Cada etapa incluye entradas reservadas propias; aprobar la demostración no basta.

## Casos de fallo y pistas

No evalúes expresiones. El número capturado 41 sigue siendo un número en un cuerpo JSON, mientras que su sustitución en una ruta es texto codificado.

## Usa el resultado

Cuando termines la etapa cuatro, pasa un archivo JSON tuyo por el mismo punto de entrada:

```bash
cd my-api-tutorial-runner
node cli.ts sample.json output
```

Obtienes un manifiesto de peticiones reproducible, resultados JUnit y HTML de tutorial anotado. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Añade un tipo anulable declarado con un tratamiento explícito en lugar de una coerción laxa.

Alcance: el fixture por defecto es un servidor HTTP temporal real en loopback que sirve rutas JSON escritas a mano. Es un verificador de tutoriales, no un probador de carga de producción. Los puntos de prueba externos requieren la opción `--allow-network`. Las respuestas son JSON; las redirecciones, los protocolos de streaming, las credenciales y la validación completa de OpenAPI quedan fuera de este subconjunto.
