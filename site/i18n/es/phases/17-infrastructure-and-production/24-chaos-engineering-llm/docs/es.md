# Ingeniería del caos para LLMs en producción

> La ingeniería del caos para LLMs es en 2026 una disciplina propia. Requisitos previos antes de ejecutar experimentos en producción: SLI/SLO definidos, observabilidad de trazas+métricas+logs, rollback automatizado, runbooks, on-call. La arquitectura tiene cuatro planos: control (planificador de experimentos), objetivo (servicios, infraestructura, almacenes de datos), seguridad (salvaguardas + aborto + filtros de tráfico), observabilidad (métricas + trazas + logs), retroalimentación (hacia ajustes de SLO). Las salvaguardas son obligatorias: las alertas de burn rate pausan los experimentos si el consumo diario del presupuesto de errores es > 2x lo esperado; las ventanas de supresión + la correlación por trace-ID deduplican el ruido de alertas. Cadencia: canary pequeño semanal + revisión de SLO; game day mensual + postmortem; auditoría de resiliencia entre equipos + mapeo de dependencias trimestral. Experimentos específicos de LLMs: sobrecarga de memoria, fallos de red, caídas de proveedores, prompts malformados, tormentas de desalojo de la caché KV. Herramientas: Harness Chaos Engineering (recomendaciones derivadas por LLM, reducción del blast radius, integración de herramientas MCP); LitmusChaos (CNCF); Chaos Mesh (CNCF, nativo de Kubernetes).

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, runner de experimentos de caos de juguete)
**Prerrequisitos:** Fase 17 · 23 (SRE para IA), Fase 17 · 13 (Observabilidad)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enunciar los cinco requisitos previos de la ingeniería del caos (SLI/SLO, observabilidad, rollback, runbooks, on-call) y explicar por qué omitir cualquiera rompe la práctica.
- Diagramar los cuatro planos (control, objetivo, seguridad, observabilidad) y el bucle de retroalimentación hacia los SLO.
- Enumerar cinco experimentos específicos de LLMs (sobrecarga de memoria, fallo de red, caída de proveedor, prompt malformado, tormenta de desalojo KV).
- Elegir una herramienta — Harness, LitmusChaos, Chaos Mesh — según el stack.

## El problema

Las pruebas de caos son habituales en los sistemas tradicionales. Los sistemas con LLM presentan nuevos modos de fallo. Un prompt de 4K tokens con un carácter problemático bloquea el tokenizador durante 12 segundos. Un proveedor devuelve el código 429. La pasarela reintenta las solicitudes. El aumento de solicitudes simultáneas agota la memoria del servicio. Una tormenta de desalojo de la caché KV bajo carga de ráfaga provoca cascadas de re-prefill que saturan el cómputo.

Ninguno de estos aparece en las pruebas unitarias. La ingeniería del caos es la forma de descubrirlos antes que los usuarios.

## El concepto

### Requisitos previos

No ejecutes caos en producción sin:

1. **SLI/SLO** — indicadores y objetivos de nivel de servicio definidos.
2. **Observabilidad** — trazas, métricas, logs, conectados a dashboards.
3. **Rollback automatizado** — rollback de policy flags, Fase 17 · 20.
4. **Runbooks** — estructurados, Fase 17 · 23.
5. **On-call** — alguien que responda.

Si falta alguno, el caos se convierte en un incidente real.

### Cuatro planos + retroalimentación

**Plano de control** — planificador de experimentos (workflow de Litmus, schedule de Chaos Mesh, UI de Harness).

**Plano objetivo** — servicios, pods, nodos, balanceadores de carga, almacenes de datos.

**Plano de seguridad** — kill switch, ventanas de supresión, límites de blast radius, gates de presupuesto de errores.

**Plano de observabilidad** — métricas normales + correlación por trace-ID para distinguir fallos inducidos por el caos de fallos naturales.

**Bucle de retroalimentación** — los hallazgos retroalimentan los ajustes de SLO, las actualizaciones de runbooks y las correcciones de código.

### Las salvaguardas son obligatorias

- **Alerta de burn rate**: pausar el experimento si el consumo diario del presupuesto de errores supera 2x lo esperado.
- **Ventanas de supresión**: silenciar las alertas ajenas al experimento dentro del blast radius mientras dura el experimento.
- **Correlación por trace-ID**: todos los errores inducidos por el experimento llevan una etiqueta para que on-call pueda deduplicar.

### Cinco experimentos específicos de LLMs

1. **Sobrecarga de memoria** — forzar una tormenta de preemption de la caché KV enviando solicitudes de contexto largo con alta concurrencia. Observar: ¿el servicio descarga carga de forma elegante o se cae?

2. **Fallo de red** — cortar la conectividad entre el gateway de inferencia y el proveedor. Observar: ¿el fallback entra en acción dentro del SLA? (Fase 17 · 19)

3. **Simulación de caída de proveedor** — 100% de 429 desde OpenAI. Observar: ¿el routing hace failover a Anthropic? (Fase 17 · 16, 19)

4. **Prompt malformado** — usar una entrada de prueba que bloquee el tokenizador (p. ej., unicode profundamente anidado, un codepoint UTF-8 enorme). Comprueba si una sola solicitud bloquea un proceso de trabajo.

5. **Tormenta de desalojo KV** — forzar el desalojo saturando el block budget de vLLM. Observar: ¿LMCache se recupera o el servicio se degrada?

### Cadencia

- **Semanal** — experimentos canary pequeños en staging, quizá 5% en producción.
- **Mensual** — game day programado sobre un escenario específico; asistencia entre equipos; postmortem.
- **Trimestral** — auditoría de resiliencia entre equipos; actualización del mapa de dependencias.

### Herramientas

- **Harness Chaos Engineering** — comercial; recomendaciones de experimentos derivadas por IA; reducción del blast radius; integración de herramientas MCP.
- **LitmusChaos** — graduado en CNCF; basado en workflows de Kubernetes.
- **Chaos Mesh** — sandbox de CNCF; estilo CRD nativo de Kubernetes.
- **Gremlin** — comercial; soporte amplio.
- **AWS FIS** / **Azure Chaos Studio** — ofertas gestionadas en la nube.

### Empezar pequeño

Primer experimento: hacer pod-kill de una réplica de decode bajo tráfico estable. Observa el rerouting y la recuperación. Si esto funciona y parece seguro, pasa al caos de red.

Primer experimento específico de LLMs: inyectar un 429 de proveedor durante 5 minutos. Observa el fallback. La mayoría de los equipos descubre que su fallback no estaba completamente probado.

### Números que deberías recordar

- Cuatro planos: control, objetivo, seguridad, observabilidad.
- Pausa por burn rate: 2x el consumo diario de presupuesto esperado.
- Cadencia: canary semanal, game day mensual, auditoría trimestral.
- Cinco experimentos de LLMs: memoria, red, proveedor, prompt malformado, tormenta KV.

```figure
i4-chaos-guard
```

## Úsalo

`code/main.py` simula tres experimentos de caos con gates del plano de seguridad. Reporta qué experimentos dispararían el aborto por burn rate.

## Entrégalo

Esta lección produce `outputs/skill-chaos-plan.md`. Dado el stack y la madurez, elige los tres primeros experimentos y las herramientas.

## Ejercicios

1. Ejecuta `code/main.py`. ¿Qué experimento dispara el gate de burn rate y por qué?
2. Diseña los primeros cinco experimentos de caos para un servicio RAG basado en vLLM. Incluye criterios de éxito.
3. Tu alerta de burn rate pausó un experimento. ¿Cómo determinas la causa raíz — caos o natural?
4. Argumenta si el caos debe ejecutarse en producción o solo en staging. ¿Cuándo es producción la respuesta correcta?
5. Nombra tres modos de fallo específicos de LLMs que el caos de red genérico no puede reproducir.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| SLI / SLO | "objetivos de servicio" | Indicador + objetivo; requisito previo obligatorio |
| Blast radius | "alcance" | Conjunto de servicios / usuarios afectados por el experimento |
| Burn-rate alert | "gate de presupuesto" | Se dispara cuando la tasa de consumo del presupuesto de errores es > 2x lo esperado |
| Game day | "simulacro mensual" | Ejercicio de caos programado entre equipos |
| LitmusChaos | "workflow de CNCF" | Herramienta de caos para Kubernetes graduada en CNCF |
| Chaos Mesh | "CRD de CNCF" | Caos nativo de Kubernetes, en sandbox de CNCF |
| Harness CE | "comercial, asistido por IA" | Caos de Harness con recomendaciones de IA |
| Prompt malformado | «Bomba de tokenización» | Entrada que bloquea la tokenización |
| KV eviction storm | "cascada de preemption" | Desalojo masivo que desencadena re-prefills |

## Lecturas adicionales

- [DevSecOps School — Guía de ingeniería del caos 2026](https://devsecopsschool.com/blog/chaos-engineering/)
- [Ankush Sharma — Observability for Large Language Models (Apress, 2026)](https://link.springer.com/book/10.1007/979-8-8688-2827-0)
- [LitmusChaos (CNCF)](https://litmuschaos.io/)
- [Chaos Mesh (CNCF)](https://chaos-mesh.org/)
- [Harness Chaos Engineering](https://www.harness.io/products/chaos-engineering)
- [AWS FIS](https://aws.amazon.com/fis/)