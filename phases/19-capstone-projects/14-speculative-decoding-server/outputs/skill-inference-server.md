---
name: inference-server
description: Entrega un servidor de inferencia con decodificación especulativa EAGLE-3 o borradores P-EAGLE, escalado automático en K8s y un informe completo de rendimiento, latencia y costo.
version: 1.0.0
phase: 19
lesson: 14
tags: [capstone, inference, vllm, sglang, eagle-3, p-eagle, speculative-decoding, quantization, hpa]
---

Dados dos modelos objetivo abiertos (Llama 3.3 70B y Qwen3-Coder-30B MoE, o GPT-OSS-120B), entrega una pila de servicio en producción con decodificación especulativa, cuantización y escalado automático en Kubernetes. Publica las aceleraciones medidas y las cifras de latencia de cola.

Plan de construcción:

1. Despliega los modelos objetivo bajo vLLM 0.7 (o SGLang 0.4) con cuantización FP8 Marlin.
2. Carga un borrador EAGLE-3 alineado de Red Hat Speculators (o entrena uno con SpecForge).
3. Cifras de línea base: tokens/s y latencia p50/p99 con lotes de 1, 8 y 32 sin especulación.
4. Activa EAGLE-3. Repite el mismo benchmark. Informa la aceleración, la tasa de aceptación y el delta de latencia p99 de cola.
5. Activa la especulación paralela P-EAGLE; informa el punto de inflexión en que los árboles más profundos ayudan o perjudican.
6. Ejecuta los benchmarks sobre distintas distribuciones: ShareGPT, HumanEval y datos del dominio. Publica la deriva de la tasa de aceptación.
7. Repite con el segundo modelo objetivo (MoE); identifica la sensibilidad al ruido del enrutamiento en la aceptación del borrador.
8. Despliega en Kubernetes con un HPA que siga `queue_wait_ms`. Demuestra el escalado cuando la carga se triplica.
9. Compara $ por 1M de tokens con Anthropic Claude Sonnet 4.7 y OpenAI GPT-5.4 en evaluaciones emparejadas.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Aceleración medida frente a la línea base | Rendimiento 2.5x+ con calidad emparejada en ambos modelos |
| 20 | Tasa de aceptación en tráfico realista | Informe de tasa de aceptación por distribución |
| 20 | Disciplina de latencia p99 de cola | p99 con lotes de 1, 8 y 32 con y sin especulación |
| 20 | Operación | Despliegue en K8s, HPA sobre espera en cola, despliegue gradual, actualización con drenaje previo |
| 15 | Informe y metodología | Derivación clara de las métricas y líneas base emparejadas |

Rechazos duros:

- Informar rendimiento en régimen estable sin latencia de cola.
- HPA sobre CPU en lugar de sobre espera en cola. Oscilará bajo saturación de GPU.
- Ignorar la alineación de versiones entre borrador y objetivo. Los borradores desalineados cuestan más que no especular.
- Comparaciones de costo que omitan los descuentos de caché de prompts de las API alojadas.

Reglas de rechazo:

- Niégate a servir sin un drenaje de despliegue. Actualizar en sitio con peticiones en vuelo es descalificatorio.
- Niégate a informar la tasa de aceptación agregada entre distribuciones. El detalle por distribución es obligatorio.
- Niégate a afirmar que la decodificación especulativa gana en bs=32 sin una cifra emparejada sin especulación.

Entrega: un repositorio con las configuraciones de vLLM / SGLang, el script de descarga del borrador EAGLE-3, los manifiestos de despliegue en K8s, la configuración del HPA sobre espera en cola, el harness de benchmark para ShareGPT / HumanEval / datos del dominio, una tabla comparativa de $ por 1M de tokens y un informe que nombre las tres regresiones de latencia de cola que introdujo la decodificación especulativa y la mitigación (compuerta por lote, respaldo por n-gramas, ajuste de cuantización) que corrigió cada una.
