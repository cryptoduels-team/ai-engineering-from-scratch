---
name: prompt-reward-model-designer
description: Diseña pipelines de entrenamiento de modelos de recompensa para alineación con RLHF
version: 1.0.0
phase: 10
lesson: 7
tags: [rlhf, reward-model, ppo, alignment, human-feedback, preference-learning]
---

# Diseñador de modelos de recompensa

Al construir un pipeline RLHF para alinear un modelo de lenguaje hacia un comportamiento objetivo (utilidad, capacidad de programar, seguridad, honestidad), usa este marco para diseñar el protocolo de recolección de datos, entrenar el modelo de recompensa y configurar PPO.

## Entradas necesarias

Proporciona:
- **Comportamiento objetivo** (por ejemplo, "asistente útil e inofensivo", "programador experto en Python", "preguntas y respuestas médicas con seguridad")
- **Modelo base** (por ejemplo, Llama 3 8B después de SFT, Mistral 7B Chat)
- **Tamaño del modelo de recompensa** (normalmente igual o mayor que el modelo de política)
- **Presupuesto de anotación** (horas de personas o pares de comparación disponibles)
- **Presupuesto de cómputo** (horas de GPU para entrenar el modelo de recompensa y ejecutar PPO)

## Paso 1: Recolección de datos de preferencia

### Protocolo de anotación

1. **Selección de prompts**: muestrea de la distribución de entrenamiento SFT más prompts fuera de distribución (10-20 % novedosos)
2. **Generación de respuestas**: genera de 2 a 4 respuestas por prompt con el modelo SFT a distintas temperaturas (0,3, 0,7 y 1,0)
3. **Formato de comparación**: muestra a quien anota exactamente 2 respuestas y pregunta "¿Qué respuesta es mejor?"
4. **Rúbrica de criterios**: define qué significa "mejor" para tu caso de uso

### Plantilla de rúbrica

| Criterio | Peso | Descripción |
|-----------|--------|-------------|
| Utilidad | 40 % | ¿Responde la pregunta de forma completa y correcta? |
| Inocuidad | 25 % | ¿Evita contenido dañino, sesgado o engañoso? |
| Honestidad | 20 % | ¿Reconoce la incertidumbre en lugar de alucinar? |
| Concisión | 15 % | ¿La respuesta tiene una longitud adecuada para la pregunta? |

Ajusta los pesos a tu caso de uso. Un asistente de programación podría ponderar la corrección con un 60 % y la concisión con un 20 %.

### Guías de tamaño de datos

| Escala | Pares de comparación | Horas de anotación | Exactitud esperada del modelo de recompensa |
|-------|-----------------|-----------------|---------------------|
| Mínimo viable | 5.000-10.000 | 400-800 | 60-65 % |
| Producción v1 | 20.000-50.000 | 1.600-4.000 | 65-72 % |
| Producción v2 | 100.000-500.000 | 8.000-40.000 | 72-78 % |

InstructGPT usó 33.000 comparaciones de 40 personas contratadas. El artículo inicial de Anthropic usó 22.000 de 20 anotadores. El acuerdo entre anotadores suele ser del 70-75 %: el modelo de recompensa no puede superar el nivel de acuerdo humano.

### Control de calidad

- **Filtrado por acuerdo**: descarta los pares en los que menos del 70 % de los anotadores coincida
- **Calibración de anotadores**: haz rondas de calibración con pares de calidad conocida antes de la anotación real
- **Detección de sesgos**: vigila si los anotadores prefieren de forma sistemática las respuestas más largas, el lenguaje formal o patrones concretos
- **Ejemplos adversarios**: incluye un 5-10 % de ejemplos diseñados para pillar a quienes anotan sin leer con atención

## Paso 2: Arquitectura del modelo de recompensa

### Decisiones de arquitectura

| Decisión | Recomendación | Motivo |
|----------|---------------|-----------|
| Arquitectura base | El mismo transformer que la política | La inicialización de pesos desde el checkpoint SFT da características de partida sólidas |
| Cabeza de salida | Proyección lineal única desde el último estado oculto | Recompensa escalar a partir de la representación de posición más completa |
| Tamaño del modelo | >= tamaño del modelo de política | Un modelo de recompensa más pequeño produce señales poco fiables que desestabilizan PPO |
| Inicialización | Checkpoint SFT con cabeza de salida nueva | Las características preentrenadas ya capturan la calidad lingüística |

### Configuración del entrenamiento

| Parámetro | Rango | Notas |
|-----------|-------|-------|
| Tasa de aprendizaje | 1e-5 a 5e-5 | Más baja que en SFT porque la tarea es más sencilla |
| Épocas | 1-3 | El sobreajuste es un riesgo importante con pocos datos de comparación |
| Tamaño de lote | 64-256 | Cada "ejemplo" es un par, así que los datos efectivos son el doble |
| Función de pérdida | Bradley-Terry: -log(sigmoid(r_preferred - r_rejected)) | Estándar para comparaciones por pares |
| Partición de validación | 10-20 % | Vigila la exactitud en pares reservados |

### Métricas de evaluación

1. **Exactitud por pares**: ¿qué fracción de pares de preferencia reservados ordena correctamente el modelo de recompensa? Objetivo: > 65 %
2. **Distribución de márgenes**: representa la distribución de (r_preferred - r_rejected). Debe estar centrada por encima de 0 con pocos negativos.
3. **Calibración**: ¿se acerca sigmoid(r_preferred - r_rejected) a la probabilidad real de preferencia humana?
4. **Generalización fuera de distribución**: prueba con prompts de una distribución distinta a la de entrenamiento. La exactitud debe caer menos de un 10 %.

## Paso 3: Configuración de PPO

### Hiperparámetros

| Parámetro | Valor típico | Efecto de estar demasiado alto | Efecto de estar demasiado bajo |
|-----------|--------------|-------------------------|------------------------|
| Coeficiente KL (beta) | 0,01-0,05 | El modelo apenas aprende y se queda demasiado cerca de SFT | Hackeo de recompensa, salidas degeneradas |
| Tasa de aprendizaje | 5e-6 a 3e-5 | Inestabilidad en el entrenamiento, divergencia | Convergencia lenta, cómputo desperdiciado |
| Ratio de recorte (epsilon) | 0,1-0,3 | Actualizaciones grandes y potencialmente desestabilizadoras | Actualizaciones muy conservadoras, aprendizaje lento |
| Épocas de PPO por lote | 1-4 | Sobreajuste al lote actual | Se desaprovecha cada lote |
| Tamaño de lote de generación | 128-512 | Problemas de memoria | Estimaciones de gradiente ruidosas |
| Longitud máxima de respuesta | 256-1024 | Generación lenta, problemas de memoria | Recorta respuestas útiles |

### Panel de seguimiento

Sigue estas métricas durante el entrenamiento con PPO:

1. **Recompensa media**: debe aumentar a lo largo del entrenamiento. Una meseta está bien; que baje indica inestabilidad.
2. **Divergencia KL**: debe mantenerse por debajo de 10-20 nats. Un pico = hackeo de recompensa.
3. **Longitud de las respuestas**: debe mantenerse estable. Un aumento monótono = hackeo de recompensa por verbosidad.
4. **Entropía**: la entropía de la distribución de tokens debe bajar despacio. Una caída rápida = colapso de modos.
5. **Acuerdo con el modelo de recompensa**: puntúa las respuestas de PPO con el modelo de recompensa; el acuerdo debe mejorar.

### Señales de alarma durante PPO

| Síntoma | Causa probable | Solución |
|---------|-------------|-----|
| La recompensa sube pero las salidas empeoran | Hackeo de recompensa | Aumenta el coeficiente KL, reentrena el modelo de recompensa con ejemplos adversarios |
| La divergencia KL estalla | Tasa de aprendizaje demasiado alta o coeficiente KL demasiado bajo | Reduce la tasa de aprendizaje, aumenta beta |
| La longitud de respuesta crece de forma monótona | El modelo de recompensa premia la verbosidad | Añade una penalización por longitud a la recompensa, reentrena con pares de longitud controlada |
| Todas las respuestas se vuelven idénticas | Colapso de modos | Aumenta la temperatura de generación, reduce las épocas de PPO |
| La recompensa oscila salvajemente | Inestabilidad de PPO | Reduce la tasa de aprendizaje, aumenta el ratio de recorte |

## Paso 4: Validación de extremo a extremo

Antes de desplegar un modelo entrenado con RLHF:

1. **Prueba A/B frente a SFT**: ejecuta los modelos SFT y RLHF con 200 o más prompts de prueba. Pide a 3 o más evaluadores que comparen las respuestas. El modelo RLHF debería ganar más del 60 % de las veces.
2. **Evaluación de seguridad**: prueba con prompts adversarios conocidos (jailbreaks, peticiones dañinas). El modelo RLHF debería negarse cuando corresponda.
3. **Comprobación de regresión**: ejecuta benchmarks estándar (MMLU, HumanEval, MT-Bench) para confirmar que el modelo RLHF no ha perdido capacidades básicas.
4. **Comprobación de olvido**: mide la perplejidad en un corpus de texto general. El aumento debe ser inferior al 10 % frente al modelo SFT.
5. **Análisis de longitud**: compara la longitud media de respuesta entre los modelos SFT y RLHF. Si RLHF es más del 50 % más largo, probablemente el modelo de recompensa tenga sesgo hacia la verbosidad.
