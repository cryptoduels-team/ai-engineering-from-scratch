---
id: gradient-check-step-size
title: A gradient check that fails for the wrong reason
card: math-classical-ml
kind: debug
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [gradient-checking, finite-differences, numerical-stability, autodiff]
minutes: 12
lessons: [phases/01-math-foundations/13-numerical-stability, phases/01-math-foundations/05-chain-rule-and-autodiff]
manuals: []
practice: [mlp-backprop]
cheatsheet: [information-numerics]
related: [math-classical-ml/grad-accumulate-plus-equals, math-classical-ml/variance-of-large-numbers]
updated: 2026-11-03
---

Agregas una capa nueva a una red desde cero y corres una comprobación de gradiente. El error relativo entre el gradiente analítico y el numérico es de unos 1e-3 para un peso. Un compañero dice que el backward pass tiene un bug. Antes de estar de acuerdo, ¿cómo decides si la falla está en el backward pass o en la propia comprobación?

## Respuesta corta

Un error relativo cerca de 1e-3 está en la banda de advertencia, así que primero haz confiable la comprobación. Usa la diferencia bilateral, fija el paso en el rango de 1e-5 a 1e-7, corre la comprobación en float64, y computa el error relativo con el max de ambas magnitudes en el denominador. Si el error se queda cerca de 1e-3 o crece bajo esas condiciones, el backward pass está mal; si baja de 1e-5, la falla era de la comprobación.

## Respuesta completa

### Qué computa la comprobación

El gradiente numérico para un peso es la diferencia centrada: la pérdida en el peso más h, menos la pérdida en el peso menos h, dividida entre 2h. Su error de truncamiento se achica con h al cuadrado, mientras que la diferencia unilateral solo se achica con h. El error relativo lo compara con el valor analítico:

```text
rel_error = |analytical - numerical| / max(|analytical|, |numerical|, 1e-8)
```

Los umbrales de la lección: por debajo de 1e-7 es un match limpio, por debajo de 1e-5 es aceptable, por encima de 1e-3 apunta a un bug, y por encima de 1 significa que el gradiente está mal.

### Formas en que la comprobación miente

1. **Paso demasiado grande.** La diferencia mide la pendiente de una cuerda, no de la tangente. Achica h.
2. **Paso demasiado pequeño.** Las dos losses son casi iguales, y su resta sufre cancelación catastrófica: la diferencia verdadera está por debajo del ruido de redondeo, y el ruido se vuelve los dígitos principales. En float32 esto pasa temprano, así que corre la comprobación en float64 y mantén h entre 1e-5 y 1e-7.
3. **Un quiebre en el punto de prueba.** Una ReLU o un max no tiene derivada en cero, y un paso que cruza el quiebre mide dos pendientes distintas. Comprueba en puntos lejos del quiebre, o en entradas donde se conoce el lado activo.
4. **Partes estocásticas.** Dropout o un orden aleatorio de datos entre las dos evaluaciones de la pérdida cambia la pérdida por una razón distinta de h. Fija la semilla y corre en modo de evaluación.
5. **Un denominador equivocado.** Dividir solo por el valor analítico explota cuando está cerca de cero. Usa el max de ambas magnitudes con un piso.

### Luego mira el backward pass

Con una comprobación confiable, un 1e-3 estable es un bug. Revisa un grupo de parámetros a la vez para encontrar la capa, y compara la derivada local de cada operación con su fórmula. El motor de la lección de autodiff compara cada operación nueva contra una diferencia finita como parte de agregarla, que es el hábito que previene esta situación.

## Seguimientos

- **Nivel 3:** ¿Por qué se prefiere la fórmula bilateral sobre la unilateral? Esperado: su error cae con h al cuadrado en vez de con h, así que un h moderado da una estimación cercana sin cancelación.
- **Nivel 3:** ¿Por qué no correr la comprobación en cada paso del entrenamiento de producción? Esperado: necesita dos forward passes por cada parámetro, así que es demasiado lenta; pertenece a los tests unitarios y al debugging.
- **Nivel 4:** El error es diminuto para la mayoría de los pesos y grande para unos cuantos en una capa. ¿Qué dice ese patrón? Esperado: el backward pass de la capa está bien en general y mal en un camino, como un input compartido cuyas contribuciones fueron sobrescritas en vez de sumadas, o un quiebre en esos pesos.
- **Nivel 4:** ¿Cómo compruebas una capa que contiene una máscara aleatoria? Esperado: fija la semilla para que ambas evaluaciones de la pérdida usen la misma máscara, o corre la comprobación en modo de evaluación donde la máscara está apagada.

## Respuestas incorrectas

- "Haz h lo más pequeño posible para la derivada más exacta." Por debajo de la escala de redondeo la resta se cancela y el resultado es ruido. Hay un piso para h, alrededor de 1e-7 en float64.
- "Un error relativo de 1e-3 está lo suficientemente cerca, envíalo." La lección pone 1e-3 en la frontera del bug. Un error estable ahí significa un gradiente equivocado que frenará o romperá el entrenamiento.
- "Usa la diferencia absoluta en vez de una relativa." Un gradiente grande y uno diminuto necesitan tolerancias distintas. El error relativo con un denominador con piso maneja ambos.

## Enseñado en

La [lección de estabilidad numérica](../../../phases/01-math-foundations/13-numerical-stability/) da la diferencia centrada, el error relativo y sus umbrales, y la [lección de regla de la cadena y autodiff](../../../phases/01-math-foundations/05-chain-rule-and-autodiff/) integra la comprobación en el motor.