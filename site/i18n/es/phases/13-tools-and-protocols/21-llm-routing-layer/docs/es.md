# Capa de enrutamiento LLM — LiteLLM, OpenRouter, Portkey

> El lock-in de proveedor sale caro. Las distintas cargas de trabajo de tool calling encajan mejor con modelos distintos. Las pasarelas de enrutamiento dan una única superficie de API, reintentos, failover, seguimiento de costes y salvaguardas. Tres arquetipos dominan 2026: LiteLLM (autoalojado de código abierto), OpenRouter (SaaS gestionado), Portkey (de grado de producción, liberado como código abierto en marzo de 2026). Esta lección nombra los criterios de decisión y recorre paso a paso una pasarela de enrutamiento construida con la stdlib.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, enrutamiento + failover + seguimiento de costes), TypeScript
**Prerrequisitos:** Fase 13 · 02 (function calling), Fase 13 · 17 (pasarelas)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Distinguir entre opciones de enrutamiento autoalojadas, gestionadas y de grado de producción.
- Implementar una cadena de fallback que reintente ante fallos del proveedor en un orden de prioridad definido.
- Registrar el coste por solicitud y el uso de tokens entre distintos proveedores.
- Decidir entre LiteLLM, OpenRouter y Portkey ante una restricción de producción concreta.

## El problema

Escenarios en los que importa el enrutamiento por proveedor:

1. **Coste.** Claude Sonnet cuesta 3x lo que cuesta Haiku. Para una tarea de triaje basta Haiku; para una tarea de síntesis, Sonnet lo vale. Enruta por solicitud.

2. **Failover.** OpenAI tiene una mala hora. Todas las solicitudes fallan. Quieres un fallback automático a Anthropic sin volver a desplegar.

3. **Latencia.** Una UI de chat en vivo necesita un time-to-first-token rápido. Un resumidor por lotes no. Enruta por SLA de latencia.

4. **Cumplimiento.** Los usuarios de la UE deben permanecer en regiones de la UE. Enruta por región.

5. **Experimentación.** Prueba A/B dos modelos sobre la misma carga de trabajo. Enruta por bucket de prueba.

Programar todo esto a mano en cada integración es repetitivo. Una pasarela de enrutamiento da una única API compatible con OpenAI y se encarga del resto.

## El concepto

### Forma del proxy compatible con OpenAI

Todos hablan formato OpenAI. La pasarela de enrutamiento expone `/v1/chat/completions`, acepta el esquema de OpenAI y, internamente, hace de proxy hacia Anthropic / Gemini / Cohere / Ollama / lo que sea. Al cliente le da igual.

### Alias de modelo

En lugar de un id de snapshot fijado, tu código dice `our_smart_model`. La pasarela mapea los alias a modelos reales. Cuando un proveedor lanza una nueva generación, cambias el alias del lado del servidor; tu código no necesita tocar nada.

### Cadenas de fallback

```
primary: openai/gpt-4o
on 5xx: anthropic/claude-3-5-sonnet
on 5xx: google/gemini-1.5-pro
on 5xx: refuse
```

Las pasarelas definen esto en una configuración. Los reintentos cuentan contra un presupuesto para que las cascadas de fallback no disparen el coste.

### Caché semántica

Los prompts idénticos o casi idénticos se sirven de una caché en lugar de llegar al proveedor. El ahorro en bucles de agente repetidos puede ser del 30 al 60 por ciento. Las claves se basan en embeddings; los prompts casi idénticos comparten una entrada de caché.

### Salvaguardas

A nivel de pasarela:

- **Enmascaramiento de PII.** Un paso basado en regex o en ML antes de enviar los prompts.
- **Violaciones de política.** Rechazar los prompts con contenido prohibido.
- **Filtros de salida.** Limpiar las completions en busca de fugas.

Portkey y Kong incluyen salvaguardas preconfiguradas. LiteLLM los deja opcionales.

### Rate limits por clave

Una clave de API = un equipo. Los presupuestos por clave impiden que un equipo consuma la cuota compartida. La mayoría de las pasarelas lo admiten.

### Compromisos entre autoalojado y gestionado

| Factor | LiteLLM (autoalojado) | OpenRouter (gestionado) | Portkey (producción) |
|--------|----------------------|------------------------|----------------------|
| Código | Código abierto, Python | SaaS gestionado | Código abierto (mar 2026) + gestionado |
| Puesta en marcha | Desplegar un proxy | Registrarse | Cualquiera de las dos |
| Proveedores | 100+ | 300+ | 100+ |
| Facturación | Tus propias claves | Créditos de OpenRouter | Tus propias claves |
| Observabilidad | OpenTelemetry | Panel | OTel completo + enmascaramiento de PII |
| Ideal para | Equipos que quieren control total | Prototipado rápido | Producción con cumplimiento normativo |

LiteLLM gana cuando tienes un equipo de SRE y quieres soberanía de los datos. OpenRouter gana cuando quieres una única suscripción y cero infraestructura. Portkey gana cuando necesitas salvaguardas y cumplimiento normativo de serie.

### Seguimiento de costes

Cada solicitud lleva `provider`, `model`, `input_tokens`, `output_tokens`. Multiplica por los precios por token de cada modelo (tomados de una hoja de precios que la pasarela mantiene). Agregación por usuario / por equipo / por proyecto.

### MCP más enrutamiento

Una pasarela puede enrutar tanto llamadas a LLM como solicitudes de sampling de MCP. Cuando los modelPreferences de una solicitud de sampling prefieren un modelo concreto, la pasarela lo traduce al backend adecuado. Aquí es donde la Fase 13 · 17 (pasarela MCP) y la pasarela de enrutamiento de esta lección a veces se fusionan en un solo servicio.

### Estrategias de enrutamiento

- **Prioridad estática.** El primero de la lista; ante un error, se pasa al siguiente.
- **Balanceo de carga.** Round-robin o ponderado.
- **Consciente del coste.** Elegir el modelo más barato que cumpla latencia / calidad.
- **Consciente de la latencia.** Elegir el modelo más rápido de los últimos N minutos.
- **Consciente de la tarea.** Un clasificador de prompts enruta las tareas de código hacia un modelo y el resumen hacia otro.

```figure
tp-router-failover
```

## Ponlo en práctica

`code/main.py` implementa una pasarela de enrutamiento en ~150 líneas: acepta solicitudes con formato OpenAI, las traduce a stubs por proveedor, ejecuta una cadena de fallback por prioridades, registra el coste por solicitud y aplica un paso de enmascaramiento de PII sobre las entradas. Ejecútalo con tres escenarios: una solicitud normal, una caída del proveedor primario que dispara el fallback y una fuga de PII detectada por el enmascaramiento.

Qué observar:

- Dict `ROUTES`: alias -> lista de proveedores concretos en orden de prioridad.
- El bucle de fallback reintenta ante errores 5xx.
- El registrador de costes multiplica el uso de tokens por las tarifas de cada modelo.
- El enmascarador de PII elimina los patrones con forma de SSN antes de reenviar.

## Llévalo a producción

Esta lección produce `outputs/skill-routing-config-designer.md`. Dado un perfil de carga de trabajo (latencia, coste, cumplimiento normativo), la skill elige LiteLLM / OpenRouter / Portkey y genera una configuración de enrutamiento.

## Ejercicios

1. Ejecuta `code/main.py`. Dispara el escenario de caída; confirma que el fallback recae en el segundo proveedor y que el coste se atribuye correctamente.

2. Añade caché semántica: el SHA256 del prompt es la clave de búsqueda; los aciertos de caché responden al instante. Mide el ahorro de coste en una llamada repetida.

3. Añade un clasificador de prompts que enrute los prompts "code ..." a un alias que priorice la inteligencia y los prompts "summarize ..." a un alias que priorice la velocidad.

4. Diseña presupuestos por equipo: cada equipo tiene un tope de gasto mensual; la pasarela rechaza las solicitudes una vez alcanzado el tope. Elige una granularidad de aplicación (por solicitud o por ventana).

5. Lee la documentación de LiteLLM, OpenRouter y Portkey lado a lado. Nombra la única función que incluye cada uno y que los otros dos no tienen.

## Términos clave

| Término | Lo que dice la gente | Lo que significa de verdad |
|------|----------------|------------------------|
| Pasarela de enrutamiento | "proxy de LLM" | Capa de una única superficie de API frente a muchos proveedores |
| Compatible con OpenAI | "Habla el esquema de OpenAI" | Acepta la forma de `/v1/chat/completions` y la traduce a cualquier backend |
| Alias de modelo | "our_smart_model" | Nombre en tu código que la pasarela mapea a un modelo concreto |
| Cadena de fallback | "lista de reintentos" | Lista ordenada de proveedores que se intentan ante un fallo |
| Caché semántica | "caché de embeddings de prompts" | La clave es el embedding del prompt; los casi duplicados comparten un acierto de caché |
| Salvaguardas | "filtros de entrada/salida" | Enmascarar PII y rechazar violaciones de política |
| Rate limit por clave | "presupuesto de equipo" | Cuota acotada a una clave de API |
| Seguimiento de costes | "gasto por solicitud" | Uso de tokens agregado x precio por modelo |
| LiteLLM | "el proxy abierto" | Pasarela de enrutamiento OSS autoalojable |
| OpenRouter | "el SaaS gestionado" | Pasarela alojada con facturación por créditos |
| Portkey | "la opción de producción" | Código abierto + gestionado, con salvaguardas integradas |

## Lecturas adicionales

- [LiteLLM — documentación](https://docs.litellm.ai/) — pasarela de enrutamiento autoalojada
- [OpenRouter — inicio rápido](https://openrouter.ai/docs/quickstart) — SaaS gestionado de enrutamiento
- [Portkey — documentación](https://portkey.ai/docs) — enrutamiento de producción con salvaguardas
- [TrueFoundry — LiteLLM vs OpenRouter](https://www.truefoundry.com/blog/litellm-vs-openrouter) — guía de decisión
- [Relayplane — comparación de pasarelas LLM 2026](https://relayplane.com/blog/llm-gateway-comparison-2026) — análisis de proveedores