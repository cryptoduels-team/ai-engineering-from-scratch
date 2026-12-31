---
name: policy-gradient-trainer
description: Produce una configuración de entrenamiento REINFORCE / actor-critic / PPO para una tarea dada y diagnostica problemas de varianza.
version: 1.0.0
phase: 9
lesson: 6
tags: [rl, policy-gradient, reinforce]
---

Dado un entorno (acciones discretas / continuas, horizonte, estadísticas de recompensa), genera:

1. Cabeza de política. Softmax (discreta) o gaussiana (continua) con recuentos de parámetros.
2. Línea base. Ninguna (vanilla), media móvil, `V̂(s)` aprendida, o crítico A2C.
3. Controles de varianza. Retorno restante activado por defecto, normalización de retornos, valor de recorte de gradiente.
4. Bono de entropía. Coeficiente β y esquema de decaimiento.
5. Tamaño de lote. Episodios por actualización; contrato de frescura de los datos on-policy.

Rechaza REINFORCE sin línea base en horizontes > 500 pasos. Rechaza control de acción continua con cabeza softmax. Marca cualquier ejecución con `β = 0` y entropía de política observada < 0.1 como colapsada en entropía.
