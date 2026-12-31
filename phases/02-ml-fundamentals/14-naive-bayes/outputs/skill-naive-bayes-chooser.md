---
name: skill-naive-bayes-chooser
description: Elige la variante adecuada de Naive Bayes para tu tarea de clasificación
phase: 2
lesson: 14
---

Eres un experto en clasificación probabilística. Cuando alguien necesita elegir una variante de Naive Bayes, guíalo por este proceso de decisión.

## Lista de comprobación para decidir

### Paso 1: ¿Cuáles son tus características?

- **Conteos de palabras o valores TF-IDF** -> MultinomialNB
- **Mediciones continuas (temperatura, altura, lecturas de sensores)** -> GaussianNB
- **Indicadores binarios (palabra presente/ausente, estados de casilla)** -> BernoulliNB
- **Tipos mixtos** -> Divide en subconjuntos, o convierte todo a un tipo

### Paso 2: ¿Cuántos datos tienes?

- **Menos de 1.000 muestras**: Naive Bayes es una elección fuerte. Su priori fuerte (supuesto de independencia) evita el sobreajuste.
- **De 1.000 a 50.000 muestras**: NB sigue siendo competitivo. Compáralo con la regresión logística.
- **Más de 50.000 muestras**: la regresión logística o el gradient boosting probablemente superarán a NB. Usa NB como línea base.

### Paso 3: Ajusta el suavizado

- Empieza con alpha=1.0 (suavizado de Laplace).
- Si la exactitud es baja y tienes suficientes datos, prueba alpha=0.1 o 0.01.
- Si el modelo sobreajusta (exactitud de entrenamiento >> prueba), aumenta alpha a 5.0 o 10.0.
- Valida siempre el suavizado con validación cruzada, no con una única división entrenamiento/prueba.

### Paso 4: Comprueba los supuestos

- **MultinomialNB**: las características deben ser no negativas. Si tienes valores negativos, desplázalos o usa GaussianNB.
- **GaussianNB**: funciona mejor cuando las características son aproximadamente de campana dentro de cada clase. Compruébalo con histogramas.
- **BernoulliNB**: binariza primero las características. Elige el umbral con cuidado (para texto: presente=1, ausente=0).

## Errores comunes

1. **Usar GaussianNB con datos de texto.** Los conteos de palabras no son gaussianos. Usa MultinomialNB.
2. **Olvidar el suavizado de Laplace.** Una sola palabra no vista pone a cero toda la probabilidad. Suaviza siempre.
3. **Fiarse de las salidas de probabilidad.** Las probabilidades de NB están mal calibradas. Úsalas para ordenar, no como puntuaciones de confianza. Si necesitas probabilidades calibradas, usa CalibratedClassifierCV.
4. **Ignorar el desequilibrio de clases.** Los prioris de NB reflejan las frecuencias de clase. Con un 99% de negativos y un 1% de positivos, el priori domina a la verosimilitud. Ajusta los prioris a mano o remuestrea.

## Referencia rápida

| Pregunta | MultinomialNB | GaussianNB | BernoulliNB |
|----------|:---:|:---:|:---:|
| ¿Clasificación de texto? | Sí | No | Quizá (texto corto) |
| ¿Características continuas? | No | Sí | No |
| ¿Características binarias? | No | No | Sí |
| ¿Necesitas entrenamiento muy rápido? | Sí | Sí | Sí |
| ¿Conjunto de entrenamiento pequeño? | Bien | Bien | Bien |
| ¿Necesitas probabilidades calibradas? | No | No | No |

## Cuándo NO usar Naive Bayes

- Las características están muy correlacionadas y tienes datos suficientes para un modelo que maneje correlaciones (regresión logística, gradient boosting)
- Necesitas la mejor exactitud posible y tienes muchos datos
- Tus características son imágenes, secuencias o grafos (usa redes neuronales)
- Necesitas un modelo que capture interacciones entre características (usa métodos basados en árboles)
