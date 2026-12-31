# VLAs encarnados: RT-2, OpenVLA, π0, GR00T

> La primera vez que un modelo leyó una receta de un sitio web y la ejecutó en un robot de cocina fue con RT-2 (Google DeepMind, julio de 2023). RT-2 discretizó las acciones como tokens de texto, realizó ajuste fino conjunto de un VLM con datos web más datos de acciones de robots, y demostró que el conocimiento visión-lenguaje a escala web se transfiere al control robótico. OpenVLA (junio de 2024) publicó la referencia abierta de 7B. La serie π0 de Physical Intelligence (2024-2025) añadió expertos de acción por flow matching. GR00T N1 de NVIDIA (marzo de 2025) entregó control de doble sistema (System 1 / System 2) para robots humanoides a escala. La primitiva VLA — visión-lenguaje-acción, un único modelo que ve, lee y actúa — es el puente entre los modelos de comprensión de esta fase y los sistemas autónomos de la Fase 15.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, tokenizador de acciones + esqueleto de inferencia VLA), TypeScript
**Prerrequisitos:** Fase 12 · 05 (LLaVA), Fase 15 (Sistemas autónomos, referenciada)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Describir la tokenización de acciones: codificación en bins discretos (RT-2), tokens de acción eficientes (FAST), acciones continuas por flow matching (π0).
- Explicar por qué el ajuste fino conjunto con datos web + robot preserva la transferencia de conocimiento general a tareas nuevas.
- Comparar OpenVLA (Llama+VLM abierto de 7B), π0 (flow matching) y GR00T N1 (doble sistema) en la misma tarea robótica.
- Nombrar el conjunto de datos Open X-Embodiment y su papel como corpus de entrenamiento de RT-X.

## El problema

Un robot que hace tareas domésticas a partir de instrucciones en lenguaje natural ha sido un objetivo de investigación desde los años setenta. La respuesta de la década de 2020: un modelo visión-lenguaje-acción (VLA). La misma arquitectura VLM usada para VQA, pero la salida son acciones (pares de torsión articulares, poses del efector final, comandos discretos) en lugar de texto.

Desafíos específicos de los VLAs:

1. Los espacios de acciones son continuos (ángulos articulares, fuerzas) y de alta dimensionalidad (brazo de 7 DOF + pinza de 3 DOF = 10 dimensiones a 30 Hz).
2. Los datos de entrenamiento específicos de robots son escasos. Open X-Embodiment tiene ~1 millón de trayectorias; el texto-imagen web supera los 5000 millones.
3. La frecuencia de control importa. Un bucle de control a 30 Hz implica un presupuesto de 33 ms por acción.
4. Seguridad. Una acción errónea daña hardware, personas o propiedades.

## El concepto

### Tokenización de acciones (RT-2)

El truco de RT-2: representar cada objetivo articular como un token de texto cuantizado. Discretizar el rango normalizado [-1, 1] en 256 bins y mapear cada bin a un ID de vocabulario. Una acción de 10 DOF se convierte en 10 tokens en cada paso de control.

Se realiza ajuste fino conjunto de un VLM PaLM-X con una mezcla:

- Pares imagen-texto web (captioning, VQA).
- Demostraciones de robots, con la acción como tokens.

El modelo ve "recoge el cubo rojo" (lenguaje) → imagen (visión) → secuencia de acción de 10 tokens (objetivos articulares discretizados). El preentrenamiento web preserva la transferencia de conocimiento general: RT-2 puede seguir "muévete hacia el objeto que se mueve rápido" aunque "se mueve rápido" no esté en los datos de entrenamiento.

Inferencia a 3-5 Hz en el artículo de RT-2, limitada por la decodificación autorregresiva del VLM.

### OpenVLA — la referencia abierta de 7B

OpenVLA (Kim et al., junio de 2024) es el equivalente de RT-2 con pesos abiertos. Backbone Llama de 7B, codificador visual dual DINOv2 + SigLIP, tokenización de acciones sobre 256 bins.

Entrenado en Open X-Embodiment (970 mil trayectorias de 22 robots). Incluye soporte de ajuste fino con LoRA para adaptarse a robots nuevos.

Inferencia: 4-5 Hz en una A100 con cuantización. Suficientemente rápido para manipulación lenta, no para control de alta frecuencia.

### Tokenizador FAST — decodificación de acciones más rápida

Pertsch et al. (2024) demostraron que la tokenización en bins discretos es ineficiente — la mayoría de las acciones se agrupan en una región pequeña del espacio de bins. FAST (Frequency-domain Action Sequence Tokenizer) comprime secuencias de acción mediante DCT y cuantiza los coeficientes.

Una trayectoria de acción de 30 pasos se convierte en ~10 tokens FAST en lugar de 300 tokens de bins discretos. La inferencia se acelera 3-5x sin pérdida de calidad.

### π0 y acciones por flow matching

El π0 de Physical Intelligence (Black et al., octubre de 2024) reemplaza los tokens de acción discretos por un experto de acción basado en flow matching:

- Un pequeño transformer de acciones lee los estados ocultos del VLM y emite una secuencia de acción continua de 50 pasos mediante rectified flow.
- La cabeza de acción se entrena con pérdida de flow matching; el preentrenamiento del VLM queda intacto.
- Inferencia: la secuencia de acción completa se emite en ~5 pasos de denoising, en la práctica control a 50 Hz.

La afirmación de π0: supera a OpenVLA y Octo en un amplio conjunto de tareas de manipulación. La formulación de acción continua preserva la suavidad que la discretización destruye.

π0.5 y π0-FAST son mejoras incrementales. π0-FAST combina la tokenización FAST con flow matching.

### GR00T N1 — doble sistema para humanoides

GR00T N1 de NVIDIA (marzo de 2025) está diseñado para robots humanoides (>30 DOF, cuerpo completo):

- System 2: un VLM grande que lee escena + instrucción y produce subobjetivos de alto nivel a ~1 Hz.
- System 1: un pequeño transformer de cabeza de acción que produce comandos articulares de bajo nivel a 50-100 Hz condicionados a los subobjetivos.

La división se corresponde con el pensamiento rápido y lento de Kahneman: System 2 planifica, System 1 actúa. Beneficios: la planificación lenta a escala VLM no bloquea el control rápido; System 1 se mantiene pequeño por la latencia.

GR00T N1.7 (finales de 2025) mejora el escalado de datos. GR00T hace un ajuste fino con datos sim-to-real de Omniverse.

### Open X-Embodiment

Los datos de entrenamiento. RT-X (octubre de 2023) reunió 22 conjuntos de datos que cubren 1 millón de trayectorias de 22 robots. Open X-Embodiment es el corpus que todos usan:

- ALOHA / Bridge V2 / Droid / RT-2 Kitchen / Language Table.
- Cada muestra: (estado del robot, vistas de cámara, instrucción, secuencia de acción).
- Higiene de entrenamiento: unificar el espacio de acciones, normalizar los rangos articulares, redimensionar las cámaras.

OpenVLA y π0 entrenan en Open X-Embodiment. La brecha de dominio con cualquier robot concreto se cierra con ajuste fino con LoRA sobre 100-1000 demostraciones específicas de la tarea.

### Ajuste fino conjunto frente a entrenamiento solo con robots

El ajuste fino conjunto mezcla datos VQA web con trayectorias de robots. La proporción importa: demasiado VQA y el modelo olvida las acciones; demasiados datos de robots y el modelo pierde el conocimiento general.

La proporción de RT-2: ~1:1. OpenVLA: ~0.5:1 web-a-robot. π0: similar. La proporción exacta es un hiperparámetro que se ajusta según el tamaño del conjunto de datos.

El entrenamiento solo con robots produce modelos específicos de tarea que fallan ante instrucciones fuera de distribución. El ajuste fino conjunto es la diferencia entre "recoge el cubo rojo (en la demo)" y "recoge el tercer objeto más grande desde la izquierda (formulación nueva)".

### Seguridad y límites de las acciones

Todo VLA en producción incluye:

- Límites articulares estrictos (no se puede aplicar un par por encima de las especificaciones).
- Límites de velocidad (recorte suave).
- Límites del espacio de trabajo (el efector final no puede salir de la mesa).
- Aprobación humana para tareas nuevas.

Estos controles están fuera del VLA, como verificaciones en la capa de control. La salida del VLA es una sugerencia, no un comando.

```figure
mm-action-tokens
```

## Úsalo

`code/main.py`:

- Implementa la tokenización de acciones con 256 bins y su de-tokenización.
- Esboza un tokenizador FAST basado en DCT + cuantización.
- Compara el número de tokens por paso de acción entre (bins discretos, FAST, flujo continuo).
- Imprime un resumen del linaje RT-2 → OpenVLA → π0 → GR00T.

## Lánzalo

Esta lección produce `outputs/skill-vla-action-format-picker.md`. Dada una tarea de robot (manipulación, navegación, cuerpo completo humanoide), elige entre bins discretos + RT-2, FAST + OpenVLA, flow matching + π0, o doble sistema + GR00T.

## Ejercicios

1. Un brazo de 10 DOF con tasa de control de 30 Hz. Con tokenización en bins discretos de 256 bins, ¿cuántos tokens emite por segundo? ¿Puede un VLM de 7B seguir el ritmo?

2. La tokenización FAST comprime trayectorias de 30 pasos a ~10 tokens. ¿Qué pierde el usuario si la trayectoria contiene movimiento de alta frecuencia (p. ej., tocar la batería)?

3. La cabeza de flow matching de π0 hace denoising en ~5 pasos. Compara el rendimiento con la decodificación autorregresiva de OpenVLA a 4-5 Hz.

4. La división System 1 / System 2 de GR00T se corresponde con Kahneman. Propón una división distinta (¿System 3?) que pudiera ayudar a la marcha bípeda.

5. Lee la Sección 4 de Open X-Embodiment sobre curación del conjunto de datos. Nombra las tres reglas de curación que evitan la fuga de dominio.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| VLA | "Visión-lenguaje-acción" | Modelo que toma imagen + instrucción y produce comandos de acción |
| Tokenización de acciones | "Bins discretos" | Cuantizar objetivos articulares continuos en 256 bins por dimensión, cada uno un ID de vocabulario |
| Tokenizador FAST | "Tokens de acción en frecuencia" | DCT + cuantización para comprimir trayectorias de 30 pasos a ~10 tokens |
| Co-fine-tune | "Mezclar web + robot" | Entrenar con datos VQA web junto a demostraciones de robots para preservar el conocimiento general |
| Cabeza de acción por flow matching | "Salida continua de π0" | Pequeño transformer que produce una secuencia de acción de 50 pasos mediante rectified flow |
| System 1 / System 2 | "Control de doble sistema" | Un VLM grande planifica despacio, una pequeña cabeza de acción actúa rápido; patrón de GR00T |
| Open X-Embodiment | "Conjunto de datos RT-X" | Conjunto de datos multi-robot de 1 millón de trayectorias; el corpus de entrenamiento |

## Lecturas adicionales

- [Brohan et al. — RT-2 (arXiv:2307.15818)](https://arxiv.org/abs/2307.15818)
- [Kim et al. — OpenVLA (arXiv:2406.09246)](https://arxiv.org/abs/2406.09246)
- [Black et al. — π0 (arXiv:2410.24164)](https://arxiv.org/abs/2410.24164)
- [NVIDIA — GR00T N1 (arXiv:2503.14734)](https://arxiv.org/abs/2503.14734)
- [Open X-Embodiment Collab — RT-X (arXiv:2310.08864)](https://arxiv.org/abs/2310.08864)