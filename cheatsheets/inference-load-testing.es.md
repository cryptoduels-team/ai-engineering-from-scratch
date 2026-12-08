---
id: inference-load-testing
title: Inference Metrics and Load Testing
code: IM
subtitle: Find why a load test lies. TTFT, TPOT, goodput, P99, realistic prompts, retry storms and hedged reads.
hue: 352
sources: phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/22-load-testing-llm-apis, projects/retry-storm-lab, projects/hedged-request-lab
source_hash: 26e858df4a14ef8f
---

## Síntomas, causas, arreglos
type: troubleshooting
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput, phases/17-infrastructure-and-production/22-load-testing-llm-apis, projects/retry-storm-lab, projects/hedged-request-lab

| Síntoma | Causa | Arreglo |
|---|---|---|
| El test aguantó 500 usuarios, producción cayó a 200 | Prompts idénticos golpean el prefix cache | `--mean-input-tokens` más `--stddev-input-tokens` |
| ITL de Locust alto, el servidor está bien | Trampa del GIL: backlog de tokenización del cliente | LLM-Locust o un harness compilado |
| TPOT de GenAI-Perf 6 ms, LLMPerf 11 ms | GenAI-Perf excluye TTFT del ITL | Declara la herramienta y la definición |
| Throughput alto, los usuarios se van | Buenput bajo, la cola rompe el SLO | Gatea deploys por goodput |
| TPOT medio 9 ms, los usuarios se quejan | Cola con skew a la derecha, TPOT P99 65 ms | Reporta P50, P90, P99 |
| El TPOT salta a 50 ms | Prefill largo en una secuencia vecina | Chunked prefill |
| Todos los clientes reintentan a la vez | Esperas exponenciales sincronizadas | `--jitter=true` y un `--budget` compartido |
| El hedge parece gratis | El cancel no detiene el trabajo del servidor | Cuenta el trabajo del fixture junto a la latencia |

## Fórmulas de métricas
type: annotated-code
lang: text
span: 2
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md

```text
TTFT = queue_time + network_request + prefill_time  # before anything streams
TPOT = (decode_forward_time + scheduler_overhead) / tokens_produced  # same as ITL
E2E = TTFT + TPOT * output_tokens + network_response  # TPOT-dominated above 500 tokens
throughput = total_output_tokens / elapsed_time  # fleet efficiency only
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
| Forma | RPS constante | 0 a RPS objetivo | RPS súbito de 3-10x, luego de vuelta | Steady-state |
| Duración | 30-60 min | 15 min | 2 min | 4-8 horas |
| Atrapa | Regresiones de baseline | Punto de quiebre de capacidad, anomalías de warm-up | Latencia de autoscaling, saturación de cola, cold start | Memory leaks, drift de connection pool |

## Usa cada herramienta cuando
type: concepts
from: phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md

- **LLMPerf**: una corrida de benchmark. Tokenización en Rust, prompts con mean/stddev.
- **GenAI-Perf**: necesitas la referencia de NVIDIA. El ITL excluye TTFT.
- **LLM-Locust**: tu equipo usa Locust. Arregla la trampa del GIL.
- **guidellm**: benchmarking sintético a gran escala.
- **k6 v2026.1.0**: gates de CI/CD y tests de SLA. Streaming-aware, sin GIL.
- **k6 Operator**: tests distribuidos vía CRDs TestRun / PrivateLoadZone.
- **Vegeta**: saturación a tasa constante de un gateway o rate limit.
- **Locust 2.43.3 stock**: nunca solo para LLMs. Tiene la trampa del GIL.

## Corre los labs
type: annotated-code
lang: bash
span: 2
from: projects/retry-storm-lab/README.md, projects/hedged-request-lab/README.md

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --all --solution --strict
cd projects/retry-storm-lab/solution
go run . --clients 20 --budget 60 --jitter=false --out /tmp/synchronized.json  # synchronized waits
go run . --clients 20 --budget 60 --jitter=true --seed 7 --out /tmp/jittered.json  # seeded spread
go run . --local-http --clients 20 --budget 12 --out /tmp/retry-wire.json  # real loopback HTTP
node --experimental-strip-types cli.ts /tmp/retry-wire.json  # verify counters
cd projects/hedged-request-lab/solution
go run . --samples 3 --delay-ms 10 --out /tmp/hedge-report.json  # 80ms primary, 5ms secondary
```

## Valores por defecto de las flags del lab
type: defaults
from: projects/retry-storm-lab/solution/main.go, projects/retry-storm-lab/README.md, projects/hedged-request-lab/solution/main.go, projects/hedged-request-lab/README.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--clients` | 20 | Clientes concurrentes |
| `--budget` | 12 | Intentos de retry compartidos |
| `--base-ms` | 10 | Backoff inicial |
| `--max-ms` | 80 | Espera máxima de retry |
| `--attempts` | 4 | Intentos máximo por cliente |
| `--capacity` | 5 | Capacidad simulada por milisegundo exacto |
| `--delay-ms` | 10 | Delay del hedge |
| `--samples` | 3 | Muestras por política |

## Strings de error del lab
type: command-table
from: projects/retry-storm-lab/solution/main.go, projects/hedged-request-lab/solution/main.go

| Comando | Qué hace |
|---|---|
| `invalid bounded policy` | Base bajo 1, cap bajo la base, o attempts sobre 10 |
| `non-retryable HTTP status` | El status no es 429, 502, 503 ni 504 |
| `server delay exceeds policy cap` | Retry-After está sobre el cap de la política |
| `retry attempts or shared budget exhausted` | Sin intentos o presupuesto restante |
| `winner requires HTTP 200` | Un error rápido no puede ganar el hedge |
| `body exceeds 64 KiB` | El body de la respuesta pasa el límite de lectura |
| `no valid response` | Fallaron ambos intentos del hedge |
| `samples must be 1..100` | El conteo de muestras está fuera de rango |

## Una lectura hedged
type: flow
from: projects/hedged-request-lab/stages, projects/hedged-request-lab/README.md

1. **Cliente**: inicia el GET primario y un timer de delay.
2. **Cliente**: un primario válido antes del timer evita el hedge.
3. **Cliente**: si no, lanza a lo más un secundario. El delay es de 0 a 1 segundo.
4. **Validador**: solo HTTP 200 con un valor JSON no vacío puede ganar.
5. **Cliente**: cancela al perdedor y lo observa máximo 100ms.
6. **Receipt**: registra intentos tardíos y no observados, y la latencia del ganador.
7. **Fixture**: cuenta el trabajo del servidor que continúa tras el cancel.

## Números resueltos
type: qa
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput, projects/retry-storm-lab/stages, projects/hedged-request-lab/stages

- **¿TTFT 500 ms, 100 tokens en 700 ms de decode?** `ITL = 700/99 = 7.07 ms` en GenAI-Perf. `ITL = 1200/100 = 12.00 ms` en LLMPerf.
- **¿Veinte clientes, cuatro intentos, budget 12?** A lo más 32 llamadas en total.
- **¿Base 10, cap 25, sin jitter?** Esperas de 10,20,25,25.
- **¿Tres muestras baseline y tres hedged?** Tres llamadas contra seis. El fixture registra nueve.
- **¿Muestras [2,4,10,20,80]?** P50=10, P95=80, máximo=80.
- **¿Primario HTTP 500 a 1ms, secundario válido a 15ms?** Gana el secundario. Un error rápido no puede ganar.

## Números de referencia y gates
type: tips
from: phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md, phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md

- Llama-3.1-8B-Instruct en TRT-LLM: TTFT medio 162 ms, TPOT medio 7.33 ms.
- SLO de 70B consumer: TTFT P99 <= 800 ms, TPOT P99 <= 25 ms, goodput >= 99%.
- Corre a 2x la concurrencia pico. Toma 30-50 iteraciones.
- Usa `--mean-input-tokens 800 --stddev-input-tokens 300 --mean-output-tokens 150`.
- Gate de CI: TTFT P50/P95, 5xx < 5%, TPOT bajo el umbral. Rompe el build al violarlo.
- Publica nombre de herramienta, versión de herramienta, modelo, hardware, concurrencia y distribución de prompts.