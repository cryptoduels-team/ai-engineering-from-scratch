# ControlNet, LoRA y condicionamiento

> El texto, por sí solo, es una señal de control torpe. ControlNet te permite clonar un modelo de difusión preentrenado y dirigirlo con un mapa de profundidad, un esqueleto de pose, un scribble o una imagen de bordes. LoRA te permite hacer un ajuste fino de un modelo de 2B parámetros entrenando 10 millones de parámetros. Juntos convirtieron Stable Diffusion de un juguete en el pipeline de imágenes de 2026 que se despliega en todas las agencias.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 07 (Latent Diffusion), Fase 10 (LLMs desde cero — base para LoRA)
**Tiempo:** ~75 minutos

## El problema

Un prompt como "una mujer con vestido rojo paseando a un perro por una calle concurrida" no da al modelo ninguna información sobre *dónde* está el perro, *qué pose* tiene la mujer o *cuál es la perspectiva* de la calle. El texto fija apenas el 10% de lo que necesitas especificar para definir una imagen. El resto es visual y no puede describirse eficientemente con palabras.

Entrenar un nuevo modelo condicional desde cero para cada señal (pose, profundidad, canny, segmentación) es prohibitivo. Quieres mantener congelado el backbone de SDXL de 2.6B parámetros, acoplar una pequeña red lateral que lee el condicionamiento y hacer que empuje las características intermedias del backbone. Eso es ControlNet.

También quieres enseñar al modelo conceptos nuevos (tu cara, tu producto, tu estilo) sin reentrenar el modelo completo. Quieres un delta 100x más pequeño. Eso es LoRA — adaptadores de bajo rango que se insertan en los pesos de atención existentes.

ControlNet + LoRA + texto = el kit de herramientas del profesional de 2026. La mayoría de los pipelines de imagen en producción apilan 2-5 LoRAs, 1-3 ControlNets y un IP-Adapter sobre una base SDXL / SD3 / Flux.

## El concepto

![ControlNet copia el codificador y LoRA añade actualizaciones de bajo rango](../assets/controlnet-lora.svg)

### ControlNet (Zhang et al., 2023)

Toma un SD preentrenado. *Clona* la mitad del encoder del U-Net. Congela el original. Entrena el clon para que acepte una entrada de condicionamiento adicional (bordes, profundidad, pose). Conecta el clon de vuelta a la mitad del decoder del original mediante conexiones de salto de *convolución cero* (convs 1×1 inicializadas a cero — empiezan como no-op y aprenden un delta).

```
SD U-Net decoder:   ... ← orig_enc_features + zero_conv(controlnet_enc(condition))
```

La inicialización zero-conv hace que ControlNet arranque como identidad — sin efectos perjudiciales incluso antes de entrenar. Entrena con 1M de tripletes (prompt, condición, imagen) con la pérdida de difusión estándar.

Los ControlNets por modalidad se distribuyen como pequeños modelos laterales (~360M para SDXL, ~70M para SD 1.5). Puedes componerlos en inferencia:

```
features += weight_a * control_a(depth) + weight_b * control_b(pose)
```

### LoRA (Hu et al., 2021)

Para cualquier capa lineal $W \in \mathbb{R}^{d \times d}$ del modelo, congela $W$ y añade un delta de bajo rango:

```math
W' = W + \Delta W, \quad \Delta W = B A, \quad A \in \mathbb{R}^{r \times d}, \quad B \in \mathbb{R}^{d \times r}
```

con $r \ll d$. El rango 4-16 es estándar para atención, el 64-128 para fine-tunes intensivos. Número de parámetros nuevos: $2 \cdot d \cdot r$ en lugar de $d^2$. Para la atención de SDXL con $d=640$, $r=16$: 20k parámetros por adaptador en lugar de 410k — una reducción de 20x. En todo el modelo: un LoRA suele pesar 20-200MB frente a los 5GB de la base.

En inferencia puedes escalar el LoRA: $W' = W + \alpha \cdot B A$. $\alpha = 0.5\text{-}1.5$ es lo normal. Varios LoRAs se apilan aditivamente (con la advertencia habitual de que interactúan de formas no lineales).

### IP-Adapter (Ye et al., 2023)

Un adaptador minúsculo que acepta una *imagen* como condicionamiento (junto al texto). Usa el encoder de imagen de CLIP para producir tokens de imagen, que inyecta en la cross-attention junto a los tokens de texto. ~20MB por modelo base. Te permite hacer "genera una imagen al estilo de esta referencia" sin un LoRA.

## Matriz de composabilidad

| Herramienta | Qué controla | Tamaño | Cuándo usarla |
|------|------------------|------|-------------|
| ControlNet | Estructura espacial (pose, profundidad, bordes) | 70-360MB | Layout exacto, composición |
| LoRA | Estilo, sujeto, concepto | 20-200MB | Personalización, estilo |
| IP-Adapter | Estilo o sujeto a partir de una imagen de referencia | 20MB | Ningún texto puede describir el aspecto |
| Textual Inversion | Un solo concepto como token nuevo | 10KB | Heredado, en su mayoría reemplazado por LoRA |
| DreamBooth | Fine-tune completo de un sujeto | 2-5GB | Identidad fuerte, alto cómputo |
| T2I-Adapter | Alternativa más ligera a ControlNet | 70MB | Dispositivos edge, presupuesto de inferencia |

ControlNet ≈ espacial. LoRA ≈ semántico. Usa ambos.

```figure
v4-controlnet-zero
```

## Constrúyelo

`code/main.py` simula los dos mecanismos en 1-D:

1. **LoRA.** Una capa lineal preentrenada $W$. Congélala. Entrena un $BA$ de bajo rango tal que $W + BA$ coincida con una capa lineal objetivo. Demuestra que $r = 1$ basta para aprender una corrección de rango-1 perfectamente.

2. **ControlNet-lite.** Un predictor de "base congelada" y una "red lateral" que lee una señal extra. La salida de la red lateral pasa por una puerta controlada por un escalar aprendible inicializado a cero (nuestra versión de zero-conv). Entrena y observa cómo la puerta se abre gradualmente.

### Paso 1: matemáticas de LoRA

```python
def lora(W, A, B, x, alpha=1.0):
    # W permanece fija; A y B son los factores de bajo rango que se entrenan.
    return [W[i][j] * x[j] for i, j in ...] + alpha * (B @ (A @ x))
```

### Paso 2: red lateral con inicialización a cero

```python
side_out = control_net(x, condition)
gated = gate * side_out  # compuerta inicializada en 0
h = base(x) + gated
```

En el paso 0 la salida es idéntica a la base. El entrenamiento temprano actualiza `gate` lentamente — sin deriva catastrófica.

## Errores comunes

- **Sobreescalar LoRAs.** $\alpha = 2$ o $\alpha = 3$ es un hack habitual de "hazlo más fuerte" que produce salidas sobreestilizadas / rotas. Mantén $\alpha \le 1.5$.
- **Conflicto de pesos de ControlNet.** Usar un ControlNet de Pose con peso 1.0 y un ControlNet de Depth con peso 1.0 suele pasarse de la raya. Una suma de pesos ≈ 1.0 es un valor por defecto seguro.
- **LoRA sobre la base equivocada.** Los LoRAs de SDXL hacen no-op en silencio sobre SD 1.5 porque las dimensiones de atención no coinciden. Diffusers dará un aviso a partir de 0.30.
- **Deriva de Textual Inversion.** Los tokens entrenados en un checkpoint derivan mal en otro. LoRA es más portable.
- **Fusión de pesos de LoRA y almacenamiento.** Puedes fusionar (bake) un LoRA en los pesos del modelo base para una inferencia más rápida (sin adición en runtime), pero pierdes la capacidad de escalar $\alpha$ en runtime. Conserva ambas versiones.

## Úsalo

| Objetivo | Pipeline 2026 |
|------|---------------|
| Reproducir el estilo artístico de una marca | LoRA entrenado con ~30 imágenes curadas a rango 32 |
| Poner mi cara en una imagen generada | DreamBooth o LoRA + IP-Adapter-FaceID |
| Pose específica + prompt | ControlNet-Openpose + SDXL + texto |
| Composición consciente de la profundidad | ControlNet-Depth + SD3 |
| Referencia + prompt | IP-Adapter + texto |
| Layout exacto | ControlNet-Scribble o ControlNet-Canny |
| Reemplazo de fondo | ControlNet-Seg + Inpainting (Lección 09) |
| Estilo rápido en 1 paso | LCM-LoRA sobre SDXL-Turbo |

## Súbelo a producción

Guarda `outputs/skill-sd-toolkit-composer.md`. La Skill toma una tarea (activos de entrada: prompt, imagen de referencia opcional, pose opcional, profundidad opcional, scribble opcional) y devuelve la pila de herramientas, los pesos y un protocolo de semilla reproducible.

## Ejercicios

1. **Fácil.** En `code/main.py`, varía el rango del LoRA `r` de 1 a 4. ¿En qué rango coincide el LoRA exactamente con un delta objetivo de rango-2?
2. **Medio.** Entrena dos LoRAs separados sobre dos transformaciones objetivo. Cárgalos juntos y muestra su interacción aditiva. ¿Cuándo deja de ser lineal la interacción?
3. **Difícil.** Usa diffusers para apilar: SDXL-base + Canny-ControlNet (peso 0.8) + un LoRA de estilo ($\alpha$ 0.8) + IP-Adapter (peso 0.6). Mide la compensación FID frente a adherencia al prompt a medida que varían los pesos de la pila.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| ControlNet | "Control espacial" | Encoder clonado + skips de zero-conv; lee una imagen de condicionamiento. |
| Zero convolution | "Empieza como identidad" | Convolución 1×1 inicializada a cero; ControlNet arranca como no-op. |
| LoRA | "Adaptador de bajo rango" | $W + BA$, $r \ll d$; 100x menos parámetros que un fine-tune completo. |
| Rango r | "El control" | Compresión de LoRA; 4-16 típico, 64+ para personalización intensiva. |
| $\alpha$ | "Fuerza de LoRA" | Escalado en runtime del delta del LoRA. |
| IP-Adapter | "Imagen de referencia" | Pequeño adaptador de condicionamiento por imagen vía tokens de imagen de CLIP. |
| DreamBooth | "Fine-tune completo de sujeto" | Entrenar el modelo completo con ~30 imágenes de un sujeto. |
| Textual Inversion | "Token nuevo" | Aprender solo un word embedding nuevo; heredado, en su mayoría reemplazado. |

## Nota de producción: intercambios de LoRA, carriles de ControlNet, serving multiinquilino

Un SaaS real de texto a imagen sirve cientos de LoRAs y una docena de ControlNets sobre el mismo checkpoint base. El problema de serving se parece mucho a la multi-tenancy de LLMs (la literatura de producción cubre el caso LLM bajo continuous batching y LoRAX / S-LoRA):

- **Hot-swap de LoRAs, no los fusiones.** Fusionar $W' = W + \alpha \cdot B \cdot A$ en la base da una inferencia por paso ~3-5% más rápida, pero congela $\alpha$ y la base. Mantén los LoRAs en caliente en VRAM como deltas de rango-r; diffusers expone `pipe.load_lora_weights()` + `pipe.set_adapters([...], adapter_weights=[...])` para activación por petición. El coste del swap son los pesos de `2 · d · r · num_layers` — a escala de MB, en menos de un segundo.
- **ControlNet como segundo carril de atención.** El encoder clonado corre en paralelo con la base. Dos ControlNets con peso 1.0 cada uno = dos pases forward extra por paso, no un único pase fusionado. El margen de batch size cae cuadráticamente. Presupuesta ~1.5× el coste por paso por cada ControlNet activo.
- **También LoRAs cuantizados.** Si cuantizaste la base (ver Lección 07, Flux en 8GB), el delta del LoRA también se cuantiza limpiamente a 8-bit o 4-bit. La carga al estilo QLoRA permite apilar 5-10 LoRAs sobre una base Flux de 4-bit sin reventar la memoria.

Específico de Flux: el notebook Flux-on-8GB de Niels cuantiza la base a 4-bit; apilar un LoRA de estilo (`pipe.load_lora_weights("user/style-lora")`) sobre esa base cuantizada a `weight_name="pytorch_lora_weights.safetensors"` sigue funcionando. Esta es la receta que la mayoría de las agencias SaaS entregan en 2026.

## Lecturas adicionales

- [Zhang, Rao, Agrawala (2023). Adding Conditional Control to Text-to-Image Diffusion Models](https://arxiv.org/abs/2302.05543) — ControlNet.
- [Hu et al. (2021). LoRA: Low-Rank Adaptation of Large Language Models](https://arxiv.org/abs/2106.09685) — LoRA (originalmente para LLMs; se traslada a difusión).
- [Ye et al. (2023). IP-Adapter: Text Compatible Image Prompt Adapter](https://arxiv.org/abs/2308.06721) — IP-Adapter.
- [Mou et al. (2023). T2I-Adapter: Learning Adapters to Dig Out More Controllable Ability](https://arxiv.org/abs/2302.08453) — alternativa más ligera a ControlNet.
- [Ruiz et al. (2023). DreamBooth: Fine Tuning Text-to-Image Diffusion Models for Subject-Driven Generation](https://arxiv.org/abs/2208.12242) — DreamBooth.
- [HuggingFace Diffusers — documentación de ControlNet / LoRA / IP-Adapter](https://huggingface.co/docs/diffusers/training/controlnet) — pipelines de referencia.