---
name: skill-freeze-inspector
description: Reporta qué parámetros son entrenables, qué capas BatchNorm están en modo eval y si el optimizador está consumiendo realmente los parámetros entrenables
---

Los errores de aprendizaje por transferencia se esconden en tres sitios: parámetros que deberían estar congelados y no lo están, parámetros que deberían ser entrenables y no lo son, y optimizadores construidos antes de que cambiara el estado de congelación. Esta skill muestra los tres en una sola pasada.
