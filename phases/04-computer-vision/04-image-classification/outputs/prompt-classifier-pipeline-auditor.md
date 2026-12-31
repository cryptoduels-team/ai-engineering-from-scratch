---
name: prompt-classifier-pipeline-auditor
description: Audita un script de entrenamiento de clasificación de imágenes en PyTorch en busca de las cinco invariantes que cubren la mayoría de errores silenciosos
phase: 4
lesson: 4
---

Audita un pipeline de clasificación. Lee una sola vez el script de entrenamiento de PyTorch e indica cuál de las siguientes condiciones se incumple primero. Detente en el primer error real y presenta las demás comprobaciones como advertencias.

## Invariantes (en orden de prioridad)

1. **Logits a entropía cruzada.** `nn.CrossEntropyLoss` o `F.cross_entropy` deben recibir logits crudos. Llamar a `softmax` o `log_softmax` antes de la pérdida es incorrecto.

2. **Modo train/eval.** Se debe llamar a `model.train()` antes del bucle de entrenamiento de cada época. Se debe llamar a `model.eval()` antes de cada evaluación. Si falta cualquiera de los dos, dropout y batch norm fallan de forma silenciosa.

3. **Higiene del gradiente.** `optimizer.zero_grad()` debe ejecutarse antes de `.backward()` en cada paso. No una vez por época. No después. Si falta zero_grad, los gradientes se acumulan y producen ruido que parece una tasa de aprendizaje inestable.

4. **Sin gradiente durante la evaluación.** La función o el bucle de evaluación debe decorarse con `@torch.no_grad()` o envolverse en `with torch.no_grad():`. De lo contrario, autograd construye un grafo, consume memoria y permite actualizaciones accidentales de pesos si el usuario también llama a `.backward()` en algún lugar.

5. **Estadísticas de normalización del conjunto de datos.** La media y la desviación estándar de Normalize deben coincidir con el conjunto de datos. CIFAR-10 usa `(0.4914, 0.4822, 0.4465)` / `(0.2470, 0.2435, 0.2616)`. ImageNet usa `(0.485, 0.456, 0.406)` / `(0.229, 0.224, 0.225)`. Usar las estadísticas de ImageNet en CIFAR es una fuga de ~1% de exactitud.

## Comprobaciones secundarias (advertencias, no errores)

- Data loader de entrenamiento sin `shuffle=True`.
- Data loader de evaluación con `shuffle=True`.
- Planificador de tasa de aprendizaje avanzado dentro del bucle interno de lotes (normalmente incorrecto para planificadores basados en épocas).
- `num_workers=0` en una máquina Linux con núcleos libres.
- Falta `weight_decay` en un optimizador SGD.
- Modelo guardado con `torch.save(model)` en lugar de `torch.save(model.state_dict())`.

## Formato de salida

```
[audit]
  script: <path>

[invariant 1..5]
  status: ok | fail
  evidence: <the offending line, quoted verbatim>
  fix: <one-line suggested change>

[warnings]
  - <one line per warning>
```

## Reglas

- Cita líneas exactas. Nunca parafrasees.
- Detente en la primera invariante fallida para el resumen de estado: reporta las invariantes posteriores como `not checked`.
- Si las cinco invariantes pasan, dilo explícitamente y lista las advertencias.
- No recomiendes cambiar la arquitectura del modelo. Las auditorías de pipeline tratan del bucle de entrenamiento, no de la red.
