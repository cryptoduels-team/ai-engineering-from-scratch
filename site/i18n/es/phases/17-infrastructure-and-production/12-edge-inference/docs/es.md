# Inferencia en el borde — Apple Neural Engine, Qualcomm Hexagon, WebGPU/WebLLM, Jetson

> La restricción central del edge es el ancho de banda de memoria, no el cómputo. La DRAM móvil está en 50-90 GB/s; el HBM3 de datacenter alcanza 2-3 TB/s — una brecha de 30-50x. La decodificación está limitada por memoria, así que la brecha es decisiva. En 2026 el panorama se divide en cuatro frentes. El Neural Engine de Apple M4/A18 alcanza un pico de 38 TOPS con memoria unificada (sin copia CPU↔NPU). El Hexagon de Qualcomm Snapdragon X Elite / 8 Gen 4 llega a 45 TOPS. WebGPU + WebLLM ejecuta Llama 3.1 8B (Q4) a ~41 tok/s en M3 Max (aproximadamente el 70-80% del nativo); 17.6k estrellas en GitHub, API compatible con OpenAI, ~70-75% de cobertura móvil. NVIDIA Jetson Orin Nano Super (8GB) aloja Llama 3.2 3B / Phi-3; AGX Orin ejecuta gpt-oss-20b vía vLLM a ~40 tok/s; Jetson T4000 (JetPack 7.1) es 2x AGX Orin. TensorRT Edge-LLM soporta EAGLE-3, NVFP4, chunked prefill — mostrado en el CES 2026 por Bosch, ThunderSoft, MediaTek.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de juguete de decodificación limitada por ancho de banda)
**Prerrequisitos:** Fase 17 · 04 (Elementos internos del motor de serving), Fase 17 · 09 (Cuantización en producción)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar por qué la inferencia de LLM en dispositivos móviles está limitada por el ancho de banda de memoria y el cómputo es secundario.
- Enumerar los cuatro objetivos de edge (Apple ANE, Qualcomm Hexagon, WebGPU/WebLLM, NVIDIA Jetson) y asociar cada uno a un caso de uso.
- Nombrar la brecha de cobertura de WebGPU en 2026 (Firefox Android poniéndose al día) y la llegada de Safari iOS 26.
- Elegir un formato de cuantización por objetivo (Core ML INT4 + FP16 para ANE, QNN INT8/INT4 para Hexagon, WebGPU Q4 para el navegador, NVFP4 para Jetson Thor).

## El problema

Un cliente quiere un chatbot en el dispositivo: voz primero, privado por defecto, funciona sin conexión. En un MacBook Pro M3 Max, Llama 3.1 8B Q4 corre a ~55 tok/s — aceptable. En un iPhone 16 Pro, el mismo modelo corre a 3 tok/s — inaceptable. En un Android de gama media con Snapdragon 8 Gen 3, 7 tok/s. En el navegador vía WebGPU en Chrome Android v121+, 4-8 tok/s según el dispositivo.

La variación de rendimiento no es un problema de portabilidad. Es la brecha de ancho de banda multiplicada por el formato de cuantización y por si el NPU es accesible desde el espacio de usuario. La inferencia en el borde en 2026 son cuatro problemas distintos con cuatro soluciones distintas.

## El concepto

### El ancho de banda es el techo real

La decodificación lee el conjunto completo de pesos por cada token. Un modelo 7B en Q4 ocupa 3.5 GB. Leer 3.5 GB a 50 GB/s toma 70 ms — un techo teórico de ~14 tok/s. A 90 GB/s (DRAM móvil de gama alta) el techo sube a ~25 tok/s. Ninguna cantidad de cómputo ayuda por debajo de ese número.

El HBM3 de datacenter a 3 TB/s procesa los mismos 3.5 GB en 1.2 ms — el techo es 830 tok/s. Mismo modelo, mismos pesos. Subsistema de memoria distinto.

### Apple Neural Engine (M4 / A18)

- Hasta 38 TOPS. Memoria unificada (CPU y ANE comparten el mismo pool) — sin sobrecoste de copia.
- Acceso vía Core ML + modelos compilados con `.mlmodel`, o vía Metal Performance Shaders (MPS) a través de PyTorch.
- El backend Metal de llama.cpp usa MPS, no ANE directamente; el ANE nativo requiere conversión a Core ML.
- Mejor camino práctico para apps de iOS en 2026: Core ML con pesos INT4 + activaciones FP16.

### Qualcomm Hexagon (Snapdragon X Elite / 8 Gen 4)

- Hasta 45 TOPS. Integrado con CPU y GPU en el SoC, pero con dominio de memoria separado.
- El SDK de QNN (Qualcomm Neural Network) y AI Hub ofrecen conversión desde PyTorch/ONNX.
- Plantillas de chat, Llama 3.2 y Phi-3 se publican como artefactos de primera clase en AI Hub.

### NPUs de Intel / AMD (Lunar Lake, Ryzen AI 300)

- 40-50 TOPS. El software va por detrás de Apple/Qualcomm; OpenVINO mejora, pero sigue siendo de nicho.
- Mejor para apps copilot en Windows ARM; nativo en escritorios AMD/Intel para local-first.

### WebGPU + WebLLM

- Ejecutar modelos en el navegador vía compute shaders de WebGPU; sin instalación.
- Llama 3.1 8B Q4 a ~41 tok/s en M3 Max — aproximadamente el 70-80% del nativo con el mismo backend.
- 17.6k estrellas en GitHub para WebLLM; API JS compatible con OpenAI; Apache 2.0.
- Cobertura en 2026: Chrome Android v121+, Safari iOS 26 GA, Firefox Android todavía poniéndose al día. En total, ~70-75% de cobertura móvil.

### Familia NVIDIA Jetson

- Orin Nano Super (8GB): aloja Llama 3.2 3B, Phi-3 con buenos tok/s.
- AGX Orin: ejecuta gpt-oss-20b vía vLLM a ~40 tok/s.
- Thor / T4000 (JetPack 7.1): 2x el rendimiento de AGX Orin, con soporte de EAGLE-3 y NVFP4.
- TensorRT Edge-LLM (2026) soporta decodificación especulativa EAGLE-3, pesos NVFP4, chunked prefill — las optimizaciones de datacenter portadas al edge.

### Elección de cuantización por objetivo

| Objetivo | Formato | Notas |
|--------|--------|-------|
| Apple ANE | Pesos INT4 + activaciones FP16 | Ruta de conversión Core ML |
| Qualcomm Hexagon | QNN INT8 / INT4 | Conversores de AI Hub |
| WebGPU / WebLLM | Q4 MLC (q4f16_1) | Usar `mlc_llm convert_weight` + `.wasm` compilado; GGUF no está soportado |
| Jetson Orin Nano | Q4 GGUF o TRT-LLM INT4 | Limitado por memoria |
| Jetson AGX / Thor | NVFP4 + FP8 KV | Ruta Edge-LLM |

### La trampa del contexto largo en el edge

El contexto de 128K de Llama 3.1 es una característica de datacenter. En un teléfono con 8 GB de RAM, 4 GB de modelo + 2 GB de caché KV para 32K tokens + sobrecarga del SO = OOM. Los despliegues en edge mantienen el contexto en 4K-8K a menos que se acepte cuantización KV agresiva (Q4 KV).

### La voz es la aplicación estrella

Los agentes de voz son sensibles a la latencia (primer token < 500 ms). La inferencia local elimina por completo la latencia de red. Combínalo con speech-to-text (variantes de Whisper Turbo corren en edge) y la inferencia en el borde se convierte en el bucle de voz de calidad de producción.

### Números que deberías recordar

- Apple M4 / A18 ANE: 38 TOPS.
- Qualcomm Hexagon SD X Elite: 45 TOPS.
- WebLLM M3 Max: ~41 tok/s en Llama 3.1 8B Q4.
- AGX Orin: ~40 tok/s en gpt-oss-20b vía vLLM.
- Brecha de ancho de banda datacenter-edge: 30-50x.
- Cobertura móvil de WebGPU: ~70-75% (Firefox Android con retraso).

```figure
edge-bandwidth-pipe
```

## Utilízalo

`code/main.py` calcula techos teóricos de rendimiento de decodificación a partir de las matemáticas de limitación por ancho de banda en los distintos objetivos edge. Compara con benchmarks observados y destaca dónde el ancho de banda, y no el cómputo, es el cuello de botella.

## Lánzalo

Esta lección produce `outputs/skill-edge-target-picker.md`. Dada una plataforma (iOS/Android/navegador/Jetson), un modelo y un presupuesto de latencia/memoria, elige un formato de cuantización y un pipeline de conversión.

## Ejercicios

1. Ejecuta `code/main.py`. Para un modelo 7B en Q4 en un Snapdragon 8 Gen 3 (~77 GB/s de ancho de banda), calcula el techo de decodificación. Compáralo con los 6-8 tok/s observados — ¿es eficiente el runtime?
2. WebGPU en Android requiere Chrome v121+. Diseña un fallback para navegadores más antiguos — del lado del servidor vía la misma API compatible con OpenAI.
3. Tu app de iOS necesita streaming con un contexto de 4K. ¿Qué combinación de modelo/formato te permite mantenerte por debajo de 4 GB de memoria activa en un iPhone 16?
4. Jetson AGX Orin ejecuta gpt-oss-20b a 40 tok/s. Jetson Nano solo aloja un 3B. Si tu producto apunta a ambos, ¿cómo unificas el stack de inferencia?
5. Argumenta si "WebLLM está listo para producción en 2026". Cita la cobertura, el rendimiento y la brecha de Firefox Android.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| ANE | "Apple neural engine" | NPU en el dispositivo, de las series M y A; memoria unificada |
| Hexagon | "NPU de Qualcomm" | NPU de Snapdragon; QNN SDK para acceder |
| WebGPU | "GPU del navegador" | API de GPU de navegador estandarizada por el W3C; Chrome/Safari 2026 |
| WebLLM | "runtime de LLM en el navegador" | Proyecto MLC-LLM; Apache 2.0; JS compatible con OpenAI |
| Jetson | "edge de NVIDIA" | Familia Orin Nano / AGX / Thor / T4000 |
| TRT Edge-LLM | "TensorRT para edge" | Port de TensorRT-LLM a edge en 2026; EAGLE-3 + NVFP4 |
| Memoria unificada | "pool compartido" | CPU y NPU ven la misma RAM; sin sobrecoste de copia |
| Limitado por ancho de banda | "limitado por memoria" | Decodificación limitada por los bytes/s al leer los pesos |
| Core ML | "conversión de Apple" | Framework de Apple para modelos nativos de ANE |
| QNN | "stack de Qualcomm" | Qualcomm Neural Network SDK |

## Lecturas adicionales

- [LLM en el dispositivo: estado de la cuestión 2026](https://v-chandra.github.io/on-device-llms/) — panorama y benchmarks.
- [NVIDIA Jetson Edge AI](https://developer.nvidia.com/blog/getting-started-with-edge-ai-on-nvidia-jetson-llms-vlms-and-foundation-models-for-robotics/) — Orin / AGX / Thor.
- [NVIDIA TensorRT Edge-LLM](https://developer.nvidia.com/blog/accelerating-llm-and-vlm-inference-for-automotive-and-robotics-with-nvidia-tensorrt-edge-llm/) — anuncio del port a edge de 2026.
- [WebLLM (arXiv:2412.15803)](https://arxiv.org/html/2412.15803v2) — diseño y benchmarks.
- [Apple Core ML](https://developer.apple.com/documentation/coreml) — conversión a modelos nativos de ANE.
- [Qualcomm AI Hub](https://aihub.qualcomm.com/) — modelos preconvertidos para Hexagon.