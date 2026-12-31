---
id: agent-benchmarks
title: Agent Benchmarks: SWE-bench to OSWorld
code: AB
subtitle: Elige pruebas de referencia, detecta la contaminación de datos y compara resultados con el mismo denominador.
hue: 28
sources: phases/14-agent-engineering/19-benchmarks-swebench-gaia, phases/14-agent-engineering/20-benchmarks-webarena-osworld, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks, projects/harness-bench
source_hash: 7ff044c00ba88674
---

## Evaluación de un solo agente
type: comparison
span: 2
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md

| Factor | SWE-bench | GAIA | WebArena | OSWorld |
|---|---|---|---|---|
| Pruebas | Correcciones de código | Uso de herramientas | Tareas web largas | Tareas en equipos reales |
| Tamaño | 2,294 incidencias, 12 repositorios Python | 466 preguntas, 300 privadas | 812 tareas, 4 aplicaciones | 369 tareas, 3 SO |
| Entrada | Código previo e incidencia | Pregunta web o multimodal | Aplicaciones propias y utilidades | Capturas de 1920×1080 |
| Evaluación | Pruebas FAIL_TO_PASS y PASS_TO_PASS | No indicada | Ejecución y API del entorno | No indicada |
| Mejor al publicarse | SWE-agent 12.5% | GPT-4 con plugins 15% | Agente GPT-4 14.41% | Mejor modelo 12.24% |
| Humano | No se da | 92% | 78.24% | 72.36% |
| Riesgo | Contaminación | Confundir con pruebas de código | Versiones obsoletas | Localización en pantalla |

## Pruebas comparativas de sistemas multiagente
type: comparison
span: 2
from: phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md

| Factor | MARBLE | COMMA | MedAgentBoard | SWE-bench Pro |
|---|---|---|---|---|
| Mide | Estrella, cadena, árbol y grafo | Información multimodal asimétrica | 4 tipos de tareas médicas | Sin contaminación, cortes posteriores |
| Evaluación | Hitos y avance parcial | Colaboración entre agentes | Equipo, LLM único o reglas | 1865 problemas, 41 repositorios |
| Resultado | El grafo gana en investigación | Cuesta superar el azar | Los equipos no dominan | ~23% en Pro y 70%+ en Verified |
| Lección | Planificar aporta ~3% | Primero mide | Sobra complejidad | Verified no basta |

## Cuándo usar cada uno
type: tips
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md

- SWE-bench Verified: agentes de programación. Indica siempre la versión evaluada.
- SWE-bench Pro: permite comprobar si hay contaminación. Úsalo como control.
- GAIA: agentes generalistas. Usa el conjunto privado de la clasificación.
- AgentBench: comparación entre 8 entornos.
- WebArena Verified: agentes web. Alójalo para evaluar de forma continua.
- OSWorld: agentes de escritorio. Usa máquinas virtuales.
- MARBLE: compara estructuras de coordinación en igualdad de condiciones.
- AgentArch: justifica cada capa de una arquitectura empresarial.
- Pruebas propias: registra trayectorias de referencia para las 20 tareas clave del producto.

## Control de SWE-bench: run_task
type: flow
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/code/main.py, phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md

1. **Evaluador**: copia `state_before` y cuenta cuántas pruebas FAIL_TO_PASS y PASS_TO_PASS pasan.
2. **Agente**: aplica el parche a una copia del estado.
3. **Evaluador**: vuelve a contar los aciertos tras aplicar el parche.
4. **Corrección**: ahora deben pasar las pruebas FAIL_TO_PASS.
5. **Ausencia de regresiones**: `ptp_broke` debe ser 0.
6. **Resultado**: `resolved` vale true solo si se cumplen ambos requisitos.
7. **Informe**: tasa de resolución = tareas resueltas / tareas totales.

## Pipeline de Harness Bench
type: architecture
from: projects/harness-bench/solution, projects/harness-bench/README.md

```arch
node | cases | 1,1 | Cases JSON | ID, Prompt, Expected | store
node | load | 2,1 | Cases() | decodificación estricta, 1000 máx
node | eval | 3,1 | EvaluatePolicy() | 3 políticas, presupuesto | process
node | board | 4,1 | Leaderboard() | denominadores iguales
node | rec | 2,2 | Recording | authored_fixture | store
node | http | 3,2 | HTTPModel() | chat-completions | model
node | score | 4,2 | Correct() | contrato exacto de respuesta
edge | cases | load |
edge | load | eval | casos
edge | rec | eval | NewModel
edge | http | eval | ContextModel
edge | eval | score | respuesta
edge | eval | board | resultado
```

## Ejecuta las lecciones y el proyecto
type: command-table
span: 2
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, projects/harness-bench/README.md, projects/harness-bench/stages

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Ejecuta el evaluador de ejemplo de las lecciones 14.19, 14.20 y 16.24 |
| `python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work` | Crea el entorno de aprendizaje |
| `python3 scripts/project_test.py harness-bench --stage 1 --path /tmp/harness-bench-work --strict` | Califica una etapa |
| `python3 scripts/project_test.py harness-bench --all --solution --strict` | Califica la solución de referencia |
| `go run . --budget 2 --out /tmp/orchard-budget.json` | Reproduce Orchard con 2 llamadas por estrategia |
| `go run . --cases <cases.json> --endpoint <url> --model <model>` | Consulta un modelo por la API chat-completions |
| `--key-env <VAR>` | Indica la variable de entorno que contiene la clave |

## Métricas del evaluador en Python
type: annotated-code
lang: python
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/code/main.py, phases/14-agent-engineering/20-benchmarks-webarena-osworld/code/main.py, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/code/main.py

```python
resolved = (ftp_post == len(task.fail_to_pass)) and (ptp_broke == 0)
score = steps + modalities + tools    # nivel GAIA: <=2 da 1, <=5 da 2, si no 3
efficiency = steps / task.gold_steps  # eficiencia, referencia 1.0
delta = r["accuracy_seen"] - r["accuracy_held"]
contam_flag = "*" if delta > 0.1 else " "  # usa la exactitud del conjunto reservado
vs_random = r["accuracy_held"] - rand_baseline  # referencia 0.15
r = run_bench(sys, n_seen=40, n_held=160, seed=17)
```

## Valores predeterminados de la CLI
type: defaults
from: projects/harness-bench/solution/main.go, projects/harness-bench/README.md, projects/harness-bench/solution/adapters.go

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--cases` | fixtures/orchard-cases.json | Lista de casos en JSON |
| `--recording` | fixtures/orchard-recording.json | Se ignora cuando `--endpoint` está definido |
| `--budget` | 4 | Llamadas al modelo por estrategia, máx 10000 |
| `--timeout` | 30s | Plazo por estrategia, máx 5 minutos |
| `--temperature` | 0 | Temperatura de muestreo HTTP |
| `--max-tokens` | 128 | Máximo de tokens de salida HTTP |
| Límite de casos | 1000 | Archivos de hasta un MiB |
| Tope HTTP por solicitud | diez segundos | Se rechazan redirecciones y URL con parámetros de consulta |

## Solución de problemas
type: troubleshooting
span: 2
from: projects/harness-bench/stages, projects/harness-bench/solution, projects/harness-bench/README.md, phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/code/main.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Cases` devuelve `ErrConflict` | Dos casos comparten un ID | Dale un ID único a cada caso |
| `Cases` da error en respuesta válida | Clave `Expected` mal escrita | Corrige la clave; campos desconocidos se rechazan |
| `Leaderboard` da `ErrConflict` | Cambió la huella de datos o modelo, o el presupuesto | Repite con una configuración común |
| `15 min` falla contra `15 minutes` | Contrato de respuesta exacta | Declara variantes en un contrato aparte |
| Estado `budget-exhausted` | Un reintento agotó el presupuesto | Los casos restantes cuentan en `Total`. Sube `--budget` |
| `recording exhausted for requested prompt` | Falta el prompt o se agotó la lista | Agrega el prompt exacto a `responses` |
| SWE-bench baja del 50% al 35% en SWE-bench+ | La incidencia revela la solución | Publica resultados de Verified y SWE-bench+ |
| Diferencia superior a 0.1, marca `*` | Mayor acierto en tareas conocidas | Cita la exactitud del conjunto reservado |

## Números para recordar
type: concepts
from: phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, phases/14-agent-engineering/20-benchmarks-webarena-osworld/docs/en.md, phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, projects/harness-bench/README.md

- **SWE-bench+**: el 32.67% de los parches exitosos tenía filtraciones de soluciones y el 31.08%, pruebas débiles.
- **Fechas de corte**: más del 94% de las incidencias de SWE-bench son anteriores al corte de entrenamiento de la mayoría de los modelos.
- **OSWorld-Human**: los mejores agentes necesitan de 1.4 a 2.7 veces los pasos de referencia.
- **OSWorld-G**: 564 casos para medir la localización visual por separado de la planificación.
- **Ganancia de equipo**: ~30-40 puntos en SWE-bench Pro.
- **Costo de coordinación**: aparece a partir de ~4 agentes conectados en grafo.
- **Reproducción de Orchard**: baseline 1/3 en 3 llamadas, error-retry 2/3 en 4 y evidence 3/3 en 3.
- **No se mide**: costo, seguridad ante ataques, tu dominio ni el peor 1% de los casos.

## Afirmaciones
type: qa
from: phases/16-multi-agent-and-swarms/24-evaluation-coordination-benchmarks/docs/en.md, phases/14-agent-engineering/19-benchmarks-swebench-gaia/docs/en.md, projects/harness-bench/README.md

- **¿Qué prueba y partición?** Verified y Pro difieren mucho. No mezcles sus resultados.
- **¿Contaminación?** Comprueba si la prueba se publicó después del corte de entrenamiento. Si no, interpreta los datos con cautela.
- **¿Qué referencias?** Un LLM, el azar y equipos anteriores. No basta una copia sin ajustar.
- **¿Significación?** Indica N ensayos, valor p e intervalo de confianza. Una sola ejecución puede engañar.
- **¿Costo?** Tokens por tarea y tiempo transcurrido. Informa P50/P75/P95, no solo el promedio.
- **¿Resultados comparables?** Verifica los SHA-256 de los datos y del modelo y el límite de llamadas.
- **¿Reintentar por una respuesta incorrecta?** No. Los reintentos por error no consultan la respuesta esperada.