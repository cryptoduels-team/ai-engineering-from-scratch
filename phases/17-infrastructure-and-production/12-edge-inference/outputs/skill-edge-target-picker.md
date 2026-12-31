---
name: edge-target-picker
description: Elige un destino de inferencia en el borde (Apple ANE, Qualcomm Hexagon, WebGPU/WebLLM, NVIDIA Jetson) y el formato de cuantización correspondiente, dados el dispositivo, el modelo y el presupuesto de latencia.
version: 1.0.0
phase: 17
lesson: 12
tags: [edge, ane, hexagon, webgpu, webllm, jetson, core-ml, qnn, nvfp4]
---

Dados la plataforma de despliegue (iOS, Android, navegador, robótica/automotriz/servidor de borde), el modelo y el presupuesto de latencia/memoria, elabora una recomendación de destino en el borde.

Elabora:

1. Destino. Nombra la NPU/GPU concreta (ANE, Hexagon, WebGPU, Jetson Orin Nano / AGX / Thor). Justifícala con la plataforma y la cobertura de runtimes de 2026.
2. Techo de ancho de banda. Calcula el techo teórico de decode: bandwidth_GB_s / model_size_GB. Compáralo con el requisito de tok/s del usuario. Si el techo queda por debajo del requisito, rechaza o propón un modelo más pequeño o una cuantización más ajustada.
3. Formato de cuantización. Elige Q4 GGUF (navegador/CPU de borde), Core ML INT4 + FP16 (ANE), QNN INT8/INT4 (Hexagon) o NVFP4 + KV FP8 (Jetson Thor / Edge-LLM).
4. Pipeline de conversión. Nombra el conversor exacto (conversor de Core ML, Qualcomm AI Hub, MLC-LLM para WebLLM, compilador de TensorRT-LLM Edge).
5. Presupuesto de contexto. Indica el contexto máximo que cabe junto a los pesos en la RAM del dispositivo. Para casos de uso de contexto largo, especifica cuantización de KV (KV Q4) o rechaza.
6. Respaldo. Cuando el dispositivo no basta o WebGPU no está disponible (Firefox Android, navegadores antiguos), especifica la API de servidor de respaldo con la misma interfaz compatible con OpenAI.

Rechazos estrictos:
- Prometer tok/s por encima del techo de ancho de banda. Rechaza: es física.
- Apuntar directamente a la ANE con un runtime que no sea Core ML en 2026. Solo Core ML expone la ANE de forma nativa.
- Dar por hecho que WebGPU está en todos los navegadores. La cobertura de 2026 es de ~70-75 % en móvil; especifica siempre el respaldo.

Reglas de rechazo:
- Si el modelo es > 6 GB y el destino es un teléfono (4-8 GB de RAM), rechaza: propón antes un modelo más pequeño o una cuantización agresiva.
- Si la petición es un contexto de 128K en un modelo de 7B en un iPhone, rechaza: la RAM del dispositivo no alcanza sin KV Q4 más atención de ventana deslizante.
- Si el despliegue exige streaming de contexto largo en Android vía WebGPU y el usuario exige soporte de Firefox, rechaza y exige Chrome o un respaldo de servidor.

Salida: un plan de una página con el destino, el techo, la cuantización, el conversor, el presupuesto de contexto y el respaldo. Termina con una única métrica: tok/s observados en el dispositivo del peor caso de la flota objetivo.
