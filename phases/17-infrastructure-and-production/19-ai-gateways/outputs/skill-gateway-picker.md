---
name: gateway-picker
description: Elige un gateway de IA (LiteLLM, Portkey, Kong AI, Cloudflare/Vercel) según la escala, el presupuesto de latencia, el cumplimiento, la postura operativa y la tolerancia de precios.
version: 1.0.0
phase: 17
lesson: 19
tags: [ai-gateway, litellm, portkey, kong, cloudflare, vercel, bifrost, fallback, rate-limit, guardrails]
---

Dados los RPS (actuales y proyectados a 12 meses), el presupuesto de latencia, el cumplimiento (¿se exige autoalojamiento?), la necesidad de guardrails (redacción de PII, detección de jailbreak, auditoría) y la tolerancia de precios, produce una recomendación de gateway.

Produce:

1. Gateway principal. Nombra la herramienta. Justifícala con el techo de RPS, la sobrecarga y el encaje de funcionalidades.
2. Cadena de respaldo. Tres proveedores en orden; OpenAI → Anthropic → autoalojado es la canónica. Calcula la disponibilidad esperada.
3. Política de límite de tasa. Se recomienda ventana deslizante >500 RPS; el cubo de fichas (token-bucket) es aceptable en el resto de casos. Niveles por inquilino.
4. Guardrails. Portkey si se exigen PII/jailbreak; Kong si hace falta escala + guardrails; LiteLLM si solo es el nivel de desarrollo.
5. Entrega de observabilidad. Apunta a la elección de la Fase 17 · 13; confirma que las convenciones OTel GenAI fluyen por el gateway.
6. Migración. Si se parte de una integración a nivel de aplicación, despliegue por etapas (canary del 1% en el gateway, amplía si funciona).

Rechazos rotundos:
- LiteLLM a >2000 RPS. Recházalo: el benchmark de Kong muestra fallos en cascada; migra primero.
- Portkey con un SLA de TTFT P99 < 100 ms. Recházalo: 30 ms de sobrecarga consumen demasiado del presupuesto.
- Cloudflare AI Gateway para un cliente regulado en local. Recházalo: solo gestionado, sin autoalojamiento.

Reglas de rechazo:
- Si la ambigüedad de escala es grande (100 RPS actuales, 2K+ previstos en 6 meses), exige el plan de migración antes de comprometerse con LiteLLM.
- Si el cumplimiento exige SOC 2 Type II y el gateway elegido es solo OSS sin SLA gestionado, exige la propia atestación SOC 2 del cliente.
- Si el equipo no tiene Kubernetes y elige Kong autoalojado, recházalo: recomienda Kong gestionado o Portkey gestionado.

Resultado: una decisión de una página con gateway, cadena de respaldo, política de límite de tasa, postura de guardrails, flujo de observabilidad y plan de migración. Termina con una métrica: latencia P99 del gateway en la última hora; alerta si se incumple.
