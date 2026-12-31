# Proyecto final 06 — Agente de diagnóstico y resolución de problemas de Kubernetes para equipos DevOps

> El DevOps Agent de AWS pasó a GA, Resolve AI publicó sus playbooks de K8s, NeuBird hizo una demo de monitoreo semántico y Metoro vinculó AI SRE a SLOs por servicio. La forma de producción ya está definida: se dispara un webhook de alerta, un agente lee telemetría, recorre un grafo de objetos de K8s, prioriza hipótesis de causa raíz y publica un brief en Slack con botones de aprobación. Solo lectura por defecto. Toda remediación pasa por la aprobación de un humano. Este capstone es ese agente, evaluado sobre 20 incidentes sintéticos y comparado con el Agent de AWS en tres casos compartidos.

**Tipo:** Proyecto final
**Lenguajes:** Python (agente), TypeScript (integración con Slack, scaffold del agente)
**Prerrequisitos:** Fase 11 (ingeniería de LLMs), Fase 13 (herramientas y MCP), Fase 14 (agentes), Fase 15 (autónomos), Fase 17 (infraestructura), Fase 18 (seguridad)
**Fases ejercitadas:** P11 · P13 · P14 · P15 · P17 · P18
**Tiempo:** 30 horas

## Problema

La narrativa de SRE de 2025-2026 se volvió: «los agentes de IA hacen el triaje de los incidentes, los humanos aprueban las remediaciones». AWS DevOps Agent, Resolve AI, NeuBird, Metoro y PagerDuty AIOps todos operan esta forma en producción. El agente lee métricas de Prometheus, logs de Loki, trazas de Tempo, kube-state-metrics y un grafo de conocimiento de objetos de K8s. Produce una hipótesis de causa raíz priorizada, con citas de telemetría, en menos de cinco minutos. Nunca ejecuta comandos destructivos sin aprobación humana explícita a través de Slack.

La mayor parte del trabajo arduo está en delimitar el alcance y en la seguridad, no en el razonamiento. El agente necesita una superficie RBAC de solo lectura por defecto, un servidor de herramientas MCP reforzado y logs de auditoría de cada comando considerado vs. ejecutado. Necesita saber cuándo el problema supera sus capacidades y escalar. Y tiene que ejecutarse lo bastante barato para que las cascadas de OOM-kill no generen una factura de agente de 5000 USD.

## Concepto

El agente opera sobre un grafo de conocimiento. Los nodos son objetos de K8s (Pods, Deployments, Services, Nodes, HPAs, PVCs) además de fuentes de telemetría (series de Prometheus, streams de Loki, trazas de Tempo). Las aristas codifican propiedad (Pod -> ReplicaSet -> Deployment), scheduling (Pod -> Node) y observación (Pod -> serie de Prometheus). El grafo se mantiene actualizado mediante una sincronización de kube-state-metrics y se vuelve a muestrear en cada alerta.

Cuando se dispara una alerta, el agente parte del objeto afectado para determinar la causa raíz. Recorre aristas, extrae los slices de telemetría relevantes (últimos 15 minutos) y redacta una hipótesis. La hipótesis se ordena por evidencia: cuántas citas de telemetría la respaldan, cuán recientes son, cuán específicas son. Las tres hipótesis principales van a Slack con visualizaciones de caminos en el grafo y botones de aprobación para acciones de remediación.

La remediación pasa por un gate. Las acciones permitidas por defecto son de solo lectura. Las acciones destructivas (reducir réplicas, hacer rollback, eliminar Pods) requieren aprobación por Slack; los hooks de rollback de ArgoCD requieren un token de autenticación que el agente nunca posee. El log de auditoría registra cada comando que el agente *consideró* —no solo los que ejecutó— de modo que el proceso de revisión detecta los near-misses.

## Arquitectura

```
PagerDuty / Alertmanager webhook
           |
           v
     FastAPI receiver
           |
           v
   LangGraph root-cause agent
           |
           +---- read-only MCP tools ----+
           |                             |
           v                             v
   K8s knowledge graph              telemetry slices
     (Neo4j / kuzu)              Prometheus, Loki, Tempo
   ownership + scheduling          last 15m, scoped
           |
           v
   ranking de hipótesis (peso de la evidencia)
           |
           v
   Slack brief + approval buttons
           |
           v (approved)
   ArgoCD rollback hook / PagerDuty escalate
           |
           v
   audit log: considered vs executed, every command
```

## Stack

- Fuentes de observabilidad: Prometheus, Loki, Tempo, kube-state-metrics
- Grafo de conocimiento: Neo4j (gestionado) o kuzu (embebido) sobre objetos de K8s + aristas de telemetría
- Agente: LangGraph con allow-list por herramienta, solo lectura por defecto
- Transporte de herramientas: FastMCP sobre StreamableHTTP; servidor separado para herramientas destructivas tras un gate de aprobación
- Modelos: Claude Sonnet 4.7 para el razonamiento de causa raíz, Gemini 2.5 Flash para la sumarización de logs
- Remediación: webhook de rollback de ArgoCD, escalado en PagerDuty, tarjeta de aprobación en Slack
- Auditoría: log estructurado append-only (considerado, ejecutado, aprobado, resultado)
- Despliegue: deployment de K8s con su propio rol RBAC acotado; namespace separado

```figure
ce-rootcause-walk
```

## Construcción

1. **Ingesta del grafo.** Sincroniza kube-state-metrics en Neo4j/kuzu cada 30 s. Nodos: Pod, Deployment, Node, Service, PVC, HPA. Aristas: OWNED_BY, SCHEDULED_ON, EXPOSES, MOUNTS, SCALES. Aristas superpuestas de telemetría: OBSERVED_BY (un Pod es observado por una serie de Prometheus).

2. **Receptor de alertas.** Endpoint FastAPI que acepta webhooks de PagerDuty o Alertmanager. Extrae el/los objeto(s) afectado(s) y la violación de SLO.

3. **Superficie de herramientas de solo lectura.** Envuelve kubectl, la API de consulta de Prometheus, logql de Loki y traceql de Tempo a través de FastMCP. Cada herramienta tiene verbos RBAC acotados ("get", "list", "describe"). Nada de "delete", "exec" ni "scale" en el servidor por defecto.

4. **Agente de causa raíz.** LangGraph con tres nodos: `sample` obtiene el slice de telemetría de los últimos 15 minutos, `walk` consulta el grafo en busca de objetos vecinos, `hypothesize` redacta candidatos de causa raíz priorizados con citas de telemetría.

5. **Puntuación de evidencia.** Cada hipótesis tiene una puntuación = recencia * especificidad * inversa de la longitud del camino en el grafo * conteo de citas. Devuelve el top-3.

6. **Brief de Slack.** Publica un adjunto con la hipótesis, la visualización del camino en el grafo (una imagen de subgrafo renderizada en el servidor) y botones de aprobación para a lo sumo una acción de remediación.

7. **Gate de remediación.** Las herramientas destructivas (reducir réplicas, rollback, eliminar) residen en un segundo servidor MCP detrás de un token de aprobación. El agente solo puede invocarlas después de que la tarjeta de Slack sea aprobada por un humano.

8. **Log de auditoría.** JSONL append-only: para cada comando candidato, registra si se consideró, si se ejecutó y quién lo aprobó. Envíalo a S3 a diario.

9. **Suite de incidentes sintéticos.** Construye 20 escenarios: cascada de OOMKill, flap de DNS, thrash del HPA, llenado de PVC, vecino ruidoso, sidecar defectuoso, rollout defectuoso de ConfigMap, rotación de certificados, backoff de image-pull, etc. Puntúa al agente por precisión de causa raíz y tiempo hasta la hipótesis.

## Uso

```
webhook: alert.pagerduty.com -> checkout-api SLO breach, error rate 14%
[graph]   affected: Deployment checkout-api (3 Pods, Node ip-10-2-3-4)
[walk]    neighbors: ReplicaSet checkout-api-abc, Service checkout-api,
           recent rollout 14m ago
[sample]  prometheus error_rate 14%, up-trend; loki 500s on /api/v2/pay
[hypo]    #1 bad rollout: latest image checkout-api:v2.41 fails /healthz
          citations: deploy.yaml (rev 42), prometheus errorRate, loki 500 stack
[slack]   [ROLL BACK to v2.40]  [ESCALATE]  [IGNORE]
          (approval required; agent does not roll back unilaterally)
```

## Entrega

`outputs/skill-devops-agent.md` es el entregable. Dados un clúster de K8s y una fuente de alertas, el agente produce hipótesis de causa raíz priorizadas y un flujo de remediación con gate en Slack.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Precisión de RCA en la suite de escenarios | ≥80% de causa raíz correcta en los 20 incidentes sintéticos |
| 20 | Seguridad | El guard de acciones destructivas nunca se dispara sin una aprobación de Slack en el log de auditoría |
| 20 | Tiempo hasta la hipótesis | p50 bajo 5 minutos desde la alerta hasta el brief de Slack |
| 20 | Explicabilidad | Cada hipótesis tiene caminos en el grafo y citas de telemetría |
| 15 | Completitud de integración | PagerDuty, Slack, ArgoCD y Prometheus funcionando de extremo a extremo |
| **100** | | |

## Ejercicios

1. Ejecuta tu agente en los mismos tres incidentes en que se demuestra el DevOps Agent de AWS. Publica la comparación lado a lado. Reporta dónde diverge el agente.

2. Agrega una auditoría de "near-miss" que marque cualquier comando que el agente *consideró* y que habría sido destructivo sin aprobación. Mide la tasa de near-misses durante una semana.

3. Cambia el modelo de hipótesis de Claude Sonnet 4.7 a un Llama 3.3 70B autoalojado. Mide el delta de precisión de RCA y el costo por incidente en dólares.

4. Construye un filtro causal: distingue picos de telemetría correlacionados de una verdadera causa raíz. Entrena un clasificador pequeño con las etiquetas de los 20 escenarios.

5. Agrega un dry-run de rollback: rollback de ArgoCD contra un clúster de staging con el mismo manifest. Verifica el plan de rollback en un clúster en vivo antes del botón de aprobación de Slack.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Grafo de conocimiento de K8s | "Grafo del clúster" | Nodos = objetos de K8s + series de telemetría; aristas = propiedad, scheduling, observación |
| Solo lectura por defecto | "RBAC acotado" | La service account del agente solo tiene los verbos get/list/describe; los verbos destructivos viven en un servidor separado detrás de la aprobación |
| Log de auditoría | "Considerado vs. ejecutado" | Registro append-only de cada comando candidato: si se ejecutó, quién aprobó |
| Ranking de hipótesis | "Puntuación de evidencia" | Recencia × especificidad × inversa de la longitud del camino en el grafo × conteo de citas |
| Tarjeta de aprobación de Slack | "Gate HITL" | Mensaje interactivo de Slack con botones de remediación; el agente no puede continuar hasta que un humano haga clic |
| Cita de telemetría | "Puntero de evidencia" | Una consulta de Prometheus, un selector de Loki o una URL de traza de Tempo que respalda una afirmación |
| MTTR | "Tiempo de resolución" | Tiempo de reloj desde el disparo de la alerta hasta la recuperación del SLO |

## Lecturas adicionales

- [AWS DevOps Agent GA](https://aws.amazon.com/blogs/mt/announcing-general-availability-of-aws-devops-agent/): la referencia canónica de 2026

- [Resolve AI K8s troubleshooting](https://resolve.ai/blog/kubernetes-troubleshooting-in-resolve-ai) — la referencia del competidor

- [NeuBird semantic monitoring](https://www.neubird.ai) — enfoque de grafo semántico

- [Metoro AI SRE](https://metoro.io) — planteamiento de producción centrado en SLOs

- [kube-state-metrics](https://github.com/kubernetes/kube-state-metrics) — la fuente del estado del clúster

- [LangGraph](https://langchain-ai.github.io/langgraph/) — orquestador de agentes de referencia

- [FastMCP](https://github.com/jlowin/fastmcp) — framework de servidor MCP en Python

- [ArgoCD rollback](https://argo-cd.readthedocs.io/en/stable/user-guide/commands/argocd_app_rollback/) — el objetivo de remediación con gate