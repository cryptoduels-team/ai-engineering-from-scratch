---
id: inference-load-testing
title: Inference Metrics and Load Testing
code: IM
subtitle: Detecta sesgos en pruebas de carga. TTFT, TPOT, rendimiento útil, P99, prompts realistas y reintentos en masa.
hue: 352
sources: phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/22-load-testing-llm-apis, projects/retry-storm-lab, projects/hedged-request-lab
source_hash: 26e858df4a14ef8f
---

## Síntomas, causas, arreglos
type: troubleshooting
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/22-load-testing-llm-apis, projects/retry-storm-lab, projects/hedged-request-lab

| Síntoma | Causa | Arreglo |
|---|---|---|
| El test aguantó 500 usuarios, producción cayó a 200 | Prompts idénticos castigan el caché de prefijos | `--mean-input-tokens` más `--stddev-input-tokens` |
| ITL de Locust alto, el servidor está bien | Trampa del GIL: backlog de tokenización del cliente | LLM-Locust o un arnés compilado |
| TPOT de GenAI-Perf 6 ms, LLMPerf 11 ms | GenAI-Perf excluye TTFT del ITL | Declara la herramienta y la definición |
| Alto rendimiento, pero los usuarios se van | La cola incumple el SLO | Exige un mínimo de rendimiento útil |
| TPOT medio 9 ms, los usuarios se quejan | Cola con sesgo a la derecha, TPOT P99 65 ms | Reporta P50, P90, P99 |
| El TPOT salta a 50 ms | Prefill largo en una secuencia vecina | Prefill en fragmentos |
| Todos los clientes reintentan a la vez | Esperas exponenciales sincronizadas | `--jitter=true` y un `--budget` compartido |
| El hedge parece gratis | El cancel no detiene el trabajo del servidor | Cuenta el trabajo del fixture junto a la latencia |

## Fórmulas de métricas
type: annotated-code
lang: text
span: 2
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md

```text
TTFT = queue_time + network_request + prefill_time  # antes de iniciar la transmisión
TPOT = (decode_forward_time + scheduler_overhead) / tokens_produced  # igual que ITL
E2E = TTFT + TPOT * output_tokens + network_response  # domina TPOT a partir de 500 tokens
throughput = total_output_tokens / elapsed_time  # solo eficiencia del conjunto
goodput = fraction of requests meeting (TTFT <= a) AND (TPOT <= b) AND (E2E <= c)
```

## Perfiles de SLO en main.py
type: comparison
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput

| Factor | loose | target | tight |
|---|---|---|---|
| TTFT ms | 800 | 500 | 300 |
| TPOT ms | 25 | 15 | 10 |
| E2E ms | 3000 | 2000 | 1500 |
| Veredicto | SHIPPABLE al 99% | DEGRADED al 95% | FAILING por debajo |

## Cuatro patrones de carga
type: comparison
span: 2
from: phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md

| Factor | Steady-state | Ramp | Spike | Soak |
|---|---|---|---|---|
| Forma | RPS constante | 0 a RPS objetivo | RPS súbito de 3-10x, luego de vuelta | Estado estacionario |
| Duración | 30-60 min | 15 min | 2 min | 4-8 horas |
| Atrapa | Regresiones de la línea base | Punto de quiebre de capacidad, anomalías de calentamiento | Latencia de autoescalado, saturación de cola, arranque en frío | Fugas de memoria, drift del pool de conexiones |

## Usa cada herramienta cuando
type: concepts
from: phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md

- **LLMPerf**: prueba de rendimiento con tokenización en Rust y prompts de longitud definida por media y desviación estándar.
- **GenAI-Perf**: necesitas la referencia de NVIDIA. El ITL excluye TTFT.
- **LLM-Locust**: tu equipo usa Locust. Arregla la trampa del GIL.
- **guidellm**: benchmarking sintético a gran escala.
- **k6 v2026.1.0**: umbrales de CI/CD y pruebas de SLA. Admite transmisión continua y no usa GIL.
- **k6 Operator**: pruebas distribuidas vía CRDs TestRun / PrivateLoadZone.
- **Vegeta**: satura una pasarela o prueba un límite de solicitudes a ritmo constante.
- **Locust 2.43.3 stock**: nunca solo para LLMs. Tiene la trampa del GIL.

## Ejecuta los laboratorios
type: annotated-code
lang: bash
span: 2
from: projects/retry-storm-lab/README.md, projects/hedged-request-lab/README.md

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --all --solution --strict
cd projects/retry-storm-lab/solution
go run . --clients 20 --budget 60 --jitter=false --out /tmp/synchronized.json  # esperas sincronizadas
go run . --clients 20 --budget 60 --jitter=true --seed 7 --out /tmp/jittered.json  # dispersión con semilla
go run . --local-http --clients 20 --budget 12 --out /tmp/retry-wire.json  # HTTP real en la interfaz local
node --experimental-strip-types cli.ts /tmp/retry-wire.json  # comprueba los contadores
cd projects/hedged-request-lab/solution
go run . --samples 3 --delay-ms 10 --out /tmp/hedge-report.json  # 80 ms principal, 5 ms secundario
```

## Valores por defecto de las flags del lab
type: defaults
from: projects/retry-storm-lab/solution/main.go, projects/retry-storm-lab/README.md, projects/hedged-request-lab/solution/main.go, projects/hedged-request-lab/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--clients` | 20 | Clientes concurrentes |
| `--budget` | 12 | Intentos de reintento compartidos |
| `--base-ms` | 10 | Backoff inicial |
| `--max-ms` | 80 | Espera máxima de reintento |
| `--attempts` | 4 | Intentos máximo por cliente |
| `--capacity` | 5 | Capacidad simulada por milisegundo exacto |
| `--delay-ms` | 10 | Retardo del hedge |
| `--samples` | 3 | Muestras por política |

## Errores del laboratorio
type: command-table
from: projects/retry-storm-lab/solution/main.go, projects/hedged-request-lab/solution/main.go

| Comando | Qué hace |
|---|---|
| `invalid bounded policy` | Base baja de 1, tope bajo la base, o attempts sobre 10 |
| `non-retryable HTTP status` | El estado no es 429, 502, 503 ni 504 |
| `server delay exceeds policy cap` | Retry-After está sobre el tope de la política |
| `retry attempts or shared budget exhausted` | Sin intentos o presupuesto restante |
| `winner requires HTTP 200` | Un error rápido no puede ganar el hedge |
| `body exceeds 64 KiB` | El cuerpo de la respuesta pasa el límite de lectura |
| `no valid response` | Fallaron ambos intentos del hedge |
| `samples must be 1..100` | El conteo de muestras está fuera de rango |

## Una lectura hedged
type: flow
from: projects/hedged-request-lab/stages, projects/hedged-request-lab/README.md

1. **Cliente**: inicia el GET primario y un temporizador de retardo.
2. **Cliente**: un primario válido antes del temporizador evita el hedge.
3. **Cliente**: si no, lanza a lo sumo un secundario. El retardo es de 0 a 1 segundo.
4. **Validador**: solo HTTP 200 con un valor JSON no vacío puede ganar.
5. **Cliente**: cancela al perdedor y lo observa máximo 100ms.
6. **Recibo**: registra intentos tardíos y no observados, y la latencia del ganador.
7. **Fixture**: cuenta el trabajo del servidor que continúa tras la cancelación.

## Números resueltos
type: qa
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput, projects/retry-storm-lab/stages, projects/hedged-request-lab/stages

- **¿TTFT 500 ms, 100 tokens en 700 ms de decode?** `ITL = 700/99 = 7.07 ms` en GenAI-Perf. `ITL = 1200/100 = 12.00 ms` en LLMPerf.
- **¿Veinte clientes, cuatro intentos, presupuesto 12?** A lo sumo 32 llamadas en total.
- **¿Base 10, tope 25, sin jitter?** Esperas de 10,20,25,25.
- **¿Tres muestras de línea base y tres hedged?** Tres llamadas contra seis. El fixture registra nueve.
- **¿Muestras [2,4,10,20,80]?** P50=10, P95=80, máximo=80.
- **¿Primario HTTP 500 a 1ms, secundario válido a 15ms?** Gana el secundario. Un error rápido no puede ganar.

## Números de referencia y umbrales
type: tips
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md, phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md

- Llama-3.1-8B-Instruct en TRT-LLM: TTFT medio 162 ms, TPOT medio 7.33 ms.
- SLO para usuarios de un modelo de 70B: TTFT P99 <= 800 ms, TPOT P99 <= 25 ms, rendimiento útil >= 99%.
- Aplica a 2x la concurrencia pico. Toma 30-50 iteraciones.
- Usa `--mean-input-tokens 800 --stddev-input-tokens 300 --mean-output-tokens 150`.
- Umbrales de CI: TTFT P50/P95, 5xx < 5% y TPOT bajo el límite. Detén la compilación si se incumplen.
- Publica nombre de herramienta, versión de herramienta, modelo, hardware, concurrencia y distribución de prompts.