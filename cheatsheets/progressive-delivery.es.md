---
id: progressive-delivery
title: Shadow, Canary and A/B Tests for LLMs
code: SC
subtitle: Compara ejecuciones en paralelo, prueba despliegues graduales, revierte cambios y mide la deriva con pruebas A/B.
hue: 28
sources: phases/17-infrastructure-and-production/20-shadow-canary-progressive, phases/17-infrastructure-and-production/21-ab-testing-llm-features, phases/17-infrastructure-and-production/24-chaos-engineering-llm, projects/configuration-drift-explainer
source_hash: 496849859cbd8fe9
---

## Secuencia de despliegue
type: flow
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md

1. **Shadow**: el candidato recibe copias de las peticiones de producción. Las salidas van a logs, no a usuarios.
2. **Log shadow**: diferencia la salida. Registra conteos de tokens, latencia, rechazos y errores.
3. **Canary**: mueve tráfico 1%, 10%, 25%, 50%, 75%, 100%.
4. **Puertas**: comprueba cinco métricas en cada paso, cada 5 a 15 minutos.
5. **A/B**: opcional. Ejecútalo al 50% cuando el modelo nuevo sea marcadamente distinto.
6. **Promover**: pasa a 100% cuando todas las puertas de canary pasen.
7. **Rollback**: revierte el flag. Fija el digest fijado al modelo anterior.

## Puertas de canary en el simulador
type: defaults
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/code/main.py, phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `STAGES` | 0.01, 0.10, 0.25, 0.50, 0.75, 1.00 | Seis cuotas de tráfico |
| `latency_p99_ms` | 1.5 | Línea base 900 ms |
| `cost_per_req` | 1.2 | Línea base 0.02. Violación por encima del 20% |
| `error_rate` | 2.0 | 5xx más rechazos explícitos |
| `output_len_p99` | 1.4 | Línea base 450 tokens |
| `thumbs_down_rate` | 1.5 | Línea base 0.03 |
| Ruido `rng.uniform` | 0.92, 1.08 | Ruido sobre cada métrica medida |

## Ejecutar los laboratorios
type: task-table
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/code/main.py, phases/17-infrastructure-and-production/21-ab-testing-llm-features/code/main.py, phases/17-infrastructure-and-production/24-chaos-engineering-llm/code/main.py

| Tarea | Código |
|---|---|
| Simulador de canary, lección 20 | `code/main.py` |
| Inyectar una regresión de coste del 25% | `Regression(cost_mult=1.25)` |
| Inyectar una regresión de latencia del 80% | `Regression(latency_mult=1.80)` |
| Comprobar una etapa contra las puertas | `check_gates(metrics)` |
| Simulador A/B secuencial, lección 21 | `code/main.py` |
| Tamaño de muestra al 80% de potencia | `fixed_sample_size(baseline, lift)` |
| Simular un lift del 5% | `simulate(0.03, 0.0315)` |
| Runner de caos, lección 24 | `run_experiment(e)` |

## Términos de despliegue gradual y A/B
type: concepts
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md, phases/17-infrastructure-and-production/21-ab-testing-llm-features/docs/en.md

- **Modo shadow**: impacto cero en usuarios. Es una prueba de humo, no una prueba de calidad.
- **Canary**: despliegue gradual a usuarios reales, con puertas de métricas.
- **No determinismo**: hasta 15% de variación de acierto entre corridas con entradas idénticas.
- **Flag de política**: rollback en config. Toma segundos, no horas.
- **Pin de modelo**: digest inmutable del registry. No se auto-actualiza.
- **Evaluación vs A/B**: una evaluación pregunta "¿puede el modelo hacer el trabajo?". Una prueba A/B pregunta "¿les importa a los usuarios?".
- **CUPED**: elimina la varianza del periodo previo. La reducción típica es 30-70%.
- **SRM**: desajuste de proporción de muestra. Una división 50/50 que da 47/53 está rota.

## Regla de parada secuencial
type: annotated-code
lang: python
from: phases/17-infrastructure-and-production/21-ab-testing-llm-features/code/main.py

```python
required = fixed_sample_size(baseline, lift)  # potencia 80%, alpha 0.05
adjusted = int(required * 1.4)  # margen por el no determinismo del LLM
if n_a > 100 and n_b > 100 and sequential_stopped_at is None:
    z = z_statistic(success_a, n_a, success_b, n_b)
    n_total = n_a + n_b
    threshold = math.sqrt(2 * math.log(1 / 0.05) + math.log(n_total))  # crece con log(n)
    if abs(z) > threshold:
        sequential_stopped_at = n_total  # para temprano ante un ganador claro
```

## Planos del caos
type: architecture
from: phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md

```arch
node | control | 1,1 | Plano de control | planificador de experimentos | process
node | target | 2,1 | Plano objetivo | servicios, pods, data stores | process
node | obs | 2,2 | Plano de observabilidad | correlación por trace-ID | store
node | safety | 1,2 | Plano de seguridad | kill switch, puertas de presupuesto | process
node | feedback | 3,2 | Bucle de retroalimentación | SLO, runbooks, arreglos | store
edge | control | target | inyectar falla
edge | target | obs | métricas, trazas, logs
edge | obs | safety | burn rate
edge | safety | control | abortar
edge | obs | feedback | hallazgos
```

## Experimentos del runner de caos
type: command-table
from: phases/17-infrastructure-and-production/24-chaos-engineering-llm/code/main.py

| Comando | Qué hace |
|---|---|
| `ERROR_BUDGET_PER_DAY = 0.001` | SLO 99.9% |
| `EXPECTED_ERROR_RATE = 0.0005` | Tasa de error de línea base |
| `burn_rate > 2.0` | Primera mitad de la regla de aborto |
| `e.blast_radius_pct > 0.2` | Segunda mitad. Ambas deben ser verdaderas |
| `pod kill (1 decode replica)` | 5 min, 5% de blast. Completa |
| `provider 429 fallback` | 5 min, 30% de blast. Aborta |
| `malformed prompt tokenizer stall` | 3 min, 10% de blast. Completa |

## Comandos del explicador de drift
type: command-table
span: 2
from: projects/configuration-drift-explainer/README.md

| Comando | Qué hace |
|---|---|
| `go run . --input fixtures/config.json --out /tmp/drift.json` | Escribe el reporte de drift a un archivo |
| `go build -o /tmp/drift-explainer .` | Construye el binario |
| `/tmp/drift-explainer --input fixtures/config.json --check` | Devuelve 2 cuando hay drift |
| `python3 scripts/project_test.py configuration-drift-explainer --init <work>` | Crea un esqueleto nuevo |
| `python3 scripts/project_test.py configuration-drift-explainer --stage 1 --path <work> --strict` | Califica una etapa |
| `python3 scripts/project_test.py configuration-drift-explainer --all --solution --strict` | Califica la solución de referencia |

## Reporte de drift
type: concepts
from: projects/configuration-drift-explainer/solution/main.go, projects/configuration-drift-explainer/README.md

- **Entrada**: `layers`, `observed` y opcionalmente `sensitive`. Las capas posteriores ganan.
- **equal**: el valor efectivo y el valor observado coinciden.
- **changed**: los valores difieren bajo `reflect.DeepEqual`.
- **missing**: las capas declaran la clave. La config observada no.
- **unexpected**: la config observada tiene una clave que ninguna capa declara.
- **Historial**: cada capa que fijó la clave, en orden. Los valores opacados se conservan.
- **Redacción**: los nombres password, secret, token, api-key y credential se vuelven `[REDACTED]`.
- **Salida**: `schemaVersion` 1. El archivo tiene permisos solo-del-dueño `0600`.

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md, phases/17-infrastructure-and-production/21-ab-testing-llm-features/docs/en.md, phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md, projects/configuration-drift-explainer/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Coste +40% un día después del cambio | Sin paso shadow ni canary | Shadow primero. Puerta de coste al 20% sobre la línea base |
| El rollback tarda 3 horas | El rollback exige un redespliegue | Cambia el flag de política. Fija el digest viejo |
| Falsa alarma de las puertas de canary | Las puertas quedan dentro del piso de ruido | Fija las puertas por encima del piso de ruido |
| Puerta de feedback ruidosa al 1% | Solo 50-150 puntos de datos por ventana | Pausa más tiempo en cada paso |
| La división 50/50 da 47/53 | SRM. La asignación está rota | Arregla primero el hash de asignación |
| El A/B nunca alcanza significancia | El no determinismo reduce el tamaño efectivo de muestra | Multiplica el tamaño de muestra por 1.3 a 1.5 |
| OOM tras 429s del proveedor | Los reintentos del gateway amplifican concurrencia | Inyecta un 429 de proveedor durante 5 minutos |
| Valor confidencial en el reporte de drift | Un nombre de clave inocente oculta un valor confidencial | Añade la clave a `sensitive` |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md, phases/17-infrastructure-and-production/21-ab-testing-llm-features/docs/en.md, phases/17-infrastructure-and-production/24-chaos-engineering-llm/code/main.py, projects/configuration-drift-explainer/README.md

- **¿El modo shadow prueba calidad?** No. Solo detecta coste, longitud, rechazos y errores duros.
- **¿Cuándo te saltas el paso A/B?** Cuando el modelo nuevo es solo una versión mejorada.
- **¿"Estable" equivale a línea base?** No. Estable significa dentro de la varianza esperada.
- **¿20 tests con 95% de confianza?** Un falso positivo por azar. Usa Bonferroni o Benjamini-Hochberg.
- **¿Qué experimento de caos aborta?** El 429 de proveedor. El burn rate supera 2.0 y el blast radius supera el 20%.
- **¿Qué devuelve `--check` con deriva?** Estado de salida 2.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md, phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md, projects/configuration-drift-explainer/README.md

- Arregla la ruta de rollback antes de desplegar. No debe exigir un redespliegue.
- Rastrea el coste por petición. Un modelo 20% mejor puede costar 3x por llamada.
- Pausa el caos cuando el burn del presupuesto diario de errores supere 2x lo esperado.
- Primer test de caos: matar un pod de una réplica de decode bajo tráfico estable.
- Cadencia: canary semanal, game day mensual, auditoría trimestral.
- Pon identificadores de fuente con nombre en los nombres de capa, nunca valores confidenciales.