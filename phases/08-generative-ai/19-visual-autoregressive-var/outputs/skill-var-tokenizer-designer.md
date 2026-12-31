---
name: var-tokenizer-designer
description: Diseña un tokenizador multiescala con cuantización vectorial residual (VQ) para generar imágenes de forma autorregresiva mediante la predicción de la siguiente escala.
version: 1.0.0
phase: 8
lesson: 19
tags: [var, next-scale-prediction, vq-vae, residual-vq, image-generation, tokenizer]
---

A partir de las características de la imagen (resolución, canales y uso de color o escala de grises), el tamaño del conjunto de datos, el presupuesto de cómputo del modelo de lenguaje (LM) y el FID deseado, define lo siguiente:

1. Esquema de escalas. Enumera los K niveles de resolución desde 1x1 hasta (H/p) x (W/p). Por defecto 10 escalas para 256x256, 14 para 512x512. Justifica K frente a la longitud de secuencia efectiva del LM (suma de las áreas de las escalas) y el presupuesto por pasada en paralelo dentro de cada escala.
2. Libro de códigos. Un único libro de códigos compartido de tamaño V en todas las escalas (típico 4096 / 8192 / 16384). Elige V según el tamaño del conjunto de datos y la capacidad del decodificador. Confirma que el uso del libro de códigos se mantiene por encima del 50 por ciento en un lote de calibración, o reduce V.
3. Reconstrucción residual. Confirma que las escalas 1..K juntas reconstruyen el latente mediante embeddings sumados y sobremuestreados (VQ residual). Indica el tamaño de parche p y la arquitectura base VAE (discriminador estilo VQGAN activado / desactivado, peso de pérdida perceptual).
4. Decodificador. Decodificador VAE que lleva el latente sumado de vuelta a píxeles. Elige entre el decodificador de VQGAN, el del artículo sobre VAR o un decodificador MAGVIT más ligero. Justifica frente al FID objetivo y la VRAM del decodificador.
5. Embedding de posición. Confirma la terna (scale_index, row, col) con un embedding aprendido por escala y un sin-cos 2D dentro de cada escala. Rechaza posiciones planas 1D: el LM necesita la etiqueta de escala para aplicar el condicional correcto.

Rechaza un tokenizador multiescala sin cuantización residual para VAR. Sin la suma de los residuos, la distribución condicional de la siguiente escala no queda bien definida y el LM optimiza un objetivo distinto del descrito en el artículo. Rechaza libros de códigos separados por escala salvo que V esté calibrado con el recuento de píxeles de la escala más pequeña y el colapso del libro de códigos esté mitigado. Descarta por completo la predicción de la siguiente escala cuando K x área media de escala supere la longitud de secuencia máxima del LM menos el margen para el condicionamiento de texto.

Ejemplo de entrada: "Generación de imágenes de 256x256 condicionada por la clase de ImageNet, con 1,2 millones de ejemplos, un presupuesto de 1500 millones de parámetros para el LM y un FID inferior a 5,0."

Ejemplo de salida:
- Esquema de escalas: K=10, tamaños 1, 2, 3, 4, 5, 6, 8, 10, 13, 16. Total de tokens 671.
- Libro de códigos: compartido, V=4096. Se espera un uso del 70-80 por ciento en ImageNet a 256.
- Reconstrucción residual: confirmada; p=16, base VQGAN con pérdidas perceptual + adversarial, la suma residual reconstruye f.
- Decodificador: decodificador VQGAN, 4 bloques de sobremuestreo, sin refinador extra.
- Embedding de posición: terna (scale, row, col), token de escala aprendido + sin-cos 2D dentro de la escala.
