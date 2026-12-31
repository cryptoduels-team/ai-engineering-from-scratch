# Decodificación especulativa con EAGLE-3 en producción

> La decodificación especulativa empareja un modelo draft rápido con el modelo objetivo. El draft propone K tokens; el objetivo los verifica en un único pase forward; los tokens aceptados salen gratis. En 2026, EAGLE-3 es la variante de nivel de producción — entrena una cabeza draft sobre los estados ocultos del modelo objetivo en lugar de sobre tokens crudos, llevando la tasa de aceptación alpha a la banda 0.6-0.8 en chat general. La pregunta correcta no es "qué tan rápido es el draft" sino "cuál es alpha en mi tráfico". Si alpha cae por debajo de ~0.55, la decodificación especulativa es una pérdida neta a alta concurrencia, porque cada draft rechazado cuesta un segundo pase forward del objetivo. Esta lección te enseña a medir alpha primero y activar el flag después.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de tasa de aceptación de juguete)
**Prerrequisitos:** Fase 17 · 04 (Serving Engine Internals), Fase 10 · 18 (Multi-Token Prediction)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar las tres generaciones de la decodificación especulativa y explicar qué cambia EAGLE-3 respecto a EAGLE-2 y respecto a un modelo draft clásico.
- Definir la tasa de aceptación alpha, calcular la aceleración esperada a partir de alpha y K (longitud del draft), e identificar el alpha de break-even para tu concurrencia objetivo.
- Explicar por qué la decodificación especulativa es opt-in (no predeterminada) en vLLM 2026 y por qué activarla sin medir alpha es un antipatrón de producción.
- Escribir un plan de medición: qué benchmark, qué distribución de prompts, qué punto de concurrencia, qué métrica usar como criterio de activación.

## El problema

El decode está limitado por memoria. En una H100 ejecutando Llama 3.3 70B FP8, cada paso de decode lee todos los ~70 GB de pesos desde la HBM y emite un token por secuencia. El cómputo de la GPU está casi ocioso durante el decode — el cuello de botella es el ancho de banda de la HBM, no el rendimiento de las matmul.

La decodificación especulativa aprovecha esa brecha. Genera K tokens candidatos con un modelo draft barato y luego pide al modelo objetivo que verifique los K en un único pase forward. Cada token verificado es efectivamente gratis (se amortiza en un forward en lote de K que el objetivo habría tenido que hacer de todos modos).

El enfoque clásico de modelo draft usa un modelo más pequeño de la misma familia (Llama 3.2 1B como draft para Llama 3.3 70B). Funciona, pero la tasa de aceptación es mediocre — la distribución del modelo más pequeño diverge del objetivo. EAGLE, luego EAGLE-2, luego EAGLE-3 entrenan una cabeza draft ligera directamente sobre los estados internos del modelo objetivo, de modo que la distribución del draft sigue al objetivo mucho más de cerca. Por eso alpha pasa de 0.4 con modelo draft a 0.6-0.8 con EAGLE-3.

La contrapartida: EAGLE-3 es opt-in en vLLM 2026. `speculative_config` debe configurarse explícitamente. Sin flag, sin aceleración. Los equipos que lo activan sin medir alpha en su tráfico real a menudo ven que la latencia de cola empeora, no que mejora.

## El concepto

### Lo que la decodificación especulativa realmente compra

Sin spec decode, el costo por token es un forward del objetivo. Con spec decode a longitud de draft K y aceptación alpha, el número esperado de tokens por forward del objetivo es `1 + K * alpha`. La aceleración es `(1 + K * alpha) / (1 + epsilon)`, donde epsilon es la sobrecarga de draft más verificación. Para K=5, alpha=0.7: `(1 + 5*0.7) / (1 + 0.1) = 4.5 / 1.1 = 4.1x`. Los números del mundo real se agrupan en torno a 2-3x porque alpha rara vez es tan alto en tráfico de producción y epsilon crece con lotes grandes.

### Por qué alpha es la única métrica que importa

Los tokens rechazados no desaparecen — fuerzan un segundo forward del objetivo para el primer token rechazado. En una carga de trabajo donde alpha cae a 0.4, pagas la sobrecarga del draft más la verificación más el re-roll. A alta concurrencia (digamos 256 concurrentes), el lote de decode ya es lo bastante grande como para que se reduzca la brecha de ancho de banda de memoria entre "objetivo solo" y "objetivo con verificación". Por debajo de alpha 0.55 en la mayoría del hardware de 2026, el spec decode es una pérdida neta.

Alpha varía según la carga de trabajo. En chat general estilo ShareGPT, EAGLE-3 entrenado con ShareGPT alcanza 0.6-0.8. En tráfico específico de dominio (código, médico, legal), la cabeza draft entrenada con datos generales cae a 0.4-0.6. Entrenar una cabeza draft específica de dominio recupera alpha — es un trabajo de entrenamiento ligero y rápido comparado con el finetuning del objetivo. Fase 7 · 16 y Fase 10 · 15 citan valores más altos (0.85 y por encima). Esas son tasas por token en benchmarks de chat que coinciden con los datos de entrenamiento del draft. Planifica con las bandas de esta página y mide alpha en tu propio tráfico.

### Las generaciones de EAGLE de un vistazo

- **Modelo draft clásico**: modelo pequeño de la misma familia. Alpha 0.3-0.5. Infraestructura simple — dos modelos cargados, el draft ejecuta K forwards por cada forward del objetivo.
- **EAGLE-1 (2024)**: una sola cabeza draft entrenada sobre los estados ocultos del objetivo (última capa). Alpha ~0.5-0.6. Pequeña sobrecarga de parámetros sobre el objetivo.
- **EAGLE-2 (2025)**: longitud de draft adaptativa y drafts en árbol (verifica múltiples ramas en un solo pase del objetivo). Alpha ~0.6-0.7. Planificador de draft más complejo.
- **EAGLE-3 (2025-2026)**: cabeza draft entrenada sobre múltiples capas del objetivo (no solo la última), mejor alineación. Alpha ~0.6-0.8 en chat general.

### La receta de producción de 2026

1. Despliega el modelo objetivo tal cual. Mide TTFT, ITL y rendimiento de línea base a la concurrencia objetivo.
2. Habilita el draft EAGLE-3 vía vLLM `speculative_config`. Vuelve a ejecutar el benchmark.
3. Registra la tasa de aceptación alpha. vLLM V1 la reporta como `spec_decode_metrics.accepted_tokens_per_request`. Divide entre la longitud de draft solicitada para obtener alpha.
4. Si alpha < 0.55 en la distribución de tráfico de producción, desactiva el spec decode o entrena un draft EAGLE-3 específico de dominio.
5. A concurrencia de producción, vuelve a ejecutar. Confirma que la P99 de ITL no empeoró.

### La trampa de producción: la cola P99

La ITL media baja con spec decode. La P99 puede empeorar si no afinas la configuración. Los drafts rechazados disparan una secuencia de dos pases (draft + fallo de verificación + reroll). Con el lote lleno, esos dos pases se serializan. Vigila la P99 de ITL, no la P50.

### Dónde ya está desplegado EAGLE-3

Google desplegó la decodificación especulativa en AI Overviews en 2025 (misma calidad, respuesta más rápida). vLLM V1 incluye `speculative_config` como la interfaz documentada, y su matriz de características marca la decodificación especulativa como compatible con chunked prefill. SGLang soporta EAGLE-3 como la vía de draft recomendada para cargas de trabajo dominadas por prefijos.

### El cálculo de break-even en una línea

Aceleración esperada: `S(alpha, K) = (1 + K*alpha) / (1 + verify_overhead)`. Fijar `S = 1` permite despejar alpha: `alpha_breakeven = verify_overhead / K`. Para el típico verify_overhead ~0.15 y K=5: `alpha_breakeven = 0.03`. Pero ese es el cálculo puro del decode. A alta concurrencia la sobrecarga de verificación sube y el lote de decode ya amortiza las lecturas de memoria entre secuencias, por lo que el alpha_breakeven efectivo sube a ~0.45-0.55 en la práctica.

### Cuándo no usar la decodificación especulativa

- Generación offline con batch de 1 donde la latencia no importa. Usa el objetivo simple.
- Salidas muy cortas (menos de 50 tokens). La sobrecarga del draft y el costo de verificar dominan.
- Dominios especializados sin una cabeza draft entrenada para ese dominio. Alpha demasiado bajo.
- Asumir que todos los pares de características se combinan. Consulta la matriz de compatibilidad de vLLM para tu versión: v0.18.0 marca la decodificación especulativa como compatible con chunked prefill.

```figure
mx-speculative-tree
```

## Úsalo

`code/main.py` simula un bucle de decode con y sin decodificación especulativa a lo largo de un rango de valores de alpha y longitudes de draft K. Imprime el alpha de break-even, la aceleración medida y el comportamiento de la cola. Ejecútalo con varias combinaciones (alpha, K) para ver exactamente dónde la decodificación especulativa deja de compensar.

## Ponlo en producción

Esta lección produce `outputs/skill-eagle3-rollout.md`. Dado un modelo objetivo, una descripción de la distribución de tráfico y una concurrencia objetivo, produce un plan de rollout escalonado de EAGLE-3 — benchmark de línea base, configuración de activación, medición de alpha, criterio de alpha >= 0.55, vigilancia de la P99 de ITL.

## Ejercicios

1. Ejecuta `code/main.py`. Con K=5, ¿qué alpha necesitas para una aceleración de 2x? ¿Y para una de 3x? ¿Qué tan sensible es eso a verify_overhead?
2. Imagina que el tráfico de producción se divide en 70% chat general y 30% código. El chat general alcanza alpha 0.7 con EAGLE-3 entrenado con ShareGPT; el código alcanza alpha 0.4. ¿Cuál es el alpha combinado y el resultado neto del spec decode es positivo?
3. Lee la documentación de `speculative_config` de vLLM. Nombra los tres modos (modelo draft, EAGLE, N-gram) y comprueba con qué características se combina cada uno en tu versión de vLLM.
4. Ves que la ITL media baja un 25% tras activar EAGLE-3, pero la P99 de ITL subió un 15%. Diagnostica y propone una mitigación.
5. Calcula el costo de memoria de la cabeza draft de EAGLE-3 para Llama 3.3 70B. ¿Cómo se compara con ejecutar Llama 3.2 1B como draft clásico?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Decodificación especulativa | "draft más verificación" | Proponer K tokens con un modelo barato, verificar los K en un único forward del objetivo |
| Tasa de aceptación alpha | "tasa de aceptación spec" | Fracción de tokens del draft que acepta el objetivo; la única métrica que importa |
| Longitud de draft K | "spec k" | Cuántos tokens propone el draft por cada forward del objetivo; lo típico es 4-8 |
| Sobrecarga de verificación epsilon | "spec overhead" | Costo adicional de verificar y reroll frente a un forward simple del objetivo; crece con el lote |
| EAGLE-3 | "el último EAGLE" | Variante 2025-2026; entrena la cabeza draft sobre múltiples capas del objetivo; alpha 0.6-0.8 en chat general |
| `speculative_config` | "vLLM spec config" | El opt-in explícito en vLLM V1; sin valor por defecto no hay aceleración |
| Spec decode N-gram | "draft N-gram" | Draft del lado de la GPU que usa búsquedas N-gram en el prompt; compatible con chunked prefill |
| Alpha de break-even | "alpha no-op" | El alpha al que el spec decode da cero aceleración; vigílalo a concurrencia de producción |
| Doble pase por draft rechazado | "costo de reroll" | Dos forwards del objetivo cuando el draft se rechaza; determina la cola P99 |

## Lecturas adicionales

- [Documentación de vLLM — Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode/) — fuente autorizada sobre `speculative_config` y la compatibilidad con chunked prefill en V1.
- [API de Speculative Config de vLLM](https://docs.vllm.ai/en/latest/api/vllm/config/speculative/) — el conjunto exacto de campos.
- [Paper de EAGLE (arXiv:2401.15077)](https://arxiv.org/abs/2401.15077) — la formulación original de la cabeza draft de EAGLE.
- [Paper de EAGLE-2 (arXiv:2406.16858)](https://arxiv.org/abs/2406.16858) — drafts adaptativos y árboles.
- [UC Berkeley EECS-2025-224](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2025/EECS-2025-224.html) — sistema LLM eficiente con decodificación especulativa.
- [BentoML — Speculative Decoding](https://bentoml.com/llm/inference-optimization/speculative-decoding) — checklist de despliegue en producción.