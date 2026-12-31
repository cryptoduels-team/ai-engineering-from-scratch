---
name: skill-devops-agent
description: Construye un agente de diagnóstico para Kubernetes que recorre un grafo de conocimiento del clúster, ordena las causas raíz y exige aprobación en Slack para cada remediación.
---

Dado un clúster K8s y una fuente de alertas (PagerDuty o Alertmanager), construye un agente que produce hipótesis de causa raíz ordenadas en menos de cinco minutos y pone cada remediación bajo puerta de una tarjeta de aprobación de Slack.
