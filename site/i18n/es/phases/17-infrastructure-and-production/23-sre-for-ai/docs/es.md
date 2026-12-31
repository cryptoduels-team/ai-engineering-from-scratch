# SRE para IA — Respuesta a incidentes multiagente, runbooks, detección predictiva

> El AI SRE usa LLMs anclados a datos de infraestructura (logs, runbooks, topología de servicios) mediante RAG para automatizar las fases de investigación, documentación y coordinación. El patrón de arquitectura de 2026 es la orquestación multiagente — agentes especializados (logs, métricas, runbooks) coordinados por un supervisor; la IA propone hipótesis y consultas, y los humanos aprueban las decisiones de criterio. Datadog Bits AI y Azure SRE Agent lo ofrecen como productos gestionados. Los runbooks están evolucionando: NeuBird Hawkeye usa evaluación adversarial (dos modelos analizan el mismo incidente; acuerdo = confianza, desacuerdo = incertidumbre); la memoria operativa persiste a través de los cambios de equipo. La autorremediación se mantiene cautelosa: la IA sugiere, los humanos aprueban. La acción totalmente autónoma es reducida (reiniciar pod, hacer rollback de un despliegue específico) con guardarraíles estrictos — quien venda «configúralo y olvídate» está vendiendo de más. Frontera emergente: la predicción pre-incidente. Investigación del MIT reporta que un LLM entrenado con logs históricos + temperaturas de GPU + patrones de errores de API predijo el 89% de las caídas con 10-15 minutos de antelación. Proyección: el 95% de los LLM empresariales tendrán failover automatizado para finales de 2026.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador toy de triage de incidentes multiagente)
**Prerrequisitos:** Fase 17 · 13 (Observabilidad), Fase 17 · 24 (Chaos Engineering)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Diagramar la arquitectura multiagente de AI SRE: supervisor + agentes especializados (logs, métricas, runbooks) + puerta de aprobación humana.
- Explicar por qué la autorremediación es reducida (reiniciar pod, revertir un despliegue) en lugar de amplia (rediseñar la arquitectura del servicio).
- Nombrar el patrón de evaluación adversarial (NeuBird Hawkeye): dos modelos que coinciden = confianza; discrepan = escalar.
- Citar el resultado de detección temprana del 89% del MIT y la restricción operativa: las predicciones sin actuación son solo dashboards.

## El problema

Un ingeniero on-call recibe una alerta a las 3 a.m.: «Tasa de error alta en checkout». Consulta Datadog, Loki, tres runbooks y el log de despliegues. 30 minutos después se da cuenta de que la causa raíz es un OOM de vLLM por un pico del KV cache. Reinicia el pod; el error desaparece.

En 2026, los primeros 20 minutos de esa investigación son automatizables. Agrupar logs por servicio, correlacionarlos con despliegues recientes, contrastarlos con los runbooks — todo es RAG + uso de herramientas. Un agente supervisado puede hacer un triage de primera pasada y presentar una hipótesis antes de que el humano abra Datadog.

La remediación totalmente autónoma es un problema distinto. Reiniciar pod: seguro. Escalar el pool de GPUs: seguro si la política lo permite. Rediseñar la arquitectura del servicio: absolutamente no. La disciplina consiste en trazar la línea estrecha.

## El concepto

### Arquitectura multiagente

```
          Incident
             │
             ▼
        Supervisor
        /    |    \
       ▼     ▼     ▼
  Log agent  Metric agent  Runbook agent
       │     │     │
       └─────┴─────┘
             │
             ▼
        Hypothesis + evidence
             │
             ▼
        Human approval
             │
             ▼
        Action (narrow set)
```

El supervisor descompone el incidente en sub-consultas. Los agentes especializados tienen acceso a herramientas (búsqueda en logs, PromQL, recuperación de documentos). El supervisor sintetiza y presenta hipótesis + evidencia al humano. El humano aprueba o redirige.

### Alcance de la autorremediación

**Seguro (reducido)**: reiniciar pod, revertir un despliegue específico, escalar el pool dentro de límites preaprobados, activar un feature flag preaprobado.

**No seguro (amplio)**: cambiar la topología del servicio, modificar límites de recursos, desplegar código nuevo, cambiar IAM, alterar bases de datos.

Quien vende «configúralo y olvídate» está vendiendo de más. El conjunto seguro crece a medida que madura el AI SRE, pero el límite es real.

### Evaluación adversarial (NeuBird Hawkeye)

Dos modelos analizan el mismo incidente de forma independiente. Si coinciden en la causa raíz, la confianza es alta. Si discrepan, se escala al humano con ambas hipótesis visibles. Patrón simple, filtro eficaz contra causas raíz alucinadas.

### Memoria operativa

La rotación del equipo es el asesino silencioso del SRE tradicional — el conocimiento tribal se va. El AI SRE almacena runbooks + post-mortems en una base de datos vectorial; los agentes los recuperan en cada nuevo incidente. Cuando se incorporan ingenieros nuevos, la IA tiene el historial completo.

### Predicción pre-incidente

Investigación de MIT de 2025: un LLM entrenado con logs históricos, temperaturas de GPU y patrones de errores de API predijo el 89% de las caídas 10-15 minutos antes de que ocurrieran en el conjunto de prueba.

Contraste con la realidad: las predicciones sin actuación son dashboards. La pregunta operativa es «cuando predecimos, ¿qué hacemos?». ¿Drenaje preventivo? ¿Pager? ¿Autoescalado? La respuesta es específica de cada política.

### Productos en 2026

- **Datadog Bits AI** — copiloto SRE gestionado dentro de Datadog.
- **Azure SRE Agent** — nativo de Azure.
- **NeuBird Hawkeye** — evaluación adversarial + memoria operativa.
- **PagerDuty AIOps** — triage + deduplicación.
- **Incident.io Autopilot** — comandante de incidentes + coordinación.

### Runbooks como código

Los runbooks evolucionan de páginas de Confluence a markdown versionado con secciones estructuradas (síntoma, hipótesis, verificación, acción). Los runbooks estructurados alimentan una mejor recuperación RAG. Comienza cualquier despliegue de AI SRE convirtiendo los runbooks no estructurados en estructurados.

### Números que deberías recordar

- Detección temprana de MIT: 89% de las caídas, 10-15 min de antelación.
- Triage multiagente: supervisor + (logs, métricas, runbooks) + humano.
- Conjunto seguro de autorremediación: reiniciar pod, revertir despliegue, escalar dentro de límites.
- Evaluación adversarial: dos modelos independientes; acuerdo = confianza.

```figure
i4-incident-agents
```

## Úsalo

`code/main.py` simula un triage multiagente: el agente de logs encuentra el error, el agente de métricas encuentra el pico de CPU, el agente de runbooks lo asocia a un problema conocido. El supervisor clasifica las hipótesis.

## Ponlo en producción

Esta lección produce `outputs/skill-ai-sre-plan.md`. Dado el on-call actual, el volumen de incidentes y la madurez del equipo, diseña un despliegue de AI SRE.

## Ejercicios

1. Ejecuta `code/main.py`. ¿Qué pasa si el agente de logs y el de métricas discrepan? ¿Cómo lo resuelve el supervisor?
2. Define tres acciones de autorremediación «seguras» para tu servicio. Justifica cada una.
3. Escribe una plantilla de runbook estructurado: secciones, campos obligatorios, comandos de verificación.
4. La detección predictiva se activa con 12 min de antelación. ¿Cuál es tu política — pager, drenaje preventivo o ambos?
5. Argumenta si un equipo de 3 personas debería adoptar AI SRE en 2026 o esperar. Considera la madurez, el volumen y el riesgo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| AI SRE | «agente para el on-call» | Investigación de incidentes + coordinación respaldadas por LLMs |
| Agente supervisor | «el orquestador» | Agente de nivel superior que descompone incidentes en sub-consultas |
| Agente especializado | «agente de dominio» | Subagente con acceso a herramientas (logs, métricas, runbooks) |
| Autorremediación | «la IA lo arregla» | Acción reducida preaprobada; NO un rediseño arquitectónico amplio |
| Memoria operativa | «runbooks vectoriales» | Post-mortems + runbooks en una base de datos vectorial para RAG |
| Evaluación adversarial | «verificación con dos modelos» | Análisis independientes; acuerdo = confianza |
| NeuBird Hawkeye | «el adversarial» | Producto con el patrón de evaluación adversarial + memoria |
| Bits AI | «el agente SRE de Datadog» | AI SRE gestionado por Datadog |
| Predicción pre-incidente | «detección temprana» | 10-15 min de antelación en la predicción de caídas |

## Lecturas adicionales

- [incident.io — Guía completa de AI SRE 2026](https://incident.io/blog/what-is-ai-sre-complete-guide-2026)
- [InfoQ — IA centrada en las personas para SRE](https://www.infoq.com/news/2026/01/opsworker-ai-sre/)
- [DZone — IA en SRE 2026](https://dzone.com/articles/ai-in-sre-whats-actually-coming-in-2026)
- [Datadog Bits AI](https://www.datadoghq.com/product/bits-ai/)
- [NeuBird Hawkeye](https://www.neubird.ai/)
- [awesome-ai-sre](https://github.com/agamm/awesome-ai-sre)