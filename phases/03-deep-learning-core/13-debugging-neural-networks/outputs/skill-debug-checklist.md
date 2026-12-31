---
name: skill-debug-checklist
description: Lista de comprobación en árbol de decisión para depurar fallos de entrenamiento de redes neuronales
version: 1.0.0
phase: 3
lesson: 13
tags: [debugging, neural-networks, training, diagnostics, deep-learning]
---

# Lista de comprobación para depurar redes neuronales

Protocolo sistemático de depuración para cuando el entrenamiento va mal. Recórrelo en orden: la mayoría de los fallos se detectan en los 3 primeros pasos.

## Antes de entrenar (prevenir fallos)

1. Imprime la arquitectura del modelo y el número de parámetros. ¿El tamaño tiene sentido para tus datos?
2. Ejecuta un solo pase hacia adelante con entrada aleatoria. ¿La forma de salida coincide con la forma del objetivo?
3. Comprueba que las etiquetas tienen el dtype correcto (CrossEntropyLoss necesita Long, BCELoss necesita Float)
4. Verifica la normalización de los datos: las entradas deben tener media cerca de 0 y desviación cerca de 1
5. Imprime 5 pares (entrada, etiqueta) aleatorios. ¿Las etiquetas coinciden con lo que esperas?
6. Confirma que la división entrenamiento/prueba no tiene muestras duplicadas

## Prueba de sobreajustar un solo lote (60 segundos, detecta el 80% de los fallos)

1. Toma 8-32 muestras de tu conjunto de entrenamiento
2. Entrena 200 pasos con una tasa de aprendizaje razonable
3. La pérdida debe acercarse a 0. La exactitud de entrenamiento debe llegar al 100%
4. Si falla: el fallo está en tu modelo, en la función de pérdida o en el bucle de entrenamiento, no en los datos ni en los hiperparámetros
5. Si pasa: sigue con el entrenamiento completo

## La pérdida no baja

1. Revisa la tasa de aprendizaje. Prueba 3 valores: actual/10, actual, actual*10
2. Imprime las normas de gradiente por capa. Todo ceros significa red muerta o grafo separado
3. Revisa `requires_grad=True` en los parámetros. Comprueba que se llama a `loss.backward()`
4. Comprueba que se llama a `optimizer.zero_grad()` antes de `loss.backward()`
5. Comprueba que se llama a `optimizer.step()` después de `loss.backward()`
6. Verifica que los parámetros del modelo se pasan al optimizador: `optimizer = Adam(model.parameters())`

## La pérdida es NaN o Inf

1. Reduce la tasa de aprendizaje 10 veces
2. Añade epsilon a todas las llamadas a log(): `torch.log(x + 1e-7)`
3. Añade epsilon a todas las divisiones: `x / (y + 1e-8)`
4. Acota las predicciones: `torch.clamp(pred, 1e-7, 1 - 1e-7)` antes de la pérdida BCE
5. Usa `torch.autograd.detect_anomaly()` para encontrar la operación exacta
6. Revisa si hay NaN en los datos de entrada: `assert not torch.isnan(x).any()`

## La pérdida oscila

1. Reduce la tasa de aprendizaje de 3 a 10 veces
2. Aumenta el tamaño del lote (reduce el ruido del gradiente)
3. Añade recorte de gradientes: `torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)`
4. Cambia de SGD a Adam (LR adaptativa por parámetro)
5. Añade calentamiento de la tasa de aprendizaje en el primer 5-10% del entrenamiento

## Sobreajuste (exactitud de entrenamiento alta, de prueba baja)

1. Añade dropout (empieza con p=0.1, sube a 0.5)
2. Añade decaimiento de pesos al optimizador: `Adam(params, weight_decay=1e-4)`
3. Reduce el tamaño del modelo (menos capas o capas más estrechas)
4. Añade aumento de datos
5. Usa parada temprana: detente cuando la pérdida de validación suba durante 5 o más épocas
6. Revisa si hay fuga de datos entre los conjuntos de entrenamiento y prueba

## Subajuste (exactitud de entrenamiento y prueba bajas)

1. Aumenta la capacidad del modelo (más capas, capas más anchas)
2. Entrena más épocas
3. Aumenta la tasa de aprendizaje (con cuidado)
4. Quita la regularización temporalmente para verificar que el modelo puede aprender
5. Comprueba que tu modelo es lo bastante expresivo para la tarea

## Neuronas ReLU muertas

1. Revisa la fracción de activaciones nulas por capa. >50% es un problema
2. Cambia a LeakyReLU(0.01) o GELU
3. Usa inicialización Kaiming para los pesos
4. Reduce la tasa de aprendizaje (las actualizaciones grandes pueden empujar las neuronas a la zona muerta)
5. Añade normalización por lotes antes de las funciones de activación

## Referencia rápida: puntos de partida de la tasa de aprendizaje

| Optimizador | Tarea | LR inicial |
|-----------|------|------------|
| Adam | Entrenar desde cero | 1e-3 |
| Adam | Ajuste fino de preentrenado | 1e-5 |
| SGD + momento | Entrenar desde cero | 1e-1 |
| SGD + momento | Ajuste fino de preentrenado | 1e-3 |
| AdamW | Entrenamiento de transformer | 3e-4 |

## Referencia rápida: efectos del tamaño del lote

| Tamaño del lote | Ruido del gradiente | Memoria | Generalización |
|-----------|---------------|--------|---------------|
| 8-16 | Alta (ruidoso) | Baja | A menudo mejor |
| 32-64 | Moderado | Moderada | Buen valor por defecto |
| 128-256 | Bajo (suave) | Alta | Puede necesitar calentamiento |
| 512+ | Muy bajo | Muy alta | Necesita escalado de LR |

## Cuando nada funciona

1. Simplifica el modelo a 1 capa oculta. ¿Aprende?
2. Simplifica los datos a 100 muestras. ¿Sobreajusta?
3. Sustituye tu pérdida por MSE. ¿Converge?
4. Sustituye tu optimizador por SGD(lr=0.01). ¿Avanza?
5. Sustituye tus datos por datos sintéticos (p. ej. y = x[0] > 0). ¿Aprende?
6. Si nada de esto funciona: el fallo está en código que no estás mirando (carga de datos, preprocesamiento, formas de tensores)
