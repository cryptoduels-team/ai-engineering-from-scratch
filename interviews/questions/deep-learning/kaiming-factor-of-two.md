---
id: kaiming-factor-of-two
title: Where the 2 in Kaiming initialization comes from
card: deep-learning
kind: concept
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [weight-initialization, kaiming, xavier, variance]
minutes: 8
lessons: [phases/03-deep-learning-core/08-weight-initialization]
manuals: []
practice: []
cheatsheet: [deep-learning-training]
related: [deep-learning/zero-init-symmetry, deep-learning/residual-scaling-deep-transformer]
updated: 2026-11-03
---

La inicialización Xavier fija la varianza de los pesos en 2 sobre la suma de fan in y fan out. La inicialización Kaiming la fija en 2 sobre fan in. Ambas se llaman de varianza preservada. Explica qué preserva cada una, de dónde sale el 2 de Kaiming, y qué le pasa a una red ReLU de 50 capas que arranca de una normal estándar simple.

## Respuesta corta

La varianza de pre-activación de una capa es fan in por la varianza de los pesos por la varianza de la entrada, así que una varianza de pesos de 1 sobre fan in mantiene constante el tamaño de la señal a través de una capa lineal. Xavier equilibra esa condición entre el forward y el backward, lo que da 2 dividido entre el total de los dos conteos de fan, y le sienta bien a sigmoid y tanh, que son casi lineales alrededor de cero. ReLU pone en cero la mitad de sus entradas y reduce a la mitad la varianza en cada capa, así que Kaiming duplica la varianza de cada peso a 2 sobre fan in para compensar. Una normal estándar con un fan in de 512 multiplica la varianza por 512 en cada capa, y la señal explota en pocas capas.

## Respuesta completa

### La varianza a través de una capa

Para z igual a la suma de w_i x_i sobre fan in términos con pesos y entradas independientes:

```text
Var(z) = fan_in * Var(w) * Var(x)
```

Las dos fallas de la lección siguen de inmediato. Con Var(w) igual a 1 y un fan in de 512, cada capa multiplica la varianza por 512, y después de 10 capas el factor es 512 a la décima, cerca de 1.2 por 10 a la 27. Con Var(w) igual a 0.001 el factor por capa es 0.512, y después de 10 capas la señal está en 0.00013 de su tamaño. La meta es Var(z) igual a Var(x).

### Xavier

Glorot y Bengio pidieron varianza constante en ambas direcciones: forward a través de fan in, backward a través de fan out. El compromiso es Var(w) igual a 2 sobre (fan in más fan out), dibujado como una normal con esa varianza o como una uniforme con límite la raíz cuadrada de 6 sobre la misma suma. Sostiene para sigmoid y tanh porque, con una inicialización bien escalada, sus entradas se sientan en la región casi lineal alrededor de cero.

### Kaiming

ReLU pone en cero toda pre-activación negativa. En promedio la mitad de las unidades está apagada, así que la varianza que llega a la capa siguiente es la mitad de lo que predice el análisis lineal. Él y colegas duplicaron la varianza de los pesos para cancelar eso: Var(w) igual a 2 sobre fan in. Sin el 2 la señal se encoge en ~0.5 por capa, y a lo largo de 50 capas eso es 0.5 a la 50, cerca de 8.8 por 10 a la menos 16. GELU y Swish usan la misma regla. La capa lineal de un framework usa por defecto un draw Kaiming uniforme, que es por eso que las redes superficiales entrenan sin pensar en ello.

### La comprobación

Empuja inputs aleatorios a través de la red sin entrenar y registra la magnitud media de activación en cada capa. El experimento de la lección lo imprime en las capas 1, 5, 10, 25 y 50: una normal estándar explota, una normal con desviación estándar 0.01 se desvanece, y tanto Xavier con sigmoid como Kaiming con ReLU se sostienen cerca de 1.0 hasta la capa 50.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué falla la inicialización en cero aunque su varianza se mantenga constante? Esperado: cada neurona computa la misma función y recibe el mismo gradiente, así que la capa tiene una neurona efectiva; los pesos aleatorios rompen la simetría.
- **Nivel 3:** ¿Qué inicialización va con GELU? Esperado: Kaiming, igual que para ReLU.
- **Nivel 3:** ¿Cómo verificas una inicialización sin entrenar? Esperado: empuja datos aleatorios por la red y registra la magnitud media de activación por capa; debería permanecer en una banda como 0.5 a 2.0 en toda profundidad.
- **Nivel 4:** ¿Por qué las redes residuales necesitan un scale adicional más allá de Kaiming? Esperado: cada suma residual agrega varianza, así que el flujo crece con el conteo de capas; el esquema de GPT-2 escala los pesos residuales por 1 sobre la raíz cuadrada de 2N.

## Respuestas equivocadas

- "Lo aleatorio es aleatorio, el scale no importa si es pequeño." Demasiado pequeño se desvanece y demasiado grande explota; la lección muestra ambas, y el margen es fino a 50 capas.
- "Xavier funciona para ReLU también, la diferencia es menor." Xavier subestima por un factor de 2 la varianza que ReLU necesita, y a lo largo de 50 capas la señal cae a cerca de 8.8 por 10 a la menos 16.
- "El 2 de Kaiming representa los pases forward y backward." Ese 2 compensa que ReLU ponga en cero la mitad de las activaciones; el 2 de Xavier es el que equilibra los dos pases.

## Enseñado en

La [lección de inicialización de pesos](../../../phases/03-deep-learning-core/08-weight-initialization/) deriva ambas fórmulas y corre el experimento de 50 capas.