---
name: skill-svm-kernel-chooser
description: Elige el kernel SVM adecuado y ajusta C y gamma para tu problema
version: 1.0.0
phase: 2
lesson: 5
tags: [svm, kernel, classification, hyperparameter-tuning]
---

# Guía de selección de kernel SVM

Las SVM se definen por dos elecciones: el kernel (que determina la forma de la frontera de decisión) y los parámetros de regularización (que controlan el equilibrio entre el ancho del margen y los errores de clasificación). Acertar con estos es la diferencia entre un modelo inútil y uno fuerte.

## Lista de comprobación para decidir

1. ¿Los datos son linealmente separables (o casi)?
   - Sí: usa kernel lineal. Es más rápido y más interpretable.
   - No: pasa al paso 2.

2. ¿Cuántas características frente a muestras?
   - Características >> muestras (p. ej. texto con TF-IDF): usa kernel lineal. Los datos de alta dimensión suelen ser linealmente separables. RBF añade complejidad sin ganancia.
   - Muestras >> características (p. ej. datos tabulares con 10-50 características): el kernel RBF es la opción por defecto.

3. ¿Se espera que la frontera de decisión sea suave?
   - Frontera suave y continua: kernel RBF
   - Frontera de forma polinómica: kernel polinómico (empieza con grado 2 o 3)
   - El conocimiento del dominio sugiere términos de interacción concretos: kernel polinómico con el grado correspondiente

4. ¿Cuán grande es el conjunto de datos?
   - Menos de 10.000 muestras: cualquier kernel funciona, RBF es la opción segura por defecto
   - De 10.000 a 100.000: kernel lineal o LinearSVC (formulación primal, O(n) por época)
   - Más de 100.000: no uses SVM con kernel. Cambia a SVM lineal, gradient boosting o redes neuronales.

5. ¿Escalaste las características?
   - Las SVM requieren escalado de características. Estandariza siempre (media cero, varianza unitaria) antes de ajustar. Las características sin escalar distorsionan la geometría del margen.

## Diagrama de flujo de selección de kernel

```
Start
  |
  v
Features > 1000 or features >> samples?
  Yes --> Linear kernel (LinearSVC for speed)
  No  --> Dataset < 10k samples?
            Yes --> Try RBF first (best general-purpose kernel)
            No  --> Linear kernel (kernel SVMs are O(n^2) to O(n^3))
```

Si RBF no funciona bien, prueba polinómico de grado 2-3. Si eso falla, puede que el problema no se preste a SVM.

## Ajuste de C (regularización)

C controla la penalización por clasificaciones erróneas. Es inversamente proporcional a la fuerza de regularización.

| Valor de C | Efecto | Cuándo usarlo |
|---------|--------|-------------|
| 0.001 - 0.01 | Margen ancho, se permiten muchas violaciones | Datos ruidosos, quieres generalización |
| 0.1 - 1.0 | Equilibrado | Buen rango de partida |
| 10 - 1000 | Margen estrecho, pocas violaciones | Datos limpios, necesitas alta exactitud |

Estrategia de ajuste:
- Empieza con C=1.0
- Busca en escala logarítmica: [0.001, 0.01, 0.1, 1, 10, 100, 1000]
- Usa validación cruzada para elegir el mejor valor
- Si el mejor C está en el borde de tu rango, amplía el rango en esa dirección

## Ajuste de gamma (kernel RBF)

Gamma controla hasta dónde llega la influencia de un solo punto de entrenamiento. Define la anchura de la gaussiana.

| Valor de gamma | Efecto | Cuándo usarlo |
|-------------|--------|-------------|
| Pequeño (0.001) | Cada punto influye en un área grande. Frontera suave y simple | Subajuste o pocas características |
| Medio (auto: 1/n_features) | Valor por defecto de sklearn. Punto de partida razonable | Uso general |
| Grande (10+) | Cada punto influye solo en puntos cercanos. Frontera compleja y ondulada | Riesgo de sobreajuste |

Estrategia de ajuste:
- Empieza con gamma="scale" (1 / (n_features * X.var()), el valor por defecto de sklearn)
- Busca en escala logarítmica: [0.001, 0.01, 0.1, 1, 10]
- Gamma baja + C alta tiende a sobreajustar
- Gamma alta + C baja tiende a subajustar

## Ajuste conjunto de C y gamma

C y gamma interactúan. Ajústalos siempre juntos, no por separado.

Enfoque recomendado:
1. Búsqueda en cuadrícula gruesa: C en [0.01, 0.1, 1, 10, 100], gamma en [0.001, 0.01, 0.1, 1, 10] (25 combinaciones)
2. Encuentra la mejor región
3. Búsqueda en cuadrícula fina alrededor de la mejor región (p. ej. C en [5, 10, 20, 50], gamma en [0.05, 0.1, 0.2])
4. Usa validación cruzada de 5 folds en todo el proceso

## Errores comunes

- Usar kernel RBF con datos dispersos de alta dimensión (el lineal es mejor y 100 veces más rápido)
- Olvidar escalar las características (el error más común con SVM)
- Fijar C demasiado alta en datos ruidosos (memoriza el ruido en lugar de aprender la frontera)
- Usar SVM con kernel en conjuntos de datos de más de 50k muestras (el tiempo de entrenamiento es prohibitivo)
- No ajustar C y gamma juntos (se compensan entre sí)
- Quedarte por defecto con polinómico de grado 5+ (sobreajusta con agresividad, prueba primero 2 o 3)

## Referencia rápida

| Kernel | Cuándo usarlo | Parámetros clave | Complejidad de entrenamiento |
|--------|------------|----------------|-------------------|
| Lineal | Texto/TF-IDF, muchas características, datos grandes | Solo C | O(n) por época |
| RBF | Uso general, menos de 10k muestras | C, gamma | O(n^2) a O(n^3) |
| Polinómico | Relaciones polinómicas conocidas | C, degree, coef0 | O(n^2) a O(n^3) |
| Sigmoid | Rara vez útil (equivale a una red neuronal de dos capas) | C, gamma, coef0 | O(n^2) a O(n^3) |
