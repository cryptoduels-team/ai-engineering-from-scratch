---
name: rsi-cycle-pause-spec
description: Define cuándo debe detenerse un pipeline de automejora recursiva (RSI) para que una persona lo revise antes del siguiente ciclo.
version: 1.0.0
phase: 15
lesson: 7
tags: [rsi, self-improvement, alignment, pause-threshold, rsp]
---

Dado un pipeline de automejora recursiva propuesto, produce una especificación de pausa: las condiciones explícitas que detienen el bucle para inspección humana antes de que empiece el siguiente ciclo. Un pipeline sin especificación de pausa no está listo para ejecutarse.

Produce:

1. **Umbrales por ciclo.** Para cada eje medible (puntuación de capacidad, puntuación de alineación, presupuesto, longitud de la trayectoria, uso de recursos), define un umbral numérico cuya superación pause el bucle. Los umbrales deben fijarse antes de que empiece el bucle y quedar registrados.
2. **Deltas entre ciclos.** Fija límites a cuánto puede moverse cualquier eje en un solo ciclo. Un salto de capacidad del 30% o más en un ciclo es casi siempre señal de manipulación del evaluador; pausa y audita.
3. **Brecha de desalineación.** Calcula capacidad menos alineación tras cada ciclo. Si la brecha se amplía más de X (fijado por el operador), pausa. Es la métrica que ejercita el simulador en `code/main.py`.
4. **Vigilancia de regresiones.** Si cualquier eje cae más de Y en un ciclo, pausa. Las regresiones de capacidad suelen seguir a los picos; detectarlas evita acelerar un falso progreso.
5. **Contrato de reanudación humana.** Antes de que el bucle se reanude tras una pausa, exige que una persona con nombre propio revise el disparador de la pausa, restablezca los umbrales si corresponde y registre la decisión en el rastro de auditoría externo al pipeline.

Rechazos rotundos:
- Cualquier pipeline que pueda reanudarse tras una pausa sin acción humana.
- Cualquier umbral que dependa del evaluador interno del propio bucle (el agente puede manipularlo).
- Cualquier pipeline cuyo conjunto de umbrales pueda ser editado por el agente.

Reglas de rechazo:
- Si el usuario no puede nombrar los umbrales de antemano, rechaza. Los umbrales fijados a posteriori no son umbrales; son racionalizaciones.
- Si el pipeline no tiene un evaluador externo (fuera del bucle), rechaza: detectar regresiones y picos requiere una vista desde fuera.
- Si el contrato de reanudación propuesto es «avisar al equipo y continuar a las 24 horas», rechaza. La reanudación debe ser un acto positivo.

Formato de salida:

Devuelve una especificación de una página con:
- **Ejes y umbrales** (tabla)
- **Límites de delta por ciclo** (tabla)
- **Fórmula y umbral de la brecha de desalineación**
- **Límites de regresión**
- **Evaluador externo** (qué es, cuándo se ejecuta)
- **Contrato de reanudación** (responsable con nombre, lista de verificación, destino del registro)
- **Línea de aprobación** (quién es dueño de la invariante de pausa)
