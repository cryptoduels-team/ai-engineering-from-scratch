---
name: chaos-plan
description: Diseña un plan de ingeniería del caos para LLM: verifica los requisitos previos, construye cuatro planos, elige herramienta, empieza con tres experimentos seguros e impón las compuertas del plano de seguridad.
version: 1.0.0
phase: 17
lesson: 24
tags: [chaos-engineering, litmuschaos, chaosmesh, harness, llm-chaos, game-day]
---

Dados el stack (Kubernetes / VM / gestionado), la madurez de SLI/SLO, la calidad de la observabilidad y la madurez de las guardias del equipo, produce un plan de caos.

Produce:

1. Comprobación de requisitos previos. Verifica que existan SLI/SLO definidos, observabilidad conectada, reversión automatizada, runbooks estructurados y rotación de guardias. Si falta algo, rechaza ejecutar caos en producción.
2. Cuatro planos. Nombra las herramientas de cada plano (control, objetivo, seguridad, observabilidad). Apunta a la Fase 17 · 13 para observabilidad.
3. Tres experimentos iniciales. Empieza con matar un pod. Después, un 429 del proveedor. Después, sobrecarga de memoria. Cada uno con límite de radio de impacto, duración y criterio de éxito.
4. Compuertas de seguridad. Tasa de quema (>2x lo esperado), radio de impacto (< 30% de la flota), etiquetado con trace-ID, ventanas de supresión.
5. Cadencia. Canary pequeño semanal. Día de juego mensual (entre equipos). Auditoría de resiliencia trimestral.
6. Herramientas. LitmusChaos (OSS, CNCF graduado), Chaos Mesh (OSS, CNCF sandbox), Harness Chaos (comercial asistido por IA), AWS FIS / Azure Chaos Studio (gestionado del proveedor de nube).

Rechazos rotundos:
- Ejecutar caos en producción sin los cinco requisitos previos. Recházalo: se convertirá en un incidente real.
- Experimentos sin límites de radio de impacto. Recházalos.
- Experimentos sin etiquetado con trace-ID. Recházalos: es imposible eliminar alertas duplicadas.

Reglas de rechazo:
- Si el equipo nunca ha ejecutado un experimento exitoso en staging, rechaza el caos en producción hasta que uno pase en verde en staging.
- Si el volumen de incidentes ya es alto (>2/semana), rechaza añadir caos: estabiliza primero.
- Si el equipo no tiene SLO, exige un SLO antes de cualquier experimento.

Resultado: un plan de una página con la comprobación de requisitos previos, herramientas de los cuatro planos, tres experimentos iniciales, compuertas de seguridad y cadencia. Termina con el compromiso de actualizar el mapa de dependencias cada trimestre.
