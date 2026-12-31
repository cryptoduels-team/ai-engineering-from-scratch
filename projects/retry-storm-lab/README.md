# Laboratorio de tormenta de reintentos

Ayuda a quienes escriben SDK a elegir el comportamiento de reintento cuando muchos clientes fallan a la vez. Reproduce clientes concurrentes contra un modelo determinista del servicio, compara el retroceso acotado y el jitter con un presupuesto compartido de reintentos, y después ejecuta la misma política contra un fixture HTTP local. Exporta líneas de tiempo de amplificación y recuperación con una política de cliente reutilizable.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en Go y TypeScript son ejercitadas por el calificador.

## Constrúyelo

1. [Modela fallos concurrentes con un reloj determinista](stages/01-deterministic-service/docs/en.md)
2. [Compara retroceso acotado y jitter](stages/02-bounded-jitter/docs/en.md)
3. [Aplica presupuestos compartidos de reintento y retrasos del servidor](stages/03-shared-budget/docs/en.md)
4. [Reproduce contra un servicio HTTP local](stages/04-local-http-replay/docs/en.md)

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --stage 1 --path /tmp/retry-storm-lab-work --strict
python3 scripts/project_test.py retry-storm-lab --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta comparaciones controladas

```bash
cd projects/retry-storm-lab/solution
go run . --clients 20 --budget 60 --jitter=false --out /tmp/synchronized.json
go run . --clients 20 --budget 60 --jitter=true --seed 7 --out /tmp/jittered.json
go run . --clients 20 --budget 12 --seed 7 --out /tmp/retry.json
node --experimental-strip-types cli.ts /tmp/retry.json /tmp/amplification.json
go run . --local-http --clients 20 --budget 12 --out /tmp/retry-wire.json
node --experimental-strip-types cli.ts /tmp/retry-wire.json
python3 demo.py
```

Usa --base-ms, --max-ms y --attempts para fijar los límites de la política. Las entradas de simulación --fail-until-ms y --capacity cambian la ventana de fallo y la capacidad por milisegundo. --jitter=false conserva esperas exponenciales sincronizadas; --jitter=true aplica dispersión con semilla.

El simulador es un modelo de capacidad discreto y exacto al milisegundo. El fixture real de loopback devuelve un 503 por cliente y después 200; no modela la capacidad de un servicio externo. El modo JSON distingue ambos. TypeScript consume el recibo de Go, verifica todos los contadores y exporta una línea de tiempo de amplificación.

Reutiliza el cliente `Fetch` de Go con tu contexto, un http.Client acotado y una URL. Realiza solo GET, devuelve cada intento observado y no reintenta errores de transporte ni estados no enumerados. Un Retry-After del servidor por encima del límite de la política termina la solicitud. El comportamiento de redirecciones y los límites de conexión pertenecen al cliente HTTP suministrado. La cancelación limita la espera; no prueba que el trabajo aguas arriba se haya detenido. El adaptador Local predeterminado fija un plazo de dos segundos por cliente.

El presupuesto es del proceso y lo comparten los clientes del fixture. Nunca afirma reversión transaccional ni coordinación entre procesos. Los picos en vivo alinean el reloj transcurrido de cada cliente, mientras que los picos de la simulación comparten un único reloj exacto. [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-retry-after) especifica Retry-After.

## Evidencia de finalización

```bash
python3 scripts/project_test.py retry-storm-lab --all --path /tmp/retry-storm-lab-work --strict --report /tmp/retry-storm-lab-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.
