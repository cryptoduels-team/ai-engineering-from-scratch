# Economía de plataformas de inferencia — Fireworks, Together, Baseten, Modal, Replicate, Anyscale

> El mercado de inferencia de 2026 ya no es alquiler de tiempo de GPU. Se bifurca en silicio a medida (Groq, Cerebras, SambaNova), plataformas GPU (Baseten, Together, Fireworks, Modal) y marketplaces API-first (Replicate, DeepInfra). Fireworks subió precios $1/hr per GPU on May 1, 2026, and $4B de valoración sobre 10T+ tokens/día te dice que el modelo impulsado por volumen funciona. Baseten cerró $300M Series E at $5B en enero de 2026. La regla de posicionamiento competitivo es simple: Fireworks optimiza latencia, Together optimiza amplitud de catálogo, Baseten optimiza el acabado enterprise, Modal optimiza la DX Python-nativa, Replicate optimiza el alcance multimodal, Anyscale optimiza Python distribuido. Esta lección te da una matriz que puedes entregar a un fundador.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, comparador de juguete de economía por llamada)
**Prerrequisitos:** Fase 17 · 01 (Plataformas LLM gestionadas), Fase 17 · 04 (Internos del motor de serving)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar los tres segmentos de mercado (silicio a medida, plataformas GPU, API-first) y mapear cada proveedor a un segmento.
- Explicar por qué el modelo de precios de API "por token" se comprime hacia la curva de costes del motor de serving, y no hacia la del hardware.
- Calcular el coste efectivo por petición en al menos tres proveedores y explicar cuándo por minuto (Baseten, Modal) supera a por token.
- Identificar qué plataforma es el valor por defecto adecuado para una carga de trabajo dada (serverless con ráfagas, rendimiento alto sostenido, variantes fine-tuned, multimodal).

## El problema

Ya evaluaste plataformas gestionadas de hiperescaladores. Decidiste que necesitas un proveedor más especializado y rápido — Fireworks por latencia, Together por amplitud, Baseten para un modelo personalizado fine-tuned. Ahora tienes seis opciones reales y las páginas de precios no cuadran entre sí. Fireworks muestra $/M tokens; Baseten shows $/minuto; Modal muestra $/second; Replicate shows $/predicción. No puedes compararlos de igual a igual sin modelar la carga de trabajo.

Peor aún: el modelo de negocio detrás de cada página de precios es distinto. Fireworks ejecuta su propio motor personalizado (FireAttention) sobre GPUs compartidas; la tarifa por token refleja su curva de utilización. Baseten te da Truss + GPUs dedicadas; el precio por minuto refleja la exclusividad. Modal es serverless Python de verdad — facturación por segundo con arranques en frío de menos de un segundo. La misma salida (una respuesta de LLM), tres funciones de coste distintas.

Esta lección modela los seis y te dice cuándo gana cada uno.

## El concepto

### Los tres segmentos

**Silicio a medida** — Groq (LPU), Cerebras (WSE), SambaNova (RDU). Típicamente un decode 5-10x más rápido que un clúster basado en GPU con el mismo modelo. Precio por token más alto (Groq estaba en ~$0.99/M en Llama-70B a finales de 2025) pero imbatible para casos de uso sensibles a la latencia. Groq es la elección de producción para agentes de voz y traducción en tiempo real.

**Plataformas GPU** — Baseten, Together, Fireworks, Modal, Anyscale. Corren sobre NVIDIA (H100, H200, B200 en 2026) o a veces AMD. La capa económica entre el "alquiler de GPU en bruto" (RunPod, Lambda) y el "servicio gestionado de hiperescalador" (Bedrock).

**Marketplaces API-first** — Replicate, DeepInfra, OpenRouter, Fal. Catálogo amplio, pago por predicción o por segundo, con énfasis en el tiempo hasta la primera llamada.

### Fireworks — plataforma GPU optimizada para latencia

- Motor FireAttention (propio); comercializado con latencia 4x menor que vLLM en configuraciones equivalentes.
- Nivel batch a ~50% de la tarifa serverless para cargas no interactivas.
- Modelo fine-tuned servido a la misma tarifa que el modelo base — un diferenciador real frente a los proveedores que cobran una prima por tu LoRA.
- Mediados de 2026: subió el alquiler de GPU on-demand a $1/hora, en vigor desde el 1 de mayo de 2026. Precios por volumen negociables a escala.
- Señal financiera: valoración de $4B, 10T+ tokens/día procesados.

### Together — optimizado para amplitud

- Más de 200 modelos, incluidos lanzamientos open-source a los pocos días de su publicación upstream.
- 50-70% más barato que Replicate en modelos LLM equivalentes — el posicionamiento de "AI Native Cloud" se basa en volumen y catálogo.
- Inferencia + ajuste fino + entrenamiento en una sola API.

### Baseten — optimizado para el acabado enterprise

- Framework Truss: empaquetado de modelos con dependencias, secretos y configuración de serving en un solo manifiesto.
- Gama de GPUs desde T4 hasta B200. Facturación por minuto con mitigación razonable del arranque en frío.
- SOC 2 Type II, listo para HIPAA. Elección habitual en fintech y salud.
- $5B valuation, January 2026 Series E ($300M de CapitalG, IVP, NVIDIA).

### Modal — optimizado para Python nativo

- Infraestructura como código en Python puro. Decora una función con `@modal.function(gpu="A100")` y despliega con un solo comando.
- Facturación por segundo. Arranques en frío de 2-4 s con precalentamiento; <1 s para modelos pequeños.
- $87M Series B at $1.1B de valoración (2025). La mejor puntuación de experiencia de desarrollador en encuestas independientes.

### Replicate — amplitud multimodal

- Pago por predicción. La plataforma por defecto para modelos de imagen, vídeo y audio.
- Ecosistema de integraciones (Zapier, Vercel, plugins de CMS).
- Menos competitivo en tarifas por token de LLM, pero gana en variedad multimodal.

### Anyscale — nativo de Ray

- Construido sobre Ray; RayTurbo es el motor de inferencia propietario de Anyscale (compite con vLLM).
- El mejor para cargas de Python distribuido donde el paso de inferencia es un nodo dentro de un grafo mayor.
- Clústeres Ray gestionados; integración estrecha con Ray AIR y Ray Serve.

### Por token frente a por minuto — cuándo gana cada uno

Por token tiene sentido cuando la carga es insensible a la latencia y con ráfagas — solo pagas por lo que usas. Por minuto tiene sentido cuando la utilización es alta y predecible — superas al modelo por token una vez que saturas la GPU.

Regla aproximada: para cargas por encima de ~30% de utilización sostenida de una GPU dedicada, por minuto (Baseten, Modal) empieza a superar a por token (Fireworks, Together). Por debajo de eso, gana por token porque evitas pagar por tiempo ocioso.

### El motor propio es el verdadero foso

Cada plataforma por encima de vLLM y SGLang reivindica un motor propio. FireAttention, RayTurbo, la pila de inferencia de Baseten. Las declaraciones de motor propio rozan el marketing — el planteamiento honesto es que vLLM + SGLang representan cerca del 80% de la inferencia open-source en producción, y los diferenciadores en la capa de plataforma son la DX, la atribución y los SLA.

### Números que deberías recordar

- Alquiler de GPU de Fireworks: subida a $1/hora, en vigor desde el 1 de mayo de 2026.
- Afirmación de Fireworks: latencia 4x menor que vLLM en configuraciones equivalentes.
- Together: 50-70% más barato que Replicate en LLMs.
- Valoración de Baseten: $5B (Series E, Jan 2026, $300M, ronda).
- Valoración de Modal: $1.1B (Serie B, 2025).
- Por minuto supera a por token por encima de ~30% de utilización sostenida.

```figure
cost-per-token
```

## Úsalo

`code/main.py` compara a los seis proveedores sobre una carga de trabajo sintética a través de los modelos de precios. Reporta $/day and effective $/M tokens. Ejecútalo para encontrar el punto de equilibrio entre por token y por minuto.

## Lánzalo

Esta lección produce `outputs/skill-inference-platform-picker.md`. Dado el perfil de carga, el SLA y el presupuesto, elige la plataforma de inferencia principal y nombra la segunda opción.

## Ejercicios

1. Ejecuta `code/main.py`. ¿A qué utilización sostenida supera Baseten (por minuto) a Fireworks (por token) para un modelo de 70B en una H100? Deriva tú mismo el punto de cruce y compáralo con la regla general.
2. Tu producto ofrece generación de imágenes, además de chat y voz a texto. Elige plataformas para cada modalidad y nombra el patrón de gateway que las unifica.
3. Fireworks sube los precios $1/hora en tu modelo principal. Modela el impacto en el coste combinado si el 40% de tu tráfico pasa al nivel batch (50% de descuento).
4. Un cliente regulado exige SOC 2 Type II + HIPAA + GPUs dedicadas. ¿Qué tres plataformas son viables y cuál gana en FinOps?
5. Compara el coste por 1.000 predicciones de Llama 3.1 70B en Fireworks serverless, Together on-demand, Baseten dedicado y la API de Replicate. ¿Cuál es el más barato con 10 predicciones/día? ¿Con 10.000?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|------------------------|
| Custom silicon | "chips que no son GPU" | Groq LPU, Cerebras WSE, SambaNova RDU — optimizados para decode |
| FireAttention | "el motor de Fireworks" | Kernel de atención propio; comercializado con latencia 4x menor que vLLM |
| Truss | "el formato de Baseten" | Manifiesto de empaquetado de modelos; dependencias + secretos + configuración de serving |
| Per-token | "precios de API" | Cobro por los tokens consumidos; no pagas tiempo ocioso |
| Per-minute | "precios dedicados" | Cobro por tiempo de GPU en reloj; gana con alta utilización |
| Per-prediction | "precios de Replicate" | Cobro por invocación de modelo; común para imagen/vídeo |
| RayTurbo | "el motor de Anyscale" | Inferencia propietaria sobre Ray; compite con vLLM en clústeres Ray |
| Batch tier | "50% de descuento" | Cola no interactiva a tarifa reducida; común en Fireworks, OpenAI |
| Fine-tuned at base rate | "LoRA de Fireworks" | Cobrar las peticiones servidas con LoRA a la tarifa del modelo base (diferenciador) |

## Lecturas adicionales

- [Precios de Fireworks](https://fireworks.ai/pricing) — tarifas por token, nivel batch, alquiler de GPU.
- [Precios de Baseten](https://www.baseten.co/pricing/) — tarifas por minuto, capacidad comprometida, niveles enterprise.
- [Precios de Modal](https://modal.com/pricing) — tarifas de GPU por segundo y nivel gratuito.
- [Precios de Together AI](https://www.together.ai/pricing) — catálogo de modelos y tarifas por token.
- [Precios de Anyscale](https://www.anyscale.com/pricing) — precios de RayTurbo y de Ray gestionado.
- [Northflank — Alternativas a Fireworks AI](https://northflank.com/blog/7-best-fireworks-ai-alternatives-for-inference) — evaluación comparativa.
- [Infrabase — Proveedores de API de inferencia de IA 2026](https://infrabase.ai/blog/ai-inference-api-providers-compared) — panorama de proveedores.