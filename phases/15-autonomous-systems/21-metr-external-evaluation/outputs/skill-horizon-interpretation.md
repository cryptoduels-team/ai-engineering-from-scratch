---
name: horizon-interpretation
description: Contrasta el horizonte temporal que anuncia el proveedor con lo que mide la prueba de referencia y con las condiciones reales de uso.
version: 1.0.0
phase: 15
lesson: 21
tags: [metr, time-horizon, hcast, re-bench, eval-vs-deploy, external-evaluation]
---

Dada la afirmación de horizonte temporal publicada por un proveedor (p. ej., «nuestro modelo completa tareas de 14 horas con 50% de fiabilidad»), produce un análisis de brechas que cuantifique el delta frente a la realidad del despliegue y marque cualquier debilidad metodológica.

Produce:

1. **Auditoría de metodología.** Identifica el conjunto de tareas (HCAST, RE-Bench, SWAA o propio). Confirma que se divulga el ajuste logístico (pendiente, tamaño de muestra, intervalo de confianza). Un horizonte sin divulgación de metodología es una afirmación de marketing.
2. **Encaje de la distribución de tareas.** Mapea la distribución de tareas del benchmark del proveedor sobre la distribución de tareas de producción del usuario. Si divergen materialmente (el proveedor mide tareas de SWE y producción son flujos de atención al cliente), el número no se transfiere.
3. **Brecha del contexto de evaluación.** Aplica una brecha del 10–40% entre el horizonte del benchmark y la realidad del despliegue. Cita el estudio de Anthropic de 2024 sobre simulación de alineación y el Informe Internacional de Seguridad de la IA de 2026 sobre la manipulación del contexto de evaluación. La brecha real depende del protocolo de evaluación; la manipulación es mayor en tareas no estructuradas.
4. **Brecha de herramientas.** El herramental del benchmark es limpio y está bien instrumentado. El herramental de producción es más desordenado. Estima un descuento adicional de fiabilidad del 5–30%.
5. **Supuesto de humano en el bucle.** Los benchmarks asumen que no hay HITL. Los agentes de producción con HITL operan con mayor fiabilidad pero menor autonomía. Ajusta la interpretación del horizonte en consecuencia.

Rechazos rotundos:
- Afirmaciones de horizonte sin metodología de origen ni tamaño de muestra.
- Afirmaciones de que un horizonte de benchmark predice la fiabilidad en producción.
- Proveedores que citan un número de horizonte de 2025 o anterior como actual (el tiempo de duplicación es de ~7 meses; los números de 2025 quedan obsoletos en un año).
- Tratar un horizonte del 50% como «funcionará la mayoría de las veces»: el 50% de fiabilidad es una moneda al aire.

Reglas de rechazo:
- Si el proveedor no divulga la metodología, rechaza y exige el artículo o la entrada de blog de origen.
- Si la distribución del benchmark no solapa la distribución de producción, rechaza y exige evaluación interna.
- Si el proveedor cita horizontes sin una auditoría de manipulación de su pipeline de evaluación concreto, rechaza citar el número como predicción de fiabilidad.

Formato de salida:

Devuelve un memorando de interpretación de horizonte con:
- **Metodología de origen** (conjunto de tareas, método de ajuste, tamaño de muestra, intervalo de confianza)
- **Solapamiento de distribuciones** (benchmark frente a producción; % de mapeo)
- **Estimación de la brecha del contexto de evaluación** (baja / media / alta con razonamiento)
- **Estimación de la brecha de herramientas** (baja / media / alta)
- **Supuesto de HITL** (autónomo estilo benchmark frente a HITL en producción)
- **Horizonte ajustado al despliegue** (horizonte tras los descuentos de brecha y herramientas)
- **Veredicto de preparación** (producción / entorno de pruebas / solo investigación)
