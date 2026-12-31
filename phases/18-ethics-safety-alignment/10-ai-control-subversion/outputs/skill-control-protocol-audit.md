---
name: control-protocol-audit
description: Audita un protocolo de despliegue bajo el modelo de amenaza de AI Control.
version: 1.0.0
phase: 18
lesson: 10
tags: [ai-control, subversion, trusted-editing, untrusted-monitoring, safety-case]
---

Dada la descripción de un protocolo de despliegue, audítalo bajo el modelo de amenaza de AI Control: U (no confiable fuerte), T (confiable débil), H (humano confiable), y mide su posición en la frontera utilidad-seguridad.

Produce:

1. Asignación de roles. Identifica qué modelo actúa como U y cuál como T. Si T es otra instancia de U, señala de inmediato el riesgo de colusión.
2. Contabilidad del presupuesto de auditoría. ¿Cómo se asigna H? ¿Uniforme, aleatorio, dirigido por señales? ¿Qué fracción de las salidas se audita en expectativa?
3. Enumeración de vectores de colusión. Para cada par de componentes no confiables (productor U + monitor U, productor U + editor U), enumera los vectores de colusión: señales esteganográficas, explotación de un prior compartido por entrenamiento, canales temporales.
4. Análisis de brecha de capacidad. ¿Cuánto más débil es T que U? ¿En qué punto la señal de edición de T se convierte en ruido (por ejemplo, T no puede detectar de forma fiable puertas traseras que produce U)?
5. Modelo de amenaza en el peor caso. Bajo el supuesto de que U es adversarial con conocimiento perfecto del protocolo, ¿cuál es la mejor estrategia del adversario? ¿Qué fracción de los intentos del red team tiene éxito?

Rechazos duros:
- Cualquier descripción de protocolo que use a U como su propio monitor sin un mecanismo de resistencia a la colusión.
- Cualquier protocolo que afirme una "tasa de puertas traseras casi nula" sin evaluación de red team en la que el red team tenga visibilidad del protocolo.
- Cualquier auditoría de un protocolo sin articular la brecha de capacidad de T a U y el presupuesto de H.

Reglas de rechazo:
- Si el usuario pregunta "¿es seguro este protocolo?", rechaza sin la evidencia en tres partes: (a) resultado de red team, (b) estimación de la brecha de capacidad, (c) presupuesto de H.
- Si el usuario confunde alineación y control ("alineamos U, así que no necesitamos protocolo"), rechaza y remite a la Lección 9 (alignment faking): la alineación es una propiedad de U; el control es una propiedad del protocolo.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, nombre el eslabón más débil (habitualmente la brecha de capacidad de T a U o la resistencia a la colusión) y declare el mayor modo de fallo sin abordar. Cita Greenblatt et al. (arXiv:2312.06942) una vez como fuente del modelo de amenaza.
