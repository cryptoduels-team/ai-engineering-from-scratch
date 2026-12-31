# Planificador de presupuesto para agentes

Un controlador de presupuesto que lleva registro de cada recibo y mantiene visible el gasto incierto.

Python 3.10+; funciones, diccionarios, excepciones, aritmética entera y callbacks. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py agent-budget-planner --init learning-artifacts/agent-budget-planner
python3 scripts/project_test.py agent-budget-planner --stage 1 --path learning-artifacts/agent-budget-planner --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py agent-budget-planner --all --path learning-artifacts/agent-budget-planner --strict
cd learning-artifacts/agent-budget-planner
python3 cli.py samples/input.json --mode execute --output budget.json
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py agent-budget-planner --all --solution --strict
cd projects/agent-budget-planner/solution
python3 cli.py samples/input.json --mode execute --output budget.json
```

## Observa el cambio

La grabación pide 190 unidades contra un límite de 100. Al ejecutar los trabajos hash provistos se admiten dos trabajos, se rechaza uno y se liquidan 95 unidades; los recibos que faltan conservan sus retenciones.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Importa `execute_jobs` y proporciona `invoke(job) -> (value, actual_cost)`. Usa `unit=nano_dollars` solo cuando las tarifas y los recibos se hayan convertido de verdad a esa unidad.

Los costos son recibos enteros suministrados por quien llama. Una fecha límite monótona condiciona el despacho, pero no puede interrumpir un callback sincrónico. El libro mayor es de un solo proceso y vive en memoria.

## Etapas

1. [Estima solicitudes en microcréditos enteros](stages/01-estimate-cost/docs/en.md)
2. [Reserva capacidad antes del despacho](stages/02-reserve-capacity/docs/en.md)
3. [Liquida el uso real y libera el presupuesto no usado](stages/03-settle-and-release/docs/en.md)
4. [Programa dentro de los límites de costo y tiempo](stages/04-schedule-under-deadlines/docs/en.md)


## Referencias principales

[Referencia del mecanismo y de la API](https://docs.python.org/3/library/decimal.html)
