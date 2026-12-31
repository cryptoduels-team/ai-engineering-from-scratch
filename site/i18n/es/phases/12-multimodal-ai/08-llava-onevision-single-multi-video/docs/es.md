# LLaVA-OneVision: imagen única, multi-imagen y video en un solo modelo

> Antes de LLaVA-OneVision (Li et al., agosto de 2024), el mundo de los VLM abiertos tenía líneas separadas: LLaVA-1.5 para imágenes únicas, modelos multi-imagen como Mantis y VILA, y modelos de video como Video-LLaVA y Video-LLaMA. Cada uno ganaba su benchmark y fallaba en los demás. LLaVA-OneVision planteó que un solo currículo podía entrenar un modelo para dominar los tres escenarios, y que los efectos emergentes de transferencia de tareas (habilidades de imagen única exportadas al video, razonamiento multi-imagen exportado a imagen única) superaban la suma de los especialistas. La receta es engañosamente simple: un presupuesto de tokens visuales equilibrado entre los escenarios, más un currículo explícito que avanza de imagen única a OneVision (multi-imagen) y de ahí a video. Esta lección analiza el presupuesto, el currículo y los comportamientos emergentes.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (biblioteca estándar, solver de presupuesto de tokens + planificador de currículo)
**Prerrequisitos:** Fase 12 · 05 (LLaVA), Fase 12 · 06 (any-resolution)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Diseñar un presupuesto de tokens visuales que se mantenga equilibrado entre entradas de imagen única, multi-imagen y video.
- Ordenar un currículo de entrenamiento que transfiera habilidades de imagen única a video sin olvido catastrófico.
- Explicar por qué un solo modelo supera a los especialistas con el mismo número de parámetros cuando el currículo está bien ejecutado.
- Nombrar las tres capacidades emergentes reportadas por LLaVA-OneVision: razonamiento multi-cámara, set-of-mark prompting y agente de capturas de pantalla de iPhone.

## El problema

Imagen única, multi-imagen y video someten a un modelo a exigencias distintas.

La imagen única requiere tokens de alta resolución (AnyRes, ~2880 tokens visuales) para capturar OCR y detalle fino. Presupuesto por muestra: una imagen, 2880 tokens.

Multi-imagen requiere varias imágenes a resolución moderada (~576 tokens cada una) para que el razonamiento entre imágenes quepa en el contexto. Presupuesto por muestra: 4-8 imágenes, 576 cada una, 2300-4600 tokens.

El video requiere muchos fotogramas a baja resolución (~196 tokens por fotograma tras el pooling) para capturar la dinámica temporal. Presupuesto por muestra: 8-32 fotogramas, 196 cada uno, 1600-6200 tokens.

Si entrenas modelos separados, eliges un presupuesto. Si entrenas un solo modelo, necesitas que el presupuesto escale sensatamente entre escenarios sin desbordar el contexto.

Antes de OneVision, la respuesta por defecto era "entrenar un escenario e ignorar los demás". Video-LLaVA adaptó video sobre un modelo de imágenes con etapas de entrenamiento extra. LLaVA-NeXT añadió soporte multi-imagen mediante tiling. Ninguno manejó los tres de forma limpia.

## El concepto

### El presupuesto de tokens de OneVision

LLaVA-OneVision no fija un número exacto de tokens. Equilibra el máximo de tokens visuales por muestra de modo que los tres escenarios caigan en el mismo rango, aproximadamente de 6000 a 9000 tokens, repartidos de forma distinta según el escenario:

- Imagen única: AnyRes-Max-9 (hasta 9 tiles + una vista base), cada vista de 384x384 aporta 729 tokens de SigLIP SO400M. Máximo: 729 * (1 + 9) = 7290 tokens.
- Multi-imagen: cada imagen a 384 sin tiling, 729 tokens sin pooling. Hasta 12 imágenes → 8748 tokens.
- Video: hasta 32 fotogramas a 384 con pooling bilineal 2x2 → 196 tokens por fotograma. Total: 32 * 196 = 6272 tokens.

La asignación mantiene los totales máximos en la misma banda, de modo que ningún escenario domina el contexto ni el gradiente. El encoder produce una geometría distinta por escenario, pero el LLM consume un presupuesto similar. El planificador `code/main.py` de abajo usa un presupuesto de juguete menor, 4096, para mostrar la misma lógica de equilibrado.

### El currículo de tres etapas

LLaVA-OneVision entrena en tres etapas:

1. SFT de imagen única (etapa SI). Todos los datos son imagen única más texto. Entrenamiento con entrada AnyRes de alta resolución. Esto enseña percepción, OCR y comprensión fina. Usa datos de LLaVA-NeXT más datos de imagen única específicos de OneVision.
2. SFT OneVision (etapa OV). Mezcla imagen única + multi-imagen + video (fotogramas muestreados de forma uniforme). Entrenamiento con el presupuesto de tokens unificado. Esto enseña al modelo a manejar formas de lote heterogéneas. Sin reinicio de pesos — continúa desde la etapa SI.
3. Transferencia de tareas (etapa TT). Continúa con una mezcla de tareas objetivo, típicamente con más peso en multi-imagen o video según el producto. Fine-tune opcional para despliegue.

Crítico: el orden del currículo importa. Entrenar primero video o primero multi-imagen produce peor rendimiento en imágenes que empezar por imagen única, incluso con los mismos datos. El paper hace una ablación explícita de esto.

### Por qué funciona el currículo

El entrenamiento de imagen única construye la base perceptual. Los tokens de parche llevan características visuales finas; el LLM aprende a integrarlas con el texto. Multi-imagen y video introducen desafíos estructurales (cuál imagen es cuál, qué ocurrió primero) difíciles de aprender sin una base perceptual fuerte.

Si entrenas todos los escenarios juntos desde cero, el modelo subajusta la percepción (datos de imagen única limitados por lote) y sobreajusta la estructura (muchos datos de multi-imagen / video). Resultado: un modelo que sigue patrones de razonamiento entre imágenes pero es visualmente superficial.

El orden del currículo te da fuerza perceptual desde la etapa SI y luego razonamiento composicional/temporal desde la etapa OV, sin perder ninguno de los dos.

### Habilidades emergentes entre escenarios

El paper de LLaVA-OneVision reporta tres capacidades emergentes:

1. Razonamiento multi-cámara. Entrenado con multi-imagen y video por separado; en inferencia, se le pide razonar sobre una escena de conducción multi-cámara. El modelo integra las vistas correctamente pese a no haber visto nunca ese formato exacto en el entrenamiento.
2. Set-of-mark prompting. El usuario anota objetos de una imagen con marcas numeradas; el modelo razona sobre "qué está haciendo la marca 3 respecto a la marca 7". No se entrenó con marcas ni anotaciones; lo aprendió de la combinación de grounding espacial + referencia multi-imagen.
3. Agente de capturas de pantalla de iPhone. El usuario entrega una captura de la pantalla de un iPhone y pide planificar el siguiente clic. Entrenado con capturas de pantalla de UI, video de flujos de trabajo de usuarios y pares multi-imagen de antes/después. Generaliza al caso de uso de agente.

No son tareas entrenadas; emergen de la estructura composicional del currículo.

### Pooling de tokens visuales

El presupuesto de tokens requiere pooling. OneVision usa interpolación bilineal sobre la rejilla 2D de parches: 24x24 = 576 parches se convierte en 12x12 = 144 (factor 2x) u 8x8 = 64 (factor 3x). El pooling se hace en el espacio de la rejilla de parches, no en el espacio de tokens, para preservar la localidad.

La elección del factor de pooling por escenario es en sí misma un hiperparámetro. Menos pooling = más tokens = representación más rica. Más pooling = menos tokens = caben más fotogramas / imágenes.

### LLaVA-OneVision-1.5

La continuación de 2025 (LLaVA-OneVision-1.5, arXiv 2509.23661) es "totalmente abierta" en datos de entrenamiento, pesos del modelo y código. Cierra la brecha con los modelos propietarios en algunos benchmarks y democratiza la receta. Mismo currículo, más datos, mejor LLM base. Sin cambios de arquitectura.

### Contraste con Qwen2.5-VL

Qwen2.5-VL (Lección 12.09) toma decisiones distintas. Usa M-RoPE y FPS dinámicos en lugar de pooling fijo. Su presupuesto escala con la entrada — un video de 1 minuto usa más tokens que uno de 5 segundos. LLaVA-OneVision fija el presupuesto y escala el pooling. Ambos funcionan; intercambian configurabilidad por predictibilidad.

```figure
l5-onevision-budget
```

## Úsalo

`code/main.py` es un planificador de currículo y presupuesto para un VLM al estilo OneVision. Dado un presupuesto de tokens por muestra y una mezcla de escenarios objetivo (por ejemplo 40% imagen única, 30% multi-imagen, 30% video), el planificador:

- Asigna resolución, factor de pooling y fotogramas por escenario.
- Comprueba que cada escenario quepa dentro del presupuesto compartido.
- Reporta el conteo esperado de tokens, los FLOPs del LLM y qué escenarios quedan con tokens insuficientes.
- Imprime un cronograma de entrenamiento etapa por etapa.

Úsalo para planificar un fine-tune de OneVision o para hacer una comprobación rápida del costo por solicitud de un despliegue de VLM.

## Ponlo en producción

Esta lección produce `outputs/skill-onevision-budget-planner.md`. Dada una distribución de tareas objetivo y un presupuesto por muestra, emite el factor AnyRes, el pooling por fotograma, el número de fotogramas de video y los pesos de las etapas del currículo. Úsalo siempre que entrenes o hagas fine-tune a un VLM de escenario unificado.

## Ejercicios

1. Tu producto soporta 80% imagen única, 10% multi-imagen (2-4 imágenes), 10% video (8-16 fotogramas). Diseña el presupuesto de tokens. ¿Dónde pondrías el presupuesto extra que ahorras por no hacer multi-imagen pesada?

2. Lee la Sección 4.3 de LLaVA-OneVision (capacidades emergentes). Propón una cuarta habilidad emergente que el currículo probablemente desbloquearía pero que el paper no reportó.

3. Invierte el orden del currículo — entrena primero multi-imagen, luego imagen única y después video. Predice qué benchmarks se degradan y por qué.

4. El paper reporta benchmarks de video entrenados con solo 8 fotogramas por muestra. ¿Generaliza eso a videos de 30 segundos en inferencia? ¿Qué se rompe primero — el presupuesto de tokens o el razonamiento temporal?

5. El pooling bilineal de parches de 24x24 a 12x12 es una reducción de 2x por dimensión, o sea 4x menos tokens. Implementa el pooling en Python solo con la biblioteca estándar y verifica que el promedio sobre cada bloque 2x2 coincide con la salida bilineal.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Escenario OneVision | "Imagen única, multi-imagen o video" | Una de las tres formas de entrada que maneja el VLM unificado; el presupuesto se mantiene equilibrado entre los tres |
| Presupuesto de tokens | "Cuántos tokens por muestra" | Tokens visuales totales que ve el LLM por muestra de entrenamiento / inferencia, unos 6k a 9k como máximo en LLaVA-OneVision |
| Currículo | "Orden de entrenamiento" | Orden de etapas (imagen única → multi-imagen → video) elegido para lograr transferencia emergente |
| Pooling bilineal | "Reducción de tokens" | Aplicar interpolación bilineal a la rejilla de parches (2D) para reducir el número de tokens preservando la localidad |
| Habilidad emergente | "No entrenada, aun así funciona" | Capacidad que aparece en inferencia sin datos de entrenamiento que la respalden, debida a la composición del currículo |
| AnyRes-k | "Configuración de k tiles" | k sub-tiles de resolución fija más una miniatura, típicamente $k \in \lbrace 4, 9 \rbrace$ |
| Transferencia de tareas | "Generalización entre escenarios" | Habilidades aprendidas en imagen única que aplican al video (y viceversa) vía el backbone compartido |

## Lecturas adicionales

- [Li et al. — LLaVA-OneVision (arXiv:2408.03326)](https://arxiv.org/abs/2408.03326)
- [LLaVA-OneVision-1.5: Fully Open Framework (arXiv:2509.23661)](https://arxiv.org/abs/2509.23661)
- [Lin et al. — Video-LLaVA (arXiv:2311.10122)](https://arxiv.org/abs/2311.10122)
- [Lin et al. — VILA (arXiv:2312.07533)](https://arxiv.org/abs/2312.07533)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)