---
id: sre-for-ai
title: SRE, Incidents and Postmortems for AI
code: IP
subtitle: Triage LLM incidents with agents, gate every fix, write evidence-bound postmortems and compact logs for an assistant.
hue: 352
sources: phases/17-infrastructure-and-production/23-sre-for-ai, phases/17-infrastructure-and-production/24-chaos-engineering-llm, phases/19-capstone-projects/06-devops-troubleshooting-agent, projects/postmortem-writer, projects/log-volume-reduction-lab
source_hash: 3245264d2ae57f3e
---

## Síntomas de incidente
type: troubleshooting
from: phases/17-infrastructure-and-production/23-sre-for-ai/code/main.py, phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/ts/src/agent.ts, phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py, projects/log-volume-reduction-lab/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Tasa de error alta en checkout | OOM de vLLM por un pico de cache KV | Reinicia el pod. Baja `--gpu-memory-utilization` a 0.85 |
| Memoria GPU al 98% antes del pico | OOM de cache KV bajo concurrencia abrupta | Aplica el runbook RB-017 |
| Dos modelos discrepan sobre la causa raíz | Posible causa raíz alucinada | Escala con ambas hipótesis visibles |
| Pod OOMKilled dos veces en 10 min | Memory request 256Mi demasiado bajo | Pide 512Mi, limit 1Gi |
| CrashLoopBackOff en auth-svc | La ruta del probe cambió a /ready | Revierte la ruta del probe a /healthz |
| La imagen `checkout-api:v2.41` falla /healthz | Rollout malo hace 14 min | Haz rollback a v2.40 tras aprobación |
| `blocked: no slack approval` | Herramienta destructiva sin aprobador | Consigue la tarjeta de Slack aprobada |
| Línea rara de disk-full perdida del contexto | Muestreo uniforme con budget 8 | Usa la política `rarity` |

## Triage multiagente
type: flow
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/17-infrastructure-and-production/23-sre-for-ai/code/main.py

1. **Supervisor**: parte el incidente en sub-queries.
2. **Agente de logs**: búsqueda en logs. Encuentra el patrón de error más común.
3. **Agente de métricas**: PromQL. Encuentra el pico de memoria GPU antes de los errores.
4. **Agente de runbooks**: retrieval de docs. Casa un runbook conocido.
5. **Supervisor**: agrupa causas raíz. Dos o más agentes de acuerdo significan confianza.
6. **Humano**: aprueba o redirige la hipótesis y la evidencia.
7. **Acción**: solo una acción estrecha y segura, por ejemplo reiniciar el pod.

## Agente de troubleshooting K8s
type: architecture
from: phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md

```arch
node | hook | 1,1 | Alert webhook | PagerDuty or Alertmanager | client
node | recv | 2,1 | FastAPI receiver | affected object, SLO breach | process
node | agent | 3,1 | Root-cause agent | sample, walk, hypothesize | model
node | graph | 2,2 | K8s knowledge graph | ownership, scheduling | store
node | tele | 3,2 | Telemetry slices | Prometheus, Loki, Tempo | store
node | slack | 4,1 | Slack brief | top-3, approval buttons | client
node | argo | 4,2 | ArgoCD rollback hook | after approval | process
node | audit | 4,3 | Audit log | considered vs executed | store
edge | hook | recv | webhook
edge | recv | agent | alert
edge | agent | graph | walk
edge | agent | tele | last 15m
edge | agent | slack | ranked hypotheses
edge | slack | argo | approved
edge | argo | audit | append
```

## Scope de remediación
type: comparison
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py, phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md

| Factor | Seguro, estrecho | No seguro, amplio |
|---|---|---|
| Pods y código | Reiniciar el pod | Deployar código nuevo |
| Deploys | Revertir un deploy específico | Cambiar la topología del servicio |
| Capacidad | Escalar dentro de límites pre-aprobados | Modificar resource limits |
| Config y acceso | Activar un feature flag pre-aprobado | Cambiar IAM, alterar bases de datos |
| Verbos RBAC | get, list, describe | delete, exec, scale |
| Herramientas del capstone | `kubectl_get`, `promql`, `logql` | `kubectl_delete`, `argocd_rollback` |
| Gate | Corre una vez | Necesita aprobación de Slack |

## Score de hipótesis
type: annotated-code
lang: python
from: phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py

```python
def score(self) -> float:
    recency_w = max(0.0, 1.0 - self.recency_mins / 60.0)  # 0 after 60 min
    path_w = 1.0 / (1 + self.path_len)  # short graph path wins
    return (recency_w * 0.35 +
            self.specificity * 0.35 +  # 0..1
            min(len(self.citations), 5) / 5 * 0.2 +  # caps at 5 citations
            path_w * 0.1)
```

## Ejecutar los labs
type: task-table
span: 2
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/ts/README.md, projects/postmortem-writer/README.md, projects/log-volume-reduction-lab/README.md

| Tarea | Código |
|---|---|
| Simulador de triage multiagente, lección 23 | `code/main.py` |
| Agente de grafo K8s con gate de aprobación | `python main.py` |
| Auto-chequeo del esqueleto de Slack, luego tests | `npm start` y `npm test` |
| Servidor interactivo de Slack | `npm run serve` |
| Paquete de postmortem desde los ejemplos | `go run . --events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet` |
| Construir la herramienta de contexto de logs | `rustc --edition 2021 main.rs -o /tmp/log-context` |
| Compactar logs, budget 8, rarity | `/tmp/log-context fixtures/burst.log 8 rarity /tmp/context.jsonl` |
| Reporte de cobertura de plantillas raras | `python3 main.py fixtures/burst.log /tmp/context.jsonl --out /tmp/coverage.json` |

## Límites en el código
type: defaults
from: phases/19-capstone-projects/06-devops-troubleshooting-agent/code/ts/src/slack_verify.ts, projects/log-volume-reduction-lab/solution/main.rs, projects/log-volume-reduction-lab/solution/main.py, projects/postmortem-writer/solution/integration.go

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `REPLAY_WINDOW_SECONDS` | 60 * 5 | Las peticiones de Slack viejas están obsoletas |
| `SIGNATURE_VERSION` | v0 | HMAC sha256 sobre v0:ts:body |
| `rare_max` | 2 | Frecuencia de plantilla rara |
| Tamaño de entrada de log | 1_048_576 | Bytes, un MiB |
| Registros de log | 10_000 | Líneas por entrada |
| Longitud de línea de log | 4096 | Bytes por línea |
| Tamaño del JSONL de eventos | 2<<20 | Eventos del postmortem |
| Claims y acciones | 100 | Cada uno, por review |

## Reglas del paquete de postmortem
type: concepts
from: projects/postmortem-writer/solution/stage1.go, projects/postmortem-writer/solution/stage2.go, projects/postmortem-writer/solution/stage3.go, projects/postmortem-writer/solution/integration.go, projects/postmortem-writer/solution/main.go, projects/postmortem-writer/README.md

- **Evento**: una fila JSONL con `id`, `second`, `kind` y `message`.
- **Timeline**: ordena por second. Los empates se ordenan por ID.
- **Claim**: texto no vacío y al menos un ID de evento conocido distinto.
- **Quote**: cada ID de evidencia necesita un substring exacto de su mensaje.
- **Approval**: `approved` necesita un `sourceSHA256` coincidente y un revisor.
- **Action**: estado `open`, `doing` o `done`. Solo `open` puede no tener owner.
- **Output**: index.html, packet.json y packet.txt, escritos con `0600`.

## Cadenas de error
type: command-table
from: projects/postmortem-writer/solution/integration.go, projects/postmortem-writer/solution/types.go, projects/log-volume-reduction-lab/solution/main.rs, projects/log-volume-reduction-lab/solution/main.py

| Comando | Qué hace |
|---|---|
| `review source changed` | El hash del review difiere del archivo de eventos |
| `approval requires matching source and reviewer` | Claim aprobado sin hash o revisor |
| `quote for <id>` | La cita está vacía o no está en el mensaje |
| `budget exceeded` | Demasiados eventos, claims o bytes |
| `conflict` | ID de evento o de evidencia duplicado |
| `expected LEVEL<TAB>message` | La línea de log no trae tab |
| `group count mismatch` | El conteo del contexto difiere del origen |
| `invalid locator` | firstLine o lastLine fuera de rango |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md, projects/postmortem-writer/solution/stage4.go, projects/log-volume-reduction-lab/README.md

- **¿Qué registra el audit log?** Cada comando considerado, ejecutado o aprobado, y quién lo aprobó.
- **¿Cuál es la vara del capstone?** Al menos 80% de causa raíz correcta en 20 incidentes sintéticos.
- **¿Qué tan rápido es una hipótesis?** p50 por debajo de 5 minutos del alert al brief de Slack.
- **¿Ayuda la predicción sola?** No. Las predicciones sin actuacción son dashboards.
- **¿El paquete prueba la causa?** No. Se comprueba la procedencia. La causalidad exige review.
- **¿Muestreo uniforme o de rareza?** Rareza. El uniforme con budget 8 pierde la línea 138.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md, projects/log-volume-reduction-lab/README.md

- Escribe runbooks con secciones de síntoma, hipótesis, verificar y actuar.
- Guarda runbooks y post-mortems en una vector DB para retrieval.
- Antes del chaos, ten SLI/SLO, observabilidad, rollback automatizado, runbooks y on-call.
- Haz un game day mensual. Termínalo con un postmortem.
- Pre-redacta los logs antes de mandar contexto a un asistente.