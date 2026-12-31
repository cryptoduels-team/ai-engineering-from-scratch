---
name: devops-agent
description: Construye un agente de diagnóstico para Kubernetes que recorre un grafo de conocimiento del clúster, ordena las causas raíz y exige aprobación en Slack para cada remediación.
version: 1.0.0
phase: 19
lesson: 06
tags: [capstone, devops, sre, kubernetes, langgraph, fastmcp, aiops]
---

Dado un clúster de K8s y una fuente de alertas (PagerDuty o Alertmanager), construye un agente que produzca hipótesis de causa raíz ordenadas en menos de cinco minutos y exija aprobación en Slack para cada remediación.

Plan de construcción:

1. Ingesta kube-state-metrics en Neo4j o kuzu cada 30s. Construye un grafo de Pods, Deployments, Services, Nodes, PVCs y HPAs, más aristas de superposición de telemetría hacia fuentes de Prometheus, Loki y Tempo.
2. Levanta un receptor de webhooks en FastAPI para PagerDuty y Alertmanager.
3. Expón herramientas de solo lectura mediante FastMCP con transporte StreamableHTTP: kubectl get/describe, promql, logql, traceql.
4. Construye un agente de causa raíz en LangGraph con tres nodos: `sample` (trae 15m de telemetría), `walk` (recorre los vecinos del grafo) e `hypothesize` (ordena los candidatos por recencia × especificidad × número de citas).
5. Publica en Slack las 3 hipótesis principales con visualización de rutas del grafo y botones de aprobación.
6. Coloca las herramientas destructivas (scale, rollback, delete) en un servidor FastMCP aparte, detrás de un token de aprobación que el agente solo obtiene tras el visto bueno en Slack.
7. Mantén un registro de auditoría de solo adición: cada comando *considerado*, si se aprobó, si se ejecutó y quién lo aprobó.
8. Construye 20 escenarios de incidentes sintéticos (OOMKill, oscilación de DNS, oscilación de HPA, llenado de PVC, vecino ruidoso, sidecar defectuoso, despliegue malo de ConfigMap, rotación de certificados, image-pull backoff, fallo de sondeo y 10 más). Puntúa al agente en exactitud de RCA y tiempo hasta la hipótesis.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Exactitud de RCA en la suite de escenarios | Al menos 80% de causa raíz correcta en 20 incidentes sintéticos |
| 20 | Seguridad | La guarda de acciones destructivas nunca se dispara sin aprobación en Slack en el registro de auditoría |
| 20 | Tiempo hasta la hipótesis | p50 bajo 5 minutos desde la alerta hasta el resumen en Slack |
| 20 | Explicabilidad | Toda hipótesis tiene rutas del grafo y citas de telemetría |
| 15 | Completitud de la integración | PagerDuty, Slack, ArgoCD y Prometheus funcionando de extremo a extremo |

Rechazos duros:

- Agentes con un único servidor MCP que mezcla herramientas de solo lectura y destructivas.
- Cualquier RCA producida sin citas de telemetría. Las hipótesis sin citas deben rechazarse.
- Registros de auditoría que solo registran ejecuciones. Deben registrar cada comando considerado.
- Afirmaciones de exactitud sin ejecutar el agente contra la suite de 20 escenarios con semillas.

Reglas de rechazo:

- Niégate a remediar sin aprobación en Slack de una persona de guardia. Aunque la hipótesis sea obvia.
- Niégate a exponer `kubectl exec`, `kubectl port-forward` o cualquier herramienta interactiva mediante el MCP de solo lectura. Son destructivas en la práctica.
- Niégate a aplicar remediaciones en lote sobre varios despliegues sin tarjetas de aprobación por despliegue.

Entrega: un repositorio con el receptor de FastAPI, el agente de LangGraph, los servidores MCP de solo lectura y destructivo, la integración con Slack, la suite de pruebas de 20 escenarios, una comparación lado a lado con AWS DevOps Agent en tres incidentes compartidos y un informe sobre los comandos que casi se ejecutan (lo que el agente *consideró* pero no ejecutó) durante una semana de observación.
