# Depurador de trazas de agentes

Un informe de regresión antes y después que explica el solapamiento, el tiempo propio y el gasto en tokens fallidos.

Node 22.18+ y Python 3 para el calificador; objetos, arreglos, Map, ordenación y aritmética de intervalos en TypeScript. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py agent-trace-debugger --init learning-artifacts/agent-trace-debugger
python3 scripts/project_test.py agent-trace-debugger --stage 1 --path learning-artifacts/agent-trace-debugger --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py agent-trace-debugger --all --path learning-artifacts/agent-trace-debugger --strict
cd learning-artifacts/agent-trace-debugger
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py agent-trace-debugger --all --solution --strict
cd projects/agent-trace-debugger/solution
node cli.ts --input samples/trace.jsonl --baseline samples/before.jsonl --output trace.html --json trace.json
```

## Observa el cambio

La ejecución provista mantiene 100 ms de tiempo de reloj mientras los tokens del tramo fallido suben 200 y el conteo de errores sube uno. La línea de tiempo expone el tramo cambiado en lugar de tratar un tiempo de reloj igual como un comportamiento igual.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Exporta un objeto JSON Span por línea desde tu instrumentación y conserva trace.json junto a trace.html en CI.

La entrada es el contrato JSONL Span documentado o el adaptador JSON de OTLP acotado que se describe abajo. Los tokens deben ser uso exclusivo por tramo. Los relojes entre máquinas deben normalizarse antes de importar.

## Etapas

1. [Lee una traza JSONL](stages/01-parse/docs/en.md)
2. [Valida las relaciones de padre](stages/02-tree/docs/en.md)
3. [Separa el tiempo de trabajo del tiempo de espera](stages/03-timing/docs/en.md)
4. [Genera una línea de tiempo inspeccionable](stages/04-timeline/docs/en.md)


## Referencias principales

[Conceptos de trazas de OpenTelemetry](https://opentelemetry.io/docs/concepts/signals/traces/)
[Ejecutor de pruebas de Node](https://nodejs.org/api/test.html)

## Importa JSON de OTLP

`otlp.ts` acepta la forma JSON resourceSpans/scopeSpans/spans. Normaliza las marcas de tiempo en nanosegundos con BigInt antes de convertir las diferencias a milisegundos, prefija los ids de span con los ids de traza y lee los atributos gen_ai.usage.input_tokens/output_tokens. Los padres faltantes siguen fallando el validador de árbol; este es un adaptador JSON, no un colector ni un decodificador de protobuf.

```bash
node cli.ts --format otlp --input samples/otlp.json --output otlp-trace.html --json otlp-trace.json
```

La exportación creada tiene un span de error de 15 ms y 60 tokens. Mantén los atributos de tokens locales a cada span para evitar el doble conteo.
