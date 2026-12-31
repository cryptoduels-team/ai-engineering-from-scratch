# Gateways de IA — LiteLLM, Portkey, Kong AI Gateway, Bifrost

> Un gateway se sitúa entre tus aplicaciones y los proveedores de modelos. Las funciones principales son el enrutamiento por proveedor, el fallback, los reintentos, el rate limiting, las referencias a secretos, la observabilidad y las salvaguardas. Reparto del mercado en 2026: **LiteLLM** es OSS con licencia MIT con 100+ proveedores, compatible con OpenAI, pero se degrada alrededor de ~2000 RPS (8 GB de memoria, fallos en cascada en benchmarks publicados); mejor para Python, <500 RPS, desarrollo/prototipado. **Portkey** está posicionado como plano de control (salvaguardas, enmascaramiento de PII, detección de jailbreaks, pistas de auditoría), pasó a ser de código abierto Apache 2.0 en marzo de 2026, 20-40 ms de sobrecoste de latencia, precios de $49/mo production tier. **Kong AI Gateway** built on Kong Gateway — Kong's own benchmark on same 12 CPUs: 228% faster than Portkey, 859% faster than LiteLLM; $100/modelo/mes (máximo 5 en el tier Plus); encaja en entornos empresariales si ya estás en Kong. **Bifrost** (Maxim AI) — reintentos automáticos con backoff configurable, fallback a Anthropic ante un 429 de OpenAI. **Cloudflare / Vercel AI Gateways** — gestionados, cero operaciones, reintento básico. La residencia de datos determina la decisión de self-host; Portkey y Kong se sitúan en el punto medio con OSS + gestionado opcional.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador de enrutamiento de gateways de juguete)
**Prerrequisitos:** Fase 17 · 01 (Plataformas LLM gestionadas), Fase 17 · 16 (Enrutamiento de modelos)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enumera las siete funciones principales de un gateway (enrutamiento, fallback, reintentos, límites de tasa, secretos, observabilidad, salvaguardas).
- Relaciona cuatro gateways de 2026 (LiteLLM, Portkey, Kong AI, Bifrost) con sus techos de escala y casos de uso.
- Cita el benchmark de Kong (228% vs Portkey, 859% vs LiteLLM) y explica por qué importa para >500 RPS.
- Elige entre self-hosted y gestionado según la residencia de datos y el presupuesto de operaciones.

## El problema

Tu producto llama a OpenAI, Anthropic y un Llama self-hosted. Cada proveedor tiene un SDK, un modelo de errores, un límite de tasa y un esquema de autenticación distintos. Quieres failover (si OpenAI responde 429, probar con Anthropic), un único almacén de credenciales, observabilidad unificada y límites de tasa por tenant.

Reinventar esto en la capa de aplicación acopla cada servicio con cada proveedor. Una capa de gateway lo consolida en un solo proceso con una única API (típicamente compatible con OpenAI) que se distribuye hacia los proveedores.

## El concepto

### Siete funciones principales

1. **Enrutamiento por proveedor** — OpenAI, Anthropic, Gemini, self-hosted, etc. detrás de una sola API.
2. **Fallback** — ante 429, 5xx o fallo de calidad, reintentar en otro proveedor.
3. **Reintentos** — backoff exponencial, número acotado de intentos.
4. **Límites de tasa** — por tenant, por clave, por modelo.
5. **Referencias a secretos** — obtener credenciales de un vault en tiempo de ejecución (nunca en la app).
6. **Observabilidad** — atributos OTel + GenAI (Fase 17 · 13) + atribución de costos.
7. **Salvaguardas** — enmascaramiento de PII, detección de jailbreaks, filtros de temas permitidos.

### LiteLLM — código abierto MIT, Python

- 100+ proveedores, compatible con OpenAI, configuración de router, fallback, observabilidad básica.
- Se degrada alrededor de 2000 RPS en el benchmark de Kong; huella de memoria de 8 GB, fallos en cascada bajo carga sostenida.
- Mejor encaje: apps en Python, <500 RPS, gateways de dev/staging, enrutamiento experimental.
- Costo: $0 para el OSS; existe un tier gratuito en la nube.

### Portkey — posicionado como plano de control

- OSS Apache 2.0 desde marzo de 2026. Salvaguardas, enmascaramiento de PII, detección de jailbreaks, pistas de auditoría.
- 20-40 ms de sobrecoste de latencia por petición.
- $49/mes por el tier de producción con retención + SLA.
- Mejor encaje: industrias reguladas que necesiten salvaguardas + observabilidad en un solo paquete.

### Kong AI Gateway — la apuesta por la escala

- Construido sobre Kong Gateway (producto maduro de API gateway, lua+OpenResty).
- El benchmark propio de Kong en un equipo equivalente de 12 CPU: 228% más rápido que Portkey, 859% más rápido que LiteLLM.
- Precios: $100/modelo/mes, máximo 5 en el tier Plus.
- Mejor encaje: si ya usas Kong; >1000 RPS; disposición a pagar licencia.

### Bifrost (Maxim AI)

- Reintentos automáticos con backoff configurable.
- El fallback a Anthropic ante un 429 de OpenAI es una receta canónica.
- Recién llegado al mercado; comercial.

### Cloudflare AI Gateway / Vercel AI Gateway

- Gestionados, cero operaciones. Reintentos y observabilidad básicos.
- Mejor encaje: apps JavaScript servidas desde el edge en Cloudflare/Vercel.
- Limitados en comparación con Kong/Portkey en salvaguardas y límites de tasa.

### Self-hosted vs gestionado

La residencia de datos es el factor determinante. Salud y finanzas adoptan self-host por defecto (LiteLLM o Portkey OSS o Kong). Los productos de consumo adoptan gestionado por defecto (Cloudflare AI Gateway) o punto medio (Portkey gestionado). Híbrido: self-hosted para el tenant regulado, gestionado para los demás.

### Presupuesto de latencia

- LiteLLM: sobrecoste típico de 5-15 ms.
- Portkey: sobrecoste de 20-40 ms.
- Kong: sobrecoste de 3-8 ms.
- Cloudflare/Vercel: sobrecoste de 1-3 ms (ventaja del edge).

La latencia del gateway se suma directamente al TTFT. Para un SLA de TTFT P99 < 100 ms, Kong o Cloudflare. Para un P99 < 500 ms, cualquiera.

### La semántica de los límites de tasa importa

Un token-bucket simple funciona hasta una escala moderada. Multi-tenant requiere sliding-window + margen de ráfaga + niveles por tenant. LiteLLM incluye token-bucket; Kong incluye sliding-window; Portkey incluye por niveles.

### Gateway + observabilidad + enrutamiento se combinan

La Fase 17 · 13 (observabilidad) + 16 (enrutamiento de modelos) + 19 (gateways) son la misma capa en producción. Elige una sola herramienta que cubra las tres o conéctalas con cuidado: la mayoría de los despliegues de 2026 combinan Helicone (observabilidad) o Portkey (salvaguardas) con Kong (escala) repartiéndose los roles.

### Números que deberías recordar

- LiteLLM: se rompe a ~2000 RPS, 8 GB de memoria.
- Portkey: sobrecoste de 20-40 ms; Apache 2.0 desde marzo de 2026.
- Kong: 228% más rápido que Portkey, 859% más rápido que LiteLLM.
- Precios de Kong: $100/modelo/mes, máximo 5 en el tier Plus.
- Cloudflare/Vercel: sobrecoste de 1-3 ms en el edge.

```figure
mx-gateway-fallback
```

## Úsalo

`code/main.py` simula el enrutamiento de un gateway con fallback entre 3 proveedores bajo inyección de 429/5xx. Reporta latencia, tasa de reintentos y tasa de acierto del fallback.

## Lánzalo

Esta lección produce `outputs/skill-gateway-picker.md`. Dada la escala, la postura operativa, el cumplimiento normativo y el presupuesto de latencia, elige un gateway.

## Ejercicios

1. Ejecuta `code/main.py`. Configura el fallback OpenAI→Anthropic→self-hosted. ¿Cuál es la tasa de acierto esperada con una tasa de error del proveedor de 5%?
2. Tu SLA es TTFT P99 < 320 ms y el modelo solo mide 300 ms en P99. ¿Qué gateways se mantienen dentro del presupuesto?
3. Un cliente del sector salud requiere self-hosted + enmascaramiento de PII + auditoría. Elige Portkey OSS o Kong.
4. Compara LiteLLM vs Kong: ¿en qué techo de RPS debería migrar un equipo?
5. Diseña una política de límites de tasa para un SaaS multi-tenant: tier gratuito, tier de prueba, tier de pago. ¿Token-bucket o sliding-window?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Gateway | "broker de APIs" | Proceso que se sitúa entre las apps y los proveedores |
| LiteLLM | "el del MIT" | OSS en Python, 100+ proveedores, se rompe a 2K RPS |
| Portkey | "el gateway de salvaguardas" | Plano de control + observabilidad, Apache 2.0 |
| Kong AI Gateway | "el de escala" | Construido sobre Kong Gateway, líder del benchmark |
| Bifrost | "el gateway de Maxim" | Reintentos + receta de fallback a Anthropic |
| Cloudflare AI Gateway | "gestionado en el edge" | Gateway gestionado desplegado en el edge, cero operaciones |
| Enmascaramiento de PII | "scrub de datos" | Máscara regex + NER antes de enviar al modelo |
| Detección de jailbreaks | "guardián de prompt injection" | Clasificador sobre la entrada del usuario |
| Pista de auditoría | "log regulado" | Registro inmutable de cada llamada LLM |
| Token-bucket | "límite de tasa simple" | Limitador de tasa basado en relleno |
| Sliding-window | "límite de tasa preciso" | Limitador de tasa por ventana temporal; mayor equidad |

## Lecturas adicionales

- [Benchmark de Kong AI Gateway](https://konghq.com/blog/engineering/ai-gateway-benchmark-kong-ai-gateway-portkey-litellm)
- [TrueFoundry — Comparación de AI Gateways 2026](https://www.truefoundry.com/blog/a-definitive-guide-to-ai-gateways-in-2026-competitive-landscape-comparison)
- [Techsy — Mejores herramientas de LLM Gateway 2026](https://techsy.io/en/blog/best-llm-gateway-tools)
- [LiteLLM GitHub](https://github.com/BerriAI/litellm)
- [Portkey GitHub](https://github.com/Portkey-AI/gateway)
- [Docs de Kong AI Gateway](https://docs.konghq.com/gateway/latest/ai-gateway/)