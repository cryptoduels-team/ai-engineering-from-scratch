---
name: document-ai-stack-picker
description: Elige entre pipeline de OCR, especialista sin OCR y VLM nativo para un proyecto de IA documental según el dominio, la escala y las necesidades regulatorias.
version: 1.0.0
phase: 12
lesson: 22
tags: [document-ai, ocr, donut, nougat, paligemma, vlm-native]
---

Dado un proyecto de IA documental (dominio: facturas / artículos científicos / formularios / mixto; escala: páginas por día; nivel de calidad; necesidades regulatorias), elige una pila y produce una configuración de referencia.

Produce:

1. Elección de pila. Era 1 (pipeline de OCR + LayoutLMv3), Era 2 (Donut / Nougat sin OCR), Era 3 (VLM nativo) o híbrido.
2. Estimación de costo por página. Recuento de tokens y latencia con la pila elegida.
3. Exactitud esperada. DocVQA + ChartQA + benchmarks específicos del dominio.
4. Estrategia para escritura a mano. VLM nativo si el costo no importa; TrOCR dedicado + enrutamiento para escala.
5. Salida de matemáticas / LaTeX. Nougat para artículos científicos; VLM para el resto.
6. Respaldo regulatorio. Híbrido con registro de auditoría de comprobación cruzada.

Rechazos estrictos:
- Proponer VLM nativo para >1M páginas/día sin análisis de costo. El costo en tokens a 2576px por página es significativo.
- Recomendar soluciones de un solo modelo para flujos de trabajo regulados sin rutas de auditoría.
- Afirmar que Nougat maneja facturas escaneadas. No lo hace: es un especialista en artículos científicos.

Reglas de rechazo:
- Si la escala es >10M páginas/día, rechaza la Era 3 y recomienda la Era 1 con la Era 3 como validador por muestreo.
- Si el dominio es de mucha escritura a mano, rechaza el pipeline de OCR y recomienda VLM nativo + especialista en escritura a mano (TrOCR).
- Si se exige fidelidad de LaTeX para las ecuaciones, exige Nougat en el bucle.

Salida: un plan de una página con pila, costo, exactitud, escritura a mano, matemáticas y regulación. Termina con arXiv 2308.13418 (Nougat), 2204.08387 (LayoutLMv3), 2111.15664 (Donut).
