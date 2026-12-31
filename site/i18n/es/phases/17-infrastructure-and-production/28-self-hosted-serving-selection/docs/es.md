# Inferencia en infraestructura propia: cómo elegir el motor según el hardware y la escala

> La selección del motor es una función del hardware, la escala y el ecosistema — no una lectura de leaderboard. Cuatro motores dominan la inferencia autoalojada en 2026: llama.cpp, Ollama, vLLM, SGLang, con TGI rezagado en modo de mantenimiento. **llama.cpp** es el más rápido en CPU — el soporte de modelos más amplio, control total sobre la cuantización y el threading. **Ollama** es la instalación de un comando para el portátil de desarrollo, ~15-30% más lento que llama.cpp (Go + CGo + serialización HTTP), una brecha de rendimiento de 3x bajo carga similar a producción. **TGI entró en modo de mantenimiento el 11 de diciembre de 2025** — solo correcciones de errores, ~10% de rendimiento bruto más lento que vLLM pero históricamente observabilidad de primer nivel e integración con el ecosistema HF. Ese estado de mantenimiento lo convierte en una apuesta arriesgada a largo plazo — SGLang o vLLM son valores por defecto más seguros para proyectos nuevos. **vLLM** es el valor por defecto de producción de propósito general — v0.15.1 (febrero de 2026) añade PyTorch 2.10, RTX Blackwell SM120 y optimización para H200. **SGLang** es el especialista en multi-turno agéntico / prefijos pesados — más de 400.000 GPUs en producción (xAI, LinkedIn, Cursor, Oracle, GCP, Azure, AWS). Restricciones de hardware: CPU primero → llama.cpp. AMD / no-NVIDIA → vLLM es la ruta con mejor soporte (TRT-LLM está bloqueado a NVIDIA). Patrón de pipeline en 2026: dev = Ollama, staging = llama.cpp, prod = vLLM o SGLang. Los motores toman formatos de pesos distintos — GGUF para la familia llama.cpp, HF safetensors para los motores de GPU — así que puede haber una conversión de formato entre etapas.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, recorredor del árbol de decisión de motores)
**Prerrequisitos:** Todas las lecciones de la Fase 17 sobre motores (04, 06, 07, 09, 18)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Elegir un motor dado el hardware (CPU / AMD / NVIDIA Hopper / Blackwell), la escala (1 usuario / 100 / 10.000) y la carga de trabajo (chat general / agente / contexto largo).
- Nombrar el estado de modo de mantenimiento de TGI en 2026 (11 de diciembre de 2025) y por qué sesga los proyectos nuevos hacia vLLM o SGLang.
- Describir el pipeline dev/staging/prod, incluido dónde se sitúa entre etapas una conversión de formato de GGUF a safetensors.
- Explicar por qué "CPU primero" apunta a llama.cpp y "AMD" excluye TRT-LLM.

## El problema

Tu equipo arranca un nuevo proyecto de LLM autoalojado. Un ingeniero dice Ollama, otro dice vLLM, un tercero dice "¿acaso TGI no funciona directamente, listo para usar?". Los tres tienen razón en contextos distintos. Ninguno la tiene para todos.

En 2026 importa el árbol de elección: primero el hardware, segundo la escala, tercero la carga de trabajo. Y un evento concreto de 2025 — TGI entra en modo de mantenimiento el 11 de diciembre — cambia el valor por defecto para los proyectos nuevos.

## El concepto

### Los cinco motores

| Motor | Ideal para | Notas |
|--------|----------|-------|
| **llama.cpp** | CPU / edge / dependencias mínimas / soporte de modelos más amplio | El más rápido en CPU, control total |
| **Ollama** | Portátiles de desarrollo, usuario único, instalación de un comando | 15-30% más lento que llama.cpp; brecha de 3x en rendimiento de producción |
| **TGI** | Ecosistema HF, industrias reguladas | **Modo de mantenimiento el 11 de diciembre de 2025** |
| **vLLM** | Producción de propósito general, 100+ usuarios | Valor por defecto general en producción; v0.15.1 feb 2026 |
| **SGLang** | Multi-turno agéntico, cargas con prefijos pesados | Más de 400.000 GPUs en producción |

### Decisión: primero el hardware

**CPU primero** → llama.cpp. Ollama también funciona, pero es más lento. Ningún otro motor es competitivo en CPU.

**GPU AMD** → vLLM es la ruta con mejor soporte (soporte AMD ROCm). SGLang también funciona. TRT-LLM está bloqueado a NVIDIA, así que queda descartado.

**NVIDIA Hopper (H100 / H200)** → vLLM, SGLang o TRT-LLM. Los tres de primer nivel.

**NVIDIA Blackwell (B200 / GB200)** → TRT-LLM es el líder en rendimiento (Fase 17 · 07). vLLM y SGLang van muy cerca.

**Apple Silicon (serie M)** → llama.cpp (Metal). Ollama lo envuelve.

### Decisión: segundo la escala

**1 usuario / desarrollo local** → Ollama. Un comando, primer token en segundos.

**10-100 usuarios / equipo pequeño** → vLLM en una sola GPU.

**100-10k usuarios / producción** → vLLM production-stack (Fase 17 · 18) o SGLang.

**10k+ usuarios / empresa** → vLLM production-stack + desagregado (Fase 17 · 17) + LMCache (Fase 17 · 18).

### Decisión: tercero la carga de trabajo

**Chat general / Q&A** → vLLM gana como valor por defecto general.

**Multi-turno agéntico (herramientas, planificación, memoria)** → domina el RadixAttention de SGLang (Fase 17 · 06).

**RAG con reutilización intensa de prefijos** → SGLang.

**Generación de código** → vLLM va bien; SGLang algo mejor en caché.

**Contexto largo (128K+)** → vLLM + chunked prefill; SGLang + KV en niveles.

### La trampa del modo de mantenimiento de TGI

Hugging Face TGI entró en modo de mantenimiento el 11 de diciembre de 2025 — de aquí en adelante, solo correcciones de errores. Históricamente: observabilidad de primer nivel, integración de primera clase con el ecosistema HF (model cards, herramientas de seguridad), ligeramente por detrás de vLLM en rendimiento bruto.

Para proyectos nuevos en 2026: no elijas TGI por defecto. Los despliegues de TGI existentes pueden continuar, pero deberían migrar finalmente. SGLang y vLLM son los valores por defecto más seguros.

### El patrón de pipeline

Dev (Ollama) → staging (llama.cpp) → prod (vLLM). Los motores toman formatos de pesos distintos — GGUF para la familia llama.cpp, HF safetensors para los motores de GPU — así que puede haber una conversión de formato entre etapas. Los ingenieros iteran rápido en portátiles; staging refleja la cuantización de producción; prod es el objetivo de serving.

### La advertencia de Ollama

Ollama es excelente para desarrollo. No lo es para producción compartida: la serialización HTTP de Go añade sobrecarga, la gestión de concurrencia es más simple que la de vLLM y el soporte de OpenTelemetry va rezagado. Usa Ollama donde brilla — un usuario, un comando — y cambia a vLLM para lo compartido.

### Autoalojado frente a gestionado es una decisión aparte

La Fase 17 · 01 (hiperscaladores gestionados) y · 02 (plataformas de inferencia) cubren lo gestionado. Esta lección asume que ya decidiste autoalojar. Razones para autoalojar: residencia de datos, fine-tune personalizado, costo total de propiedad a escala, modelo de dominio no disponible en opciones gestionadas.

### Números que deberías recordar

- Modo de mantenimiento de TGI: 11 de diciembre de 2025.
- vLLM v0.15.1: febrero de 2026; PyTorch 2.10; soporte para Blackwell SM120.
- Huella de producción de SGLang: más de 400.000 GPUs.
- Brecha de rendimiento de Ollama frente a llama.cpp: 15-30% más lento; 3x bajo carga de producción.

```figure
data-parallel
```

## Úsalo

`code/main.py` es un recorredor del árbol de decisión: dado hardware + escala + carga de trabajo, elige un motor y explica por qué.

## Entrégalo

Esta lección produce `outputs/skill-engine-picker.md`. Dadas unas restricciones, elige un motor y escribe el plan de migración.

## Ejercicios

1. Ejecuta `code/main.py` con tu hardware / escala / carga de trabajo. ¿La salida coincide con tu intuición?
2. Tu infraestructura es de 12 H100 y 8 MI300X AMD. ¿Qué motor? ¿Por qué TRT-LLM queda descartado?
3. Un equipo quiere usar TGI en 2026 porque "es lo que conocemos". Argumenta el caso de migración.
4. De Ollama en dev a vLLM en prod: ¿qué cambia en cuantización, configuración y observabilidad?
5. Producto RAG con longitud de prefijo P99 de 8K y alta reutilización entre inquilinos. Elige un motor y combínalo con Fase 17 · 11 + 18.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| llama.cpp | "el de CPU" | Soporte de modelos más amplio, el más rápido en CPU |
| Ollama | "el de portátil" | Instalación de un comando, rendimiento de nivel dev |
| TGI | "el serving de HF" | En modo de mantenimiento desde dic. de 2025 |
| vLLM | "el default" | Base de producción amplia en 2026 |
| SGLang | "el agéntico" | Prefijos pesados, RadixAttention |
| TRT-LLM | "bloqueado a NVIDIA" | Líder en rendimiento en Blackwell, solo NVIDIA |
| GGUF | "el formato de llama.cpp" | Variantes K-quant incluidas |
| Production-stack | "el K8s de vLLM" | Despliegue de referencia de la Fase 17 · 18 |
| Patrón de pipeline | "dev→stage→prod" | Ollama → llama.cpp → vLLM; los formatos de pesos difieren por motor |

## Lecturas adicionales

- [AI Made Tools — vLLM vs Ollama vs llama.cpp vs TGI 2026](https://www.aimadetools.com/blog/vllm-vs-ollama-vs-llamacpp-vs-tgi/)
- [Morph — llama.cpp vs Ollama 2026](https://www.morphllm.com/comparisons/llama-cpp-vs-ollama)
- [n1n.ai — Comprehensive LLM Inference Engine Comparison](https://explore.n1n.ai/blog/llm-inference-engine-comparison-vllm-tgi-tensorrt-sglang-2026-03-13)
- [PremAI — 10 Best vLLM Alternatives 2026](https://blog.premai.io/10-best-vllm-alternatives-for-llm-inference-in-production-2026/)
- [Anuncio de modo de mantenimiento de TGI](https://github.com/huggingface/text-generation-inference) — notas de la versión.
- [vLLM v0.15.1 release notes](https://github.com/vllm-project/vllm/releases)