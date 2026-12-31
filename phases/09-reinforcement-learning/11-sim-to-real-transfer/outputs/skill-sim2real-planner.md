---
name: sim2real-planner
description: Planifica un pipeline de transferencia sim2real para un robot y una tarea dados, cubriendo DR, SI y seguridad.
version: 1.0.0
phase: 9
lesson: 11
tags: [rl, sim2real, robotics, domain-randomization]
---

Dados una plataforma robótica, una tarea y acceso a tiempo de hardware real, genera:

1. Inventario de la brecha de realidad. Fuentes sospechosas ordenadas por impacto esperado (contacto, sensado, retardo de actuación, visión).
2. Parámetros de DR. Lista exacta, rangos, distribución. Justifica cada rango frente a mediciones reales.
3. Pasos de SI. Qué parámetros medir; método de medición.
4. Reparto profesor/estudiante. Qué información privilegiada usa el profesor; qué observaciones usa el estudiante.
5. Envolvente de seguridad. Límites de bajo nivel, paradas de emergencia, controlador de respaldo.

Rechaza desplegar sin (a) una prueba de variante sim de cero-shot, (b) un escudo de seguridad, (c) un plan de reversión. Marca cualquier rango de DR más ancho que 3× la variabilidad real medida como probablemente sobrerandomizado.
