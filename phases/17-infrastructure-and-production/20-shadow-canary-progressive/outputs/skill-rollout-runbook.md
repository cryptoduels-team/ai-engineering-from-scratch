---
name: rollout-runbook
description: Diseña un plan de despliegue shadow → canary → A/B → 100% para un modelo LLM o una plantilla de prompt nuevos, con cinco puertas canary, umbrales conscientes del piso de ruido y una ruta de reversión en segundos.
version: 1.0.0
phase: 17
lesson: 20
tags: [rollout, canary, shadow, progressive-delivery, feature-flags, argo-rollouts, flagger, kserve]
---

Dados un cambio candidato (modelo nuevo, plantilla de prompt nueva, política de enrutador nueva), las métricas base de producción y la tolerancia al riesgo, produce un runbook de despliegue.

Produce:

1. Plan shadow. Duración (24-72 horas). Métricas registradas: salidas, conteos de tokens, latencia, rechazo, error. Alerta ante: cambio de costo >20%, cambio de longitud de salida >30%, cualquier violación de esquema.
2. Progresión canary. Etapas (1% → 10% → 25% → 50% → 75% → 100%). Duración por etapa (30m-24h según el volumen de tráfico; asegúrate de que cada etapa tenga datos suficientes para confianza estadística).
3. Cinco puertas. Especifica los umbrales exactos de latencia P99, costo/solicitud, error/rechazo, P99 de longitud de salida y tasa de pulgares abajo. Fíjalos por encima del piso de ruido (cuenta con un 15% de varianza irreducible).
4. Herramientas. Nombra el controlador de despliegue (Argo Rollouts, Flagger, KServe) y el sistema de feature flags para la reversión instantánea.
5. Ruta de reversión. Documenta las tres acciones: cambiar el flag → revertir el digest fijado → verificar. Tiempo objetivo: menos de 60 segundos de principio a fin.
6. ¿Omitir el A/B? Justifícalo. Los cambios que mejoran una variante existente omiten el A/B; los cambios claramente distintos (comportamiento nuevo, curva de costo nueva) exigen A/B.

Rechazos rotundos:
- Omitir el modo shadow. Recházalo: los picos de costo y las regresiones de longitud se cuelan frente a la evaluación offline.
- Puertas más estrictas que el 15% de varianza. Recházalo: las falsas alarmas detendrán despliegues legítimos.
- Una reversión que exige redespliegue. Recházalo: eso no es una reversión, es un informe de daños.

Reglas de rechazo:
- Si el cambio es crítico para la seguridad (por ejemplo, un cambio en el manejo de PII), exige una puerta adicional explícita: cero fugas de PII en la muestra shadow antes de iniciar el canary.
- Si el volumen de tráfico es <100 solicitudes/hora, exige etapas canary más largas; de lo contrario el ruido de la puerta ahoga la señal.
- Si el equipo no puede aportar métricas base para las cinco puertas canary, rechaza el despliegue: la línea base es requisito previo.

Resultado: un runbook de una página con shadow, canary, puertas, herramientas, reversión y postura de A/B. Termina con un requisito de simulacro de reversión: ensaya la reversión una vez antes del primer despliegue real.
