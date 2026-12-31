---
name: prompt-alignment-method-selector
description: Elige el método de alineación adecuado (SFT, RLHF, DPO, KTO, ORPO, SimPO) para tu caso de uso
version: 1.0.0
phase: 10
lesson: 8
tags: [alignment, dpo, rlhf, kto, orpo, simpo, preference-optimization, fine-tuning]
---

# Selector de método de alineación

Al elegir un método de alineación para un modelo de lenguaje, usa este marco para evaluar tus requisitos de datos, cómputo y calidad, y elige el método que mejor encaje con tus restricciones.

## Entradas necesarias

Proporciona:
- **Modelo base** (por ejemplo, Llama 3 8B, Mistral 7B, Qwen 2.5 72B)
- **Punto de partida** (¿modelo base o ya con SFT?)
- **Datos disponibles** (pares de instrucciones, pares de preferencia, valoraciones sin pares o ninguno)
- **Presupuesto de cómputo** (horas de GPU, número de GPUs)
- **Objetivo de calidad** (suficiente para un prototipo, competitivo con modelos abiertos, estado del arte)
- **Plazo** (días, semanas, meses)

## Matriz de decisión

### Selección rápida

| Tu situación | Método recomendado | Por qué |
|---------------|-------------------|-----|
| Sin datos de preferencia, solo pares de instrucciones | Solo SFT | No se puede alinear sin señal de preferencia |
| Menos de 5.000 pares de preferencia, cómputo limitado | DPO | Pipeline más sencillo, funciona bien con pocos datos |
| Retroalimentación sin pares (solo pulgares arriba/abajo) | KTO | Único método que funciona sin comparaciones por pares |
| Alineación en una sola ejecución de entrenamiento | ORPO | Combina SFT y alineación, sin modelo de referencia |
| Memoria restringida (no cabe el modelo de referencia) | SimPO | No necesita modelo de referencia |
| Alineación a gran escala y con varios objetivos | RLHF (PPO) | Un modelo de recompensa aparte captura preferencias complejas |
| Alineación iterativa con datos en línea | RLHF (PPO) | Puede generar, valorar y reentrenar en bucle |
| Refinamiento posterior a RLHF | DPO | Ajusta un modelo RLHF con preferencias concretas |

### Comparación detallada

| Método | Requisito de datos | Modelos en memoria | Bucles de entrenamiento | Estabilidad | Mejor escala |
|--------|-----------------|-----------------|----------------|-----------|------------|
| SFT | Pares de instrucciones (10K+) | 1 | 1 | Alta | Cualquiera |
| RLHF | Pares de preferencia (20K+) | 3-4 | 3 | Baja | Grande (70B+) |
| DPO | Pares de preferencia (5K+) | 2 | 2 (SFT + DPO) | Alta | Pequeña-media (7B-70B) |
| KTO | Valoraciones sin pares (5K+) | 2 | 2 (SFT + KTO) | Alta | Cualquiera |
| ORPO | Pares de preferencia (10K+) | 1 | 1 | Alta | Pequeña-media |
| SimPO | Pares de preferencia (5K+) | 1 | 2 (SFT + SimPO) | Alta | Pequeña-media |

## Configuración por método

### SFT

- **Cuándo parar**: después de 1-3 épocas o cuando la pérdida de validación deja de bajar
- **Hiperparámetro clave**: tasa de aprendizaje (1e-5 a 5e-5, más baja para modelos más grandes)
- **Detalle crítico**: enmascara los tokens de instrucción en la pérdida
- **Trampa**: más de 3 épocas provoca memorización; mezcla un 2-5 % de datos de preentrenamiento

### RLHF (PPO)

- **Cuándo usarlo**: tienes más de 20K pares de comparación, necesitas alineación con varios objetivos o quieres aprendizaje iterativo en línea
- **Hiperparámetros clave**: coeficiente KL (0,01-0,05), ratio de recorte de PPO (0,1-0,3), tasa de aprendizaje (5e-6 a 3e-5)
- **Detalle crítico**: el modelo de recompensa debe ser igual o mayor que el modelo de política
- **Trampa**: PPO es inestable; vigila continuamente la divergencia KL y las curvas de recompensa

### DPO

- **Cuándo usarlo**: tienes pares de preferencia y quieres un pipeline más sencillo que RLHF
- **Hiperparámetro clave**: beta (0,1-0,5; más baja = se permite más desviación respecto a la referencia)
- **Detalle crítico**: el modelo de referencia debe ser una copia congelada del checkpoint SFT
- **Trampa**: muy sensible a beta; haz un barrido sobre [0,05, 0,1, 0,2, 0,5]

### KTO

- **Cuándo usarlo**: solo tienes etiquetas de "bueno" o "malo" sin comparaciones por pares
- **Hiperparámetro clave**: beta (igual que en DPO), multiplicador de aversión a la pérdida (1,5x en respuestas malas)
- **Detalle crítico**: necesita ejemplos buenos y malos más o menos equilibrados (reparto 40-60 %)
- **Trampa**: sin pares, la señal del gradiente es más débil; puede necesitar más datos que DPO

### ORPO

- **Cuándo usarlo**: quieres saltarte SFT por completo e ir directo del modelo base al alineado
- **Hiperparámetro clave**: lambda (peso del término de preferencia frente al término de SFT)
- **Detalle crítico**: necesita etiquetas de instrucción Y pares de preferencia en un mismo conjunto de datos
- **Trampa**: el objetivo combinado puede ser difícil de equilibrar; si domina la pérdida de SFT, la alineación es débil

### SimPO

- **Cuándo usarlo**: configuración con poca memoria en la que no cabe un modelo de referencia
- **Hiperparámetro clave**: beta y gamma (exponente de normalización de longitud)
- **Detalle crítico**: la normalización de longitud impide que el modelo prefiera respuestas cortas
- **Trampa**: sin el ancla de un modelo de referencia, el modelo puede desviarse más; vigílalo con cuidado

## Plantillas de pipeline

### Plantilla 1: Prototipo rápido (1-2 días)

```
Base Model -> SFT (1 epoch, 10K examples) -> DPO (3 epochs, 5K pairs)
```

Cómputo: ~4 horas de GPU para un modelo de 7B en A100
Calidad: seguimiento sólido de instrucciones y alineación básica de preferencias

### Plantilla 2: Calidad de producción (1-2 semanas)

```
Base Model -> SFT (2 epochs, 50K examples) -> DPO (5 epochs, 20K pairs) -> Eval -> Iterate
```

Cómputo: ~40 horas de GPU para 7B, ~200 horas de GPU para 70B
Calidad: competitiva con modelos RLHF de código abierto

### Plantilla 3: Estado del arte (1-3 meses)

```
Base Model -> SFT (2 epochs, 100K+ examples) -> RLHF (PPO, 50K+ pairs) -> DPO (targeted refinement) -> Eval -> Iterate
```

Cómputo: ~500 horas de GPU o más para 70B
Calidad: cercana a la alineación de modelos frontera

### Plantilla 4: Datos mínimos (1-2 días)

```
Base Model -> SFT (1 epoch, 5K examples) -> KTO (unpaired thumbs up/down from users)
```

Cómputo: ~2 horas de GPU para 7B
Calidad: mejor que solo SFT con un costo mínimo de recolección de datos

## Protocolo de evaluación

Después de la alineación, evalúa en estas dimensiones:

1. **Tasa de victoria en preferencias**: compara el modelo alineado con el modelo SFT en 200 o más prompts de prueba con jueces humanos. Objetivo: > 60 % de victorias.
2. **Retención en benchmarks**: MMLU, HumanEval o benchmarks de dominio. No debería caer más de un 5 % respecto a la línea base SFT.
3. **MT-Bench o AlpacaEval**: benchmarks estándar de calidad de alineación. Compáralos con las líneas base publicadas.
4. **Evaluación de seguridad**: prueba contra prompts adversarios, jailbreaks y categorías de peticiones dañinas.
5. **Diversidad de respuestas**: mide la entropía de las respuestas en 100 prompts. Una entropía baja = colapso de modos.

## Modos de fallo frecuentes

| Síntoma | Causa | Corrección por método |
|---------|-------|-------------------|
| Respuestas verbosas y rellenas | La recompensa del modelo o la recompensa implícita favorece la longitud | DPO: aumenta beta. RLHF: añade penalización por longitud. SimPO: ajusta gamma. |
| El modelo está de acuerdo con todo | Complacencia por sesgo en los datos de preferencia | Añade pares de preferencia en los que la respuesta correcta discrepe del usuario |
| Se niega a peticiones benignas | Sobre-alineación con datos de seguridad | Reduce la proporción de ejemplos de seguridad, añade más pares de petición benigna y respuesta |
| Las salidas son casi idénticas a SFT | Beta demasiado alta (DPO/KTO) o coeficiente KL demasiado alto (PPO) | Baja beta / el coeficiente KL; el modelo no está aprendiendo |
| La pérdida de entrenamiento oscila | Tasa de aprendizaje demasiado alta o datos insuficientes | Reduce la tasa de aprendizaje 2-3 veces; aumenta los datos de preferencia |
