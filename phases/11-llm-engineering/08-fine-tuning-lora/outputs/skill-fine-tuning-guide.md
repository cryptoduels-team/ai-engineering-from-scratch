---
name: skill-fine-tuning-guide
description: Árbol de decisión para cuándo y cómo hacer ajuste fino de LLM con LoRA y QLoRA
version: 1.0.0
phase: 11
lesson: 8
tags: [fine-tuning, lora, qlora, peft, llm-engineering]
---

# Guía de decisión para ajuste fino

Antes de hacer ajuste fino, prueba estas opciones en orden:

```
1. Prompt engineering (minutes, $0)
2. Few-shot examples in prompt (minutes, $0)
3. RAG for knowledge retrieval (days, $10-100/month)
4. Fine-tuning with LoRA/QLoRA (days, $5-50 per experiment)
5. Full fine-tuning (weeks, $100-10,000 per run)
```

Pasa al siguiente paso solo si el anterior es mediblemente insuficiente.

## Cuándo hacer ajuste fino

- El modelo necesita un estilo o formato de salida consistente que el prompting no logra
- Estás destilando un modelo más grande (calidad GPT-4 a partir de un modelo de 8B)
- La latencia importa y los ejemplos few-shot añaden demasiados tokens
- Necesitas que el modelo siga de forma fiable un patrón de razonamiento complejo
- Tienes 1.000+ ejemplos de alta calidad del comportamiento entrada-salida deseado

## Cuándo NO hacer ajuste fino

- El modelo ya hace lo que quieres con el prompt adecuado
- Necesitas que el modelo conozca hechos (usa RAG en su lugar)
- Tienes menos de 500 ejemplos de entrenamiento (probable sobreajuste)
- La tarea cambia con frecuencia (reentrenar es caro)
- Necesitas auditar qué datos influyeron en una salida concreta (el ajuste fino es una caja negra)

## Selección del método

| VRAM de GPU | Modelo 7B | Modelo 13B | Modelo 70B |
|----------|----------|-----------|-----------|
| 16GB (T4) | QLoRA | No viable | No viable |
| 24GB (3090/4090) | QLoRA o LoRA | QLoRA | No viable |
| 40GB (A100) | LoRA o completo | QLoRA o LoRA | QLoRA |
| 80GB (A100/H100) | Completo | LoRA o completo | QLoRA o LoRA |

## Lista de comprobación de configuración de LoRA

1. Empieza con r=16, alpha=32 (valor por defecto seguro para la mayoría de tareas)
2. Apunta primero a q_proj y v_proj (LoRA mínimo viable)
3. Usa tasa de aprendizaje 2e-4 para QLoRA y 5e-5 para LoRA fp16
4. Pon lora_dropout=0.05
5. Entrena 1-3 épocas (más arriesga sobreajuste)
6. Evalúa cada 100 pasos sobre un conjunto reservado
7. Guarda checkpoints y elige el mejor por la pérdida de evaluación

## Errores frecuentes

- Entrenar demasiadas épocas (sobreajuste tras la época 2-3 en conjuntos pequeños)
- Usar la misma tasa de aprendizaje que en el ajuste fino completo (LoRA necesita una tasa mayor)
- Olvidar fijar el token de relleno (provoca pérdidas NaN con modelos Llama)
- No congelar el modelo base (anula el propósito de LoRA)
- Evaluar solo con los datos de entrenamiento (reserva siempre un 10-20 % para evaluación)
- Saltarte la línea base de ingeniería de prompts (hacer ajuste fino a un problema que el prompting ya resuelve)

## Verificación de la calidad

Después del entrenamiento, compara con 200+ ejemplos reservados:
1. Modelo base con el mejor prompt (línea base)
2. Modelo base con adaptador LoRA (tu modelo ajustado)
3. GPT-4 o Claude con el mismo prompt (techo)

Si el modelo LoRA no supera a la línea base con prompting, lo que hay que mejorar son los datos o la configuración, no más cómputo.

## Gestión de adaptadores

- Mantén los adaptadores separados para servir varias tareas (intercambia adaptadores por petición)
- Fusiona los adaptadores en los pesos base para despliegue de una sola tarea
- Guarda los adaptadores en Hugging Face Hub (10-100MB, fácil de versionar y compartir)
- Comprueba que las salidas del modelo fusionado coinciden con las del no fusionado antes de desplegar
- Usa TIES-Merging o DARE para combinar varios adaptadores en uno

## Depuración del entrenamiento

Si la pérdida no baja:
1. Revisa la tasa de aprendizaje (demasiado baja para LoRA, prueba 2e-4)
2. Verifica que las capas LoRA reciben realmente gradientes
3. Confirma que los pesos del modelo base están congelados
4. Revisa el formato de los datos (el tokenizador debe coincidir con el formato que espera el modelo)

Si la pérdida baja pero la calidad de evaluación es mala:
1. Problema de calidad de los datos de entrenamiento (basura entra, basura sale)
2. Sobreajuste (reduce épocas, aumenta el dropout, añade más datos)
3. Módulos objetivo equivocados (añade capas MLP para tareas complejas)
4. Rango demasiado bajo (prueba r=32 o r=64)
