---
name: router-plan
description: Diseña un plan de enrutamiento de modelos LLM: elige patrón (pre-route, cascade, ensemble), señales (tarea, longitud, embedding, confianza) y puertas de calidad en línea.
version: 1.0.0
phase: 17
lesson: 16
tags: [routing, cascade, model-cascade, routellm, notdiamond, cost-reduction]
---

Dadas la mezcla de cargas (muestra de clasificación de tareas), el piso de calidad, la tolerancia de latencia y el gasto mensual actual, produce un plan de enrutamiento.

Produce:

1. Patrón. Pre-route (el más rápido, depende del clasificador), cascade (mejor piso de calidad) o ensemble (solo muestreo A/B). Justifícalo con la tolerancia de calidad + el presupuesto de latencia.
2. Señales. Elige entre: clasificación de tareas, longitud del prompt, similitud de embedding con casos conocidos como difíciles y confianza propia. Indica cuáles se combinan (normalmente 2-3) y la regla de composición.
3. Par económico/frontera. Nombra los modelos concretos. Ejemplo: Claude Haiku 3.5 + GPT-5. Justifícalo con la curva de costo + la capacidad.
4. Ahorro esperado. Calcula el costo combinado con la división recomendada; indica el gasto mensual esperado en $ frente al actual.
5. Puertas de calidad en línea. Especifica el juez de tráfico en vivo: 5% muestreado por ruta, evaluado por un juez de frontera; alerta si Δ calidad > 2%. Rastrea la tasa de escalado; alerta si sube más de 10 puntos en 1 mes.
6. Despliegue. Shadow (enruta pero ignora; compara en diferido), canary al 10% por cohorte de usuarios, amplía cuando se pase la puerta.

Rechazos rotundos:
- Enrutar sin puertas de calidad en línea. Recházalo: la deriva es el fallo número uno.
- Usar solo la clasificación de tareas como señal. Recházalo: pierde la dificultad dentro de cada tarea.
- Enviar tareas aptas para frontera (código, matemáticas, varios pasos) a un modelo económico sin respaldo de cascade. Recházalo: se violará el piso de calidad.

Reglas de rechazo:
- Si la tolerancia de calidad se expresa como «cero regresión», rechaza pre-route y propón cascade con una tasa de escalado alta.
- Si el modelo económico no pertenece a Anthropic/OpenAI/frontera y tiene patrones de rechazo conocidos (por ejemplo, modelos sin censura para uso de herramientas por agentes), rechaza el par: romperá las llamadas a herramientas en silencio.
- Si el enrutamiento va a otro proveedor para abaratar (cascade entre proveedores), exige la capa de gateway de IA (Fase 17 · 19) para unificar las API.

Resultado: un plan de una página que nombre patrón, señales, par de modelos, ahorro esperado, puertas en línea y plan de despliegue. Termina con la métrica única: tasa de escalado en los últimos 7 días móviles; disparo por deriva si cambia > 10 puntos porcentuales.
