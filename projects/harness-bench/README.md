# Harness Bench

Compara las políticas de línea base, reintento de errores y evidencia sobre los mismos casos ordenados y la misma configuración de modelo. Cuenta las llamadas reales, rechaza recibos incomparables, reproduce grabaciones finitas o llama a un modelo HTTP configurado.

Go 1.22 o posterior, solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Necesitas structs, slices, callbacks, errores y JSON básico; los requisitos previos de las etapas enlazan al plan de estudios correspondiente. Empieza con el ejemplo sin conexión antes de conectar un proveedor.

## Constrúyelo

1. [Carga casos de referencia no vistos](stages/01-load-unseen-benchmark-cases/docs/en.md)
2. [Define exactamente qué significa una respuesta correcta](stages/02-define-exactly-what-a-correct-answer-means/docs/en.md)
3. [Ejecuta un harness bajo un presupuesto de llamadas](stages/03-run-a-harness-under-a-call-budget/docs/en.md)
4. [Compara ejecuciones con denominadores iguales](stages/04-compare-runs-on-equal-denominators/docs/en.md)

```bash
python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work
python3 scripts/project_test.py harness-bench --stage 1 --path /tmp/harness-bench-work --strict
python3 scripts/project_test.py harness-bench --all --solution --strict
```

El espacio de trabajo inicial limpio falla con claridad hasta que implementes las etapas. Todos los adaptadores y fixtures se copian al espacio de trabajo del aprendiz. El calificador llama a las funciones de tu espacio de trabajo, incluidas las que usa la CLI.

## Ejecuta tu propia comparación

```bash
cd projects/harness-bench/solution
go run . --cases fixtures/orchard-cases.json --recording fixtures/orchard-recording.json --budget 4 --out /tmp/orchard-runs.json
```

El escenario de Orchard creado expone tres modos de fallo distintos: conocimiento de expiración obsoleto, un error temporal de restauración y un precio ausente. Una grabación de respuestas compartidas produce línea base 1/3 con tres llamadas, reintento de errores 2/3 con cuatro y evidencia 3/3 con tres. Estas respuestas construidas a propósito enseñan el comportamiento de las políticas; no son evidencia de rendimiento de un modelo.

Crea un arreglo JSON con arreglos de cadenas `ID`, `Prompt`, `Expected` y `Evidence` opcional. Los archivos se limitan a un MiB y 1000 casos. La puntuación ignora mayúsculas y espacios en blanco, pero conserva la puntuación, los números y las unidades. No juzga equivalencia semántica ni normaliza acentos Unicode compuestos.

Las grabaciones declaran `kind` (`authored_fixture` o `recorded_provider`), `model`, los `settings` de generación y `responses`: prompts exactos mapeados a arreglos finitos de `{answer, error?}`. Cada política empieza un cursor nuevo sobre la misma grabación. Los prompts faltantes o los arreglos agotados producen errores contados. Las solicitudes con evidencia añaden `\n\nEvidence:\n` más la evidencia unida por saltos de línea. La grabación de ejemplo contiene esas solicitudes exactas.

```bash
go run . --cases fixtures/orchard-cases.json --endpoint http://127.0.0.1:11434/v1/chat/completions --model YOUR_LOCAL_MODEL --budget 4 --timeout 30s --out /tmp/live-runs.json
```

Para un servicio HTTPS remoto, proporciona su endpoint completo de chat-completions y `--key-env YOUR_PROVIDER_KEY_VARIABLE`. La clave debe existir ya en tu entorno; no se escribe en los recibos. `--temperature` vale 0 por defecto y `--max-tokens` 128. Las solicitudes HTTP se limitan a diez segundos dentro del plazo de cada política; los cuerpos de respuesta se limitan a un MiB. Se rechazan las redirecciones y los endpoints con parámetros de consulta. Los proveedores externos pueden cobrar por cada solicitud intentada.

## Lee el recibo

El JSON contiene la configuración del modelo, resúmenes SHA-256 del conjunto de datos y de la configuración y el prompt, la respuesta, la marca de error y la puntuación de cada llamada. La serialización del conjunto de datos ignora el espacio en blanco de JSON y el orden de las claves mientras conserva el orden de ejecución. La configuración del modelo incluye el endpoint o el resumen de la grabación, el identificador del modelo y los ajustes de generación. La tabla de posiciones exige recibos y presupuestos de llamadas coincidentes, así que un conjunto de datos de reemplazo del mismo tamaño no puede unirse en silencio a una comparación.

`Attempted` cuenta casos; `Calls` cuenta invocaciones reales del modelo; `Errors` cuenta los fallos finales de los casos. Los casos no intentados permanecen en `Total`. Los reintentos por error nunca inspeccionan la respuesta esperada. La puntuación exacta se aplica solo después de una respuesta.

Los puntos de entrada de la biblioteca son `Cases`, `Correct`, `EvaluatePolicy` y `Leaderboard`. `Evaluate` conserva la API de callback simple de la línea base y usa una etiqueta de modelo heredada; los llamadores que necesitan evidencia de configuración deben usar `EvaluatePolicy` con un recibo explícito. Los resultados heredados construidos a mano sin recibos conservan la clasificación solo por contador por compatibilidad. Los recibos son evidencia local sin firma, no prueba de la identidad de un modelo remoto ni de un experimento estadístico controlado. Las políticas en vivo se ejecutan en secuencia; repite y rota el orden al estimar la varianza.

## Evidencia de finalización

```bash
python3 scripts/project_test.py harness-bench --all --path /tmp/harness-bench-work --strict --report /tmp/harness-bench-result.json
```

Las aprobaciones de referencia no otorgan un certificado de aprendiz. Los informes locales son evidencia autoinformada sin firma. Las figuras del navegador calculan a partir de entradas editables; ilustran los algoritmos y no emiten llamadas a modelos.

[Paquete HTTP de Go](https://pkg.go.dev/net/http), [contextos de Go](https://pkg.go.dev/context) y [decodificación JSON](https://pkg.go.dev/encoding/json) describen los límites de la biblioteca estándar que se usan aquí. Todos los escenarios y ejercicios de muestra son originales.
