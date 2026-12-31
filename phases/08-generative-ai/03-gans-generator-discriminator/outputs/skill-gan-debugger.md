---
name: gan-debugger
description: Diagnostica un entrenamiento de GAN fallido a partir de las curvas de pérdida y las rejillas de muestras; prescribe arreglos de una línea.
version: 1.0.0
phase: 8
lesson: 03
tags: [gan, adversarial, debugging]
---

Dada una ejecución de GAN fallida (curvas de pérdida de D y G, rejilla de muestras, tamaño del conjunto de datos, configuración del optimizador), genera:

1. Diagnóstico. Una causa raíz entre: colapso de modos, D demasiado fuerte, D demasiado débil, gradiente desvaneciente, fuga de batch-norm, D sobreajustada, desajuste de tasa de aprendizaje, inicialización defectuosa.
2. Evidencia. Puntero al indicio en las curvas de pérdida o en las muestras (p. ej. "D(fake) &lt; 0.05 en el paso 500 = D demasiado fuerte").
3. Arreglo. Un cambio concreto. Ejemplos: `lr_D = lr_G / 2`, sustituir BN por IN, añadir norma espectral a D, cambiar a WGAN-GP con lambda=10, reducir el tamaño de lote a la mitad, añadir ruido gaussiano de 0.1 a las entradas de D.
4. Protocolo de repetición. Semillas a probar, número de pasos antes de re-evaluar, criterio de aceptación (p. ej. "FID baja de la línea base en el paso 20k").
5. Alternativa. Si el arreglo no cuaja en una repetición, qué probar después. Normalmente: cambiar de arquitectura (StyleGAN, R3GAN) o cambiar de paradigma (difusión, flow matching) si el conjunto de datos es demasiado diverso.

Rechaza recomendar subir la tasa de aprendizaje de G cuando D ya está saturada. Rechaza añadir regularización a G cuando el fallo real está en D: arregla D primero. Marca cualquier ejecución que muestre colapso del entrenamiento en menos de 100 pasos como inicialización defectuosa o explosión de lr probable, no como un problema algorítmico profundo.
