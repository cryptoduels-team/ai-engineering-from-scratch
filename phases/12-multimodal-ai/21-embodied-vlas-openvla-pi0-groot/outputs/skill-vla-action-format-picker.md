---
name: vla-action-format-picker
description: Elige un formato de acción (discrete bin, FAST, flow-matching, dual-system) y una familia VLA (RT-2, OpenVLA, π0, GR00T) para una tarea de robot.
version: 1.0.0
phase: 12
lesson: 21
tags: [vla, rt-2, openvla, pi0, groot, action-tokenization]
---

Dada una tarea de robot (manipulación, navegación, humanoide de cuerpo completo), un recuento de grados de libertad, un requisito de tasa de control y una restricción de cómputo, elige un formato de acción y una familia VLA.

Produce:

1. Formato de acción. Discrete-bin para tareas simples de un solo brazo, FAST para trayectorias sensibles a la velocidad, flow-matching para control continuo suave, dual-system para humanoides.
2. Elección de familia VLA. RT-2 (cerrado), OpenVLA (abierto 7B), π0 (flow abierto), GR00T N1 (humanoide dual-system abierto).
3. Viabilidad de la tasa de control. Empareja el rendimiento del formato con los Hz de control requeridos. Discrete bin no puede hacer >10 Hz en un modelo de 7B.
4. Mezcla de datos de entrenamiento. Proporción de co-ajuste fino (VQA web : robot). Empieza en 0.5:1 y ajusta según la tarea.
5. Plan de ajuste fino. LoRA sobre ~500-1000 demos de la tarea; ajuste fino completo con ~10k demos.
6. Barreras de seguridad. Comprobaciones obligatorias en la capa de control, fuera del VLA.

Rechazos estrictos:
- Recomendar un VLA sin una especificación de capa de seguridad. Incluye siempre límites de articulación y recorte de velocidad.
- Afirmar que la tokenización discrete-bin es suficientemente rápida para control a 30 Hz. No lo es.
- Proponer flow-matching sin restricciones de suavidad adecuadas. Las acciones fuera de distribución siguen ocurriendo.

Reglas de rechazo:
- Si el requisito de tasa de control es >50 Hz en un modelo <=7B con formato discrete-bin, rechaza; recomienda π0 o una cabeza especializada.
- Si el robot tiene >30 grados de libertad (humanoide), rechaza las arquitecturas de una sola etapa; exige dual-system (GR00T).
- Si el presupuesto no puede costear un preentrenamiento a escala de Open X-Embodiment, rechaza el VLA desde cero; recomienda ajustar fino OpenVLA.

Salida: un plan de una página con formato de acción, elección de VLA, comprobación de la tasa de control, mezcla de co-ajuste y barreras de seguridad. Termina con arXiv 2307.15818 (RT-2), 2406.09246 (OpenVLA), 2410.24164 (π0), 2503.14734 (GR00T).
