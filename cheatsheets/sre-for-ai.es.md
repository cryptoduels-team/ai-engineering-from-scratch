---
id: sre-for-ai
title: SRE, Incidents and Postmortems for AI
code: IP
subtitle: Clasifica incidentes de LLM con agentes, valida correcciones, documenta las causas con evidencia y resume registros.
hue: 352
sources: phases/17-infrastructure-and-production/23-sre-for-ai, phases/17-infrastructure-and-production/24-chaos-engineering-llm, phases/19-capstone-projects/06-devops-troubleshooting-agent, projects/postmortem-writer, projects/log-volume-reduction-lab
source_hash: 3245264d2ae57f3e
---

## Síntomas de incidente
type: troubleshooting
from: phases/17-infrastructure-and-production/23-sre-for-ai/code/main.py, phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/ts/src/agent.ts, phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py, projects/log-volume-reduction-lab/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Tasa de error alta en checkout | OOM de vLLM por un pico de caché KV | Reinicia el pod. Baja `--gpu-memory-utilization` a 0.85 |
| Memoria GPU al 98% antes del pico | OOM de caché KV bajo concurrencia abrupta | Aplica el runbook RB-017 |
| Dos modelos discrepan sobre la causa raíz | Posible causa raíz alucinada | Escala con ambas hipótesis visibles |
| Pod OOMKilled dos veces en 10 min | Memory request 256Mi demasiado bajo | Pide 512Mi, limit 1Gi |
| CrashLoopBackOff en auth-svc | La ruta de la sonda cambió a /ready | Revierte la ruta de la sonda a /healthz |
| La imagen `checkout-api:v2.41` falla /healthz | Despliegue malo hace 14 min | Haz rollback a v2.40 tras aprobación |
| `blocked: no slack approval` | Herramienta destructiva sin aprobador | Consigue la tarjeta de Slack aprobada |
| Línea rara de disk-full perdida del contexto | Muestreo uniforme con presupuesto 8 | Usa la política `rarity` |

## Triage multiagente
type: flow
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/17-infrastructure-and-production/23-sre-for-ai/code/main.py

1. **Supervisor**: parte el incidente en subconsultas.
2. **Agente de logs**: búsqueda en logs. Encuentra el patrón de error más común.
3. **Agente de métricas**: PromQL. Encuentra el pico de memoria GPU antes de los errores.
4. **Agente de runbooks**: recuperación de documentos. Coincide con un runbook conocido.
5. **Supervisor**: agrupa causas raíz. Dos o más agentes de acuerdo significan confianza.
6. **Humano**: aprueba o redirige la hipótesis y la evidencia.
7. **Acción**: solo una acción estrecha y segura, por ejemplo reiniciar el pod.

## Agente de diagnóstico K8s
type: architecture
from: phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md

```arch
node | hook | 1,1 | Webhook de alerta | PagerDuty o Alertmanager | client
node | recv | 2,1 | Receptor FastAPI | objeto afectado, fallo de SLO | process
node | agent | 3,1 | Agente de causa raíz | muestrear, recorrer, hipótesis | model
node | graph | 2,2 | Grafo K8s | propiedad, planificación | store
node | tele | 3,2 | Tramos de telemetría | Prometheus, Loki, Tempo | store
node | slack | 4,1 | Resumen de Slack | top-3, botones de aprobación | client
node | argo | 4,2 | Gancho de ArgoCD | tras aprobación | process
node | audit | 4,3 | Registro de auditoría | considerado frente a ejecutado | store
edge | hook | recv | webhook
edge | recv | agent | alerta
edge | agent | graph | recorrido
edge | agent | tele | últimos 15 min
edge | agent | slack | hipótesis ordenadas
edge | slack | argo | aprobado
edge | argo | audit | añadir
```

## Alcance de la remediación
type: comparison
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py, phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md

| Factor | Seguro, estrecho | No seguro, amplio |
|---|---|---|
| Pods y código | Reiniciar el pod | Desplegar código nuevo |
| Despliegues | Revertir un despliegue específico | Cambiar la topología del servicio |
| Capacidad | Escalar dentro de límites pre-aprobados | Modificar límites de recursos |
| Config y acceso | Activar bandera de características preaprobada | Cambiar IAM, alterar bases de datos |
| Verbos RBAC | get, list, describe | delete, exec, scale |
| Herramientas del capstone | `kubectl_get`, `promql`, `logql` | `kubectl_delete`, `argocd_rollback` |
| Puerta | Se ejecuta una vez | Necesita aprobación de Slack |

## Puntuación de hipótesis
type: annotated-code
lang: python
from: phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py

```python
def score(self) -> float:
    recency_w = max(0.0, 1.0 - self.recency_mins / 60.0)  # 0 tras 60 min
    path_w = 1.0 / (1 + self.path_len)  # prima la ruta corta del grafo
    return (recency_w * 0.35 +
            self.specificity * 0.35 +  # 0..1
            min(len(self.citations), 5) / 5 * 0.2 +  # máximo de 5 citas
            path_w * 0.1)
```

## Ejecutar los labs
type: task-table
span: 2
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/main.py, phases/19-capstone-projects/06-devops-troubleshooting-agent/code/ts/README.md, projects/postmortem-writer/README.md, projects/log-volume-reduction-lab/README.md

| Tarea | Código |
|---|---|
| Simulador de triage multiagente, lección 23 | `code/main.py` |
| Agente de grafo K8s con puerta de aprobación | `python main.py` |
| Autochequeo del esqueleto de Slack, luego pruebas | `npm start` y `npm test` |
| Servidor interactivo de Slack | `npm run serve` |
| Paquete de postmortem desde los ejemplos | `go run . --events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet` |
| Construir la herramienta de contexto de logs | `rustc --edition 2021 main.rs -o /tmp/log-context` |
| Compactar logs, presupuesto 8, rareza | `/tmp/log-context fixtures/burst.log 8 rarity /tmp/context.jsonl` |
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
| Reclamaciones y acciones | 100 | Cada uno, por revisión |

## Reglas del paquete de postmortem
type: concepts
from: projects/postmortem-writer/solution/stage1.go, projects/postmortem-writer/solution/stage2.go, projects/postmortem-writer/solution/stage3.go, projects/postmortem-writer/solution/integration.go, projects/postmortem-writer/solution/main.go, projects/postmortem-writer/README.md

- **Evento**: una fila JSONL con `id`, `second`, `kind` y `message`.
- **Línea de tiempo**: ordena por second. Los empates se ordenan por ID.
- **Reclamación**: texto no vacío y al menos un ID de evento conocido distinto.
- **Cita**: cada ID de evidencia necesita un substring exacto de su mensaje.
- **Aprobación**: `approved` necesita un `sourceSHA256` coincidente y un revisor.
- **Acción**: estado `open`, `doing` o `done`. Solo `open` puede no tener owner.
- **Salida**: index.html, packet.json y packet.txt, escritos con `0600`.

## Cadenas de error
type: command-table
from: projects/postmortem-writer/solution/integration.go, projects/postmortem-writer/solution/types.go, projects/log-volume-reduction-lab/solution/main.rs, projects/log-volume-reduction-lab/solution/main.py

| Comando | Qué hace |
|---|---|
| `review source changed` | El hash de la revisión difiere del archivo de eventos |
| `approval requires matching source and reviewer` | Reclamación aprobada sin hash o revisor |
| `quote for <id>` | La cita está vacía o no está en el mensaje |
| `budget exceeded` | Demasiados eventos, reclamaciones o bytes |
| `conflict` | ID de evento o de evidencia duplicado |
| `expected LEVEL<TAB>message` | La línea de log no trae tabulador |
| `group count mismatch` | El conteo del contexto difiere del origen |
| `invalid locator` | firstLine o lastLine fuera de rango |

## Preguntas y respuestas
type: qa
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/19-capstone-projects/06-devops-troubleshooting-agent/docs/en.md, projects/postmortem-writer/solution/stage4.go, projects/log-volume-reduction-lab/README.md

- **¿Qué registra el registro de auditoría?** Cada comando considerado, ejecutado o aprobado, y quién lo aprobó.
- **¿Cuál es el nivel del capstone?** Al menos 80% de causa raíz correcta en 20 incidentes sintéticos.
- **¿Qué tan rápida es una hipótesis?** p50 por debajo de 5 minutos de la alerta al resumen de Slack.
- **¿Ayuda la predicción sola?** No. Las predicciones sin acción son tableros.
- **¿El paquete prueba la causa?** No. Se comprueba la procedencia. La causalidad exige revisión.
- **¿Muestreo uniforme o de rareza?** Rareza. El uniforme con presupuesto 8 pierde la línea 138.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md, phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md, projects/log-volume-reduction-lab/README.md

- Escribe runbooks con secciones de síntoma, hipótesis, verificar y actuar.
- Guarda runbooks y postmortems en una base vectorial para su recuperación.
- Antes del caos, ten SLI/SLO, observabilidad, rollback automatizado, runbooks y guardia.
- Haz un día de juego mensual. Termínalo con un postmortem.
- Redacta previamente los logs antes de mandar contexto a un asistente.