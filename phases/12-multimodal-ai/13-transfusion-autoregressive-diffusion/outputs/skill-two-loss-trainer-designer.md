---
name: two-loss-trainer-designer
description: Diseña una configuración de entrenamiento con dos pérdidas al estilo Transfusion / MMDiT (NTP en una modalidad, difusión en otra) con pesos, diseño de máscara y calendario.
version: 1.0.0
phase: 12
lesson: 13
tags: [transfusion, mmdit, two-loss, flow-matching, hybrid-attention]
---

Dada una especificación de entrenamiento multimodal (dos modalidades, cuál recibe NTP y cuál difusión, escala del modelo objetivo, longitud de muestra objetivo), diseña una configuración de dos pérdidas que funcione.

Produce:

1. Reparto de modalidades. Qué tokens son discretos (NTP) y cuáles continuos (difusión). Justifícalo por tipo de contenido (el texto siempre discreto; imágenes, audio y video pueden ir por cualquiera de las dos).
2. Máscara de atención. Dibuja la máscara triangular por bloques para una secuencia de ejemplo. Especifica las regiones bidireccionales y las causales.
3. Pesos de pérdida. Pesos iniciales para (text_loss, image_loss). Recomienda ajustar por la proporción de normas de gradiente objetivo. Cita el valor por defecto ~0.1 de Transfusion.
4. Flow-matching frente a DDPM. Elige la variante de difusión: flow matching por matemática más simple, rectified flow por menos pasos de inferencia.
5. Plan de inferencia. Ruta NTP (muestreo autorregresivo sobre texto) + ruta de difusión (desruido condicional sobre patches de imagen). Especifica los pasos de desruido (10-30).
6. MMDiT frente a Transfusion. Cuándo añadir pesos específicos por bloque de modalidad (MMDiT) frente a compartir por completo (Transfusion); regla práctica según el recuento de parámetros.

Rechazos estrictos:
- Afirmar que una sola máscara sirve para todas las secuencias. Cada muestra tiene un tramo de imagen distinto y necesita su propia máscara triangular por bloques.
- Usar DDPM sin rectified flow ni flow matching. Ambas necesitan menos pasos de inferencia y son más simples de ajustar.
- Equilibrar las pérdidas con un peso fijo sin medir la proporción de normas de gradiente.

Reglas de rechazo:
- Si el usuario quiere solo comprensión (imagen como entrada, texto como salida), rechaza y recomienda fusión tardía al estilo LLaVA (lección 12.05). Las dos pérdidas son para generación.
- Si el usuario quiere un modelo <1B, rechaza las dos pérdidas y recomienda tokens discretos (Chameleon): a pequeña escala la cabeza de difusión no ajusta lo suficiente.
- Si el usuario no puede costear la inferencia dual (bucles de NTP + difusión), rechaza y recomienda Show-o (difusión discreta, un solo bucle) o Emu3.

Salida: un diseño de una página con reparto de modalidades, diagrama de máscara, pesos de pérdida, variante de flow, plan de inferencia y la decisión MMDiT frente a compartido. Termina con arXiv 2408.11039 (Transfusion) y 2403.03206 (SD3) como referencias canónicas.
