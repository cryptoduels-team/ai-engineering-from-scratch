# Ajuste fino con LoRA y QLoRA

> Hacer un ajuste fino completo a un modelo de 7B requiere 56 GB de VRAM. No tienes eso. Tampoco la mayoría de las empresas. LoRA te permite hacer un ajuste fino al mismo modelo en 6 GB entrenando menos del 1% de los parámetros. Esto no es una solución de compromiso -- iguala la calidad del ajuste fino completo en la mayoría de las tareas. Todo el ecosistema de ajuste fino de código abierto funciona gracias a este único truco.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10, Lección 06 (Instruction Tuning / SFT)
**Tiempo:** ~75 minutos
**Relacionado:** La Fase 10 cubre los bucles SFT/DPO desde cero. Esta lección los conecta con los toolkits PEFT de 2026 (PEFT, TRL, Unsloth, Axolotl, LLaMA-Factory).

## Objetivos de aprendizaje

- Implementar LoRA inyectando matrices de adaptador de bajo rango (A y B) en las capas de atención de un modelo preentrenado
- Calcular el ahorro de parámetros de LoRA frente al ajuste fino completo: un rango $r$ con $d_{\text{model}}$ dimensiones entrena $2 \cdot r \cdot d$ parámetros en lugar de $d^2$
- Hacer un ajuste fino a un modelo usando QLoRA (base cuantizada a 4 bits + adaptadores LoRA) para que quepa en la memoria de una GPU de consumo
- Fusionar los pesos LoRA de vuelta en el modelo base para el despliegue y comparar la velocidad de inferencia con y sin adaptadores

## El problema

Tienes un modelo base. Llama 3 8B. Quieres que responda tickets de soporte al cliente con la voz de tu empresa. SFT es la respuesta. Pero SFT tiene un problema de coste.

El ajuste fino completo actualiza cada parámetro del modelo. Llama 3 8B tiene 8000 millones de parámetros. En fp16, cada parámetro ocupa 2 bytes. Eso son 16 GB solo para cargar los pesos. Durante el entrenamiento, también necesitas gradientes (16 GB), estados del optimizador para Adam (32 GB para momento + varianza) y activaciones. Total: unos 56 GB de VRAM para un solo modelo 8B.

Una A100 de 80 GB apenas puede alojar esto. Dos A100 cuestan $3-4/hour on cloud providers. Training for 3 epochs on 50,000 examples takes 6-10 hours. That's $30-40 por experimento. Ejecuta 10 experimentos para dar con los hiperparámetros correctos y habrás gastado $400 antes de desplegar nada.

Escala esto a Llama 3 70B y las cifras se vuelven absurdas. 140 GB solo en pesos. Necesitas un clúster. Más de $100 por experimento.

También hay un problema más profundo. El ajuste fino completo modifica cada peso del modelo. Si haces un ajuste fino con datos de soporte al cliente, puedes degradar las capacidades generales del modelo. Se llama olvido catastrófico. El modelo mejora en tu tarea y empeora en todo lo demás.

Necesitas un método que entrene menos parámetros, use menos memoria y no destruya el conocimiento existente del modelo.

## El concepto

### LoRA: Low-Rank Adaptation

Edward Hu y sus colegas de Microsoft publicaron LoRA en junio de 2021. La idea central del artículo: las actualizaciones de pesos durante el ajuste fino tienen un rango intrínseco bajo. No necesitas actualizar los 16,7 millones de parámetros de una matriz de pesos de 4096x4096. La información útil de la actualización puede capturarse con una matriz de rango 16 o 32.

Aquí está la matemática. Una capa lineal estándar calcula:

```math
y = Wx
```

Donde $W$ es una matriz $d_{\text{out}} \times d_{\text{in}}$. Para una proyección de atención de 4096x4096, son 16.777.216 parámetros.

LoRA congela $W$ y añade una descomposición de bajo rango:

```math
y = Wx + BAx
```

Donde $B$ es $(d_{\text{out}} \times r)$ y $A$ es $(r \times d_{\text{in}})$. El rango $r$ es mucho menor que $d$ -- típicamente 8, 16 o 32.

Para $r=16$ en una capa de 4096x4096:
- Parámetros originales: 4096 x 4096 = 16.777.216
- Parámetros LoRA: (4096 x 16) + (16 x 4096) = 65.536 + 65.536 = 131.072
- Reducción: 131.072 / 16.777.216 = 0,78%

Entrenas el 0,78% de los parámetros y obtienes el 95-100% de la calidad.

```mermaid
graph LR
    X["Entrada x"] --> W["W congelada (d x d)"]
    X --> A["A (r x d)"]
    A --> B["B (d x r)"]
    W --> Plus["+ (fusión)"]
    B --> Plus
    Plus --> Y["Salida y"]

    style W fill:#1a1a2e,stroke:#e94560,color:#fff
    style A fill:#0f3460,stroke:#16213e,color:#fff
    style B fill:#0f3460,stroke:#16213e,color:#fff
```

A se inicializa con una Gaussiana aleatoria. B se inicializa a cero. Esto significa que la contribución de LoRA empieza en cero -- el modelo comienza el entrenamiento desde su comportamiento original y aprende gradualmente la adaptación.

### El factor de escala: Alpha

LoRA introduce un factor de escala $\alpha$ que controla cuánto afecta la actualización de bajo rango a la salida:

```math
y = Wx + \frac{\alpha}{r} \cdot BAx
```

Cuando $\alpha = r$, la escala es 1x. Cuando $\alpha = 2r$ (el valor por defecto habitual), la escala es 2x. Este hiperparámetro controla la tasa de aprendizaje de la vía LoRA de forma independiente de la tasa de aprendizaje base.

Guía práctica:
- $\alpha = 2 \cdot \text{rank}$ es una convención común en la comunidad (el artículo original usó $\alpha = \text{rank}$ en la mayoría de los experimentos)
- $\alpha = \text{rank}$ da una escala de 1x, conservador pero estable
- Un $\alpha$ más alto implica actualizaciones mayores por paso, lo que puede acelerar la convergencia o causar inestabilidad

### Dónde aplicar LoRA

Un Transformer tiene muchas capas lineales. No necesitas añadir LoRA a todas. El artículo original probó distintas combinaciones:

| Capas objetivo | Parámetros entrenables (7B) | Calidad |
|--------------|----------------------|---------|
| Solo q_proj | 4,7M | Buena |
| q_proj + v_proj | 9,4M | Mejor |
| q_proj + k_proj + v_proj + o_proj | 18,9M | La mejor para atención |
| Todas las lineales (atención + MLP) | 37,7M | Ganancia marginal, 2x parámetros |

El punto óptimo para la mayoría de las tareas: q_proj + v_proj. Esto apunta a las proyecciones de query y value en la self-attention, que controlan a qué presta atención el modelo y qué información extrae. Añadir las capas MLP ayuda en tareas complejas como la generación de código, pero duplica el número de parámetros con retornos decrecientes en tareas más simples.

### Selección del rango

El rango $r$ controla la expresividad de la adaptación:

| Rango | Parámetros entrenables (por capa) | Mejor para |
|------|---------------------------|----------|
| 4 | 32.768 | Clasificación simple, sentimiento |
| 8 | 65.536 | Q&A de dominio único, resumen |
| 16 | 131.072 | Tareas multidominio, seguimiento de instrucciones |
| 32 | 262.144 | Razonamiento complejo, generación de código |
| 64 | 524.288 | Retornos decrecientes para la mayoría de las tareas |
| 128 | 1.048.576 | Rara vez justificado |

Hu et al. demostraron que $r=4$ ya captura la mayor parte de la adaptación en tareas simples. $r=8$ y $r=16$ son las opciones más comunes en la práctica. Pasarse de $r=64$ rara vez mejora la calidad y empieza a perder la ventaja de memoria de LoRA.

### QLoRA: cuantización de 4 bits + LoRA

Tim Dettmers y sus colegas de la Universidad de Washington publicaron QLoRA en mayo de 2023. La idea: cuantizar el modelo base congelado a precisión de 4 bits y luego acoplar adaptadores LoRA en fp16 encima.

Esto cambia drásticamente la ecuación de memoria:

| Método | Memoria de pesos (7B) | Memoria de entrenamiento (7B) | GPU requerida |
|--------|-------------------|---------------------|-------------|
| Ajuste fino completo (fp16) | 14 GB | ~56 GB | 1x A100 80GB |
| LoRA (base fp16) | 14 GB | ~18 GB | 1x A100 40GB |
| QLoRA (base de 4 bits) | 3,5 GB | ~6 GB | 1x RTX 3090 24GB |

QLoRA hace tres contribuciones técnicas:

**NF4 (Normal Float de 4 bits)**: Un nuevo tipo de dato diseñado específicamente para pesos de redes neuronales. Los pesos de las redes neuronales siguen una distribución aproximadamente normal. NF4 sitúa sus 16 niveles de cuantización en los cuantiles de una distribución normal estándar. Esto es óptimo en términos de teoría de la información para datos con distribución normal. Pierde menos información que la cuantización uniforme de 4 bits (INT4) o el Float4 estándar.

**Doble cuantización**: Las constantes de cuantización en sí también ocupan memoria. Cada bloque de 64 pesos necesita un factor de escala fp32 (4 bytes). Para un modelo 7B, eso son 0,4 GB extra. La doble cuantización cuantiza estas constantes a fp8, reduciendo la sobrecarga a 0,1 GB. Pequeño, pero se acumula.

**Optimizadores paginados (paged optimizers)**: Durante el entrenamiento, los estados del optimizador (momento y varianza de Adam) pueden superar la memoria de la GPU con secuencias largas. Los optimizadores paginados usan la memoria unificada de NVIDIA para paginar automáticamente los estados del optimizador a la RAM de la CPU cuando se agota la memoria de la GPU, y devolverlos cuando se necesitan. Esto evita caídas por OOM a costa de parte del rendimiento.

### La cuestión de la calidad

¿Reducir parámetros o cuantizar la base perjudica la calidad? Los resultados de varios artículos:

| Método | MMLU (5-shot) | MT-Bench | HumanEval |
|--------|--------------|----------|-----------|
| Ajuste fino completo (Llama 2 7B) | 48,3 | 6,72 | 14,6 |
| LoRA r=16 | 47,9 | 6,68 | 14,0 |
| QLoRA r=16 (NF4) | 47,5 | 6,61 | 13,4 |
| QLoRA r=64 (NF4) | 48,1 | 6,70 | 14,2 |

LoRA con $r=16$ se queda a menos del 1% del ajuste fino completo en la mayoría de los benchmarks. QLoRA con $r=16$ pierde otra fracción de punto porcentual. QLoRA con $r=64$ iguala esencialmente al ajuste fino completo usando un 90% menos de memoria.

### Costes en el mundo real

Ajuste fino de Llama 3 8B con 50.000 ejemplos (3 épocas):

| Método | GPU | Tiempo | Coste |
|--------|-----|------|------|
| Ajuste fino completo | 2x A100 80GB | 8 horas | ~$32 |
| LoRA r=16 | 1x A100 40GB | 4 horas | ~$8 |
| QLoRA r=16 | 1x RTX 4090 24GB | 6 horas | ~$5 |
| QLoRA r=16 (Unsloth) | 1x RTX 4090 24GB | 2,5 horas | ~$2 |
| QLoRA r=16 | 1x T4 16GB | 12 horas | ~$4 |

QLoRA en una sola GPU de consumo cuesta menos que un almuerzo. Por eso la comunidad de ajuste fino de pesos abiertos explotó en 2023, y por eso todos los frameworks de entrenamiento que aparecen abajo incluyen QLoRA por defecto en 2026.

### El stack PEFT de 2026

| Framework | Qué es | Cuándo elegirlo |
|-----------|-----------|-----------|
| **Hugging Face PEFT** | La biblioteca canónica de LoRA/QLoRA/DoRA/IA3 | Quieres control puro y tu bucle de entrenamiento ya está sobre `transformers.Trainer` |
| **TRL** | Los trainers de refuerzo a partir de feedback de HF (SFT, DPO, GRPO, PPO, ORPO) | Necesitas DPO/GRPO tras SFT; construido sobre PEFT |
| **Unsloth** | Reescritura del pase forward/backward con kernels Triton | Quieres una aceleración de 2-5x + la mitad de VRAM sin pérdida de precisión; familia Llama/Mistral/Qwen |
| **Axolotl** | Envoltorio con configuración YAML sobre PEFT + TRL + DeepSpeed + Unsloth | Quieres ejecuciones de entrenamiento reproducibles y con control de versiones |
| **LLaMA-Factory** | GUI/CLI/API sobre PEFT + TRL | Quieres ajuste fino sin código; se soportan más de 100 familias de modelos |
| **torchtune** | Recetas nativas de PyTorch, sin dependencia de `transformers` | Quieres dependencias mínimas y tu organización ya está estandarizada en PyTorch |

Regla general: uso de investigación o experimento puntual → PEFT. Pipeline de producción repetible → Axolotl con los kernels de Unsloth activados. Prototipado desechable → LLaMA-Factory.

### Fusión de adaptadores

Tras el entrenamiento, quedan dos cosas: el modelo base congelado y un pequeño adaptador LoRA (normalmente de 10-100 MB). Puedes:

1. **Mantenerlos separados**: Cargas el modelo base, cargas el adaptador encima. Intercambias adaptadores para distintas tareas. Así es como sirves múltiples variantes con ajuste fino desde un solo modelo base.

2. **Fusionarlos permanentemente**: Calculas $W' = W + (\alpha/r) \cdot BA$ y guardas el resultado como un nuevo modelo completo. El modelo fusionado tiene el mismo tamaño que el original. Sin sobrecarga de inferencia. Sin adaptador que gestionar.

Para servir varias tareas (adaptador de soporte al cliente, adaptador de código, adaptador de traducción), mantenlos separados. Para desplegar un único modelo especializado, fusiónalos.

Técnicas avanzadas de fusión para combinar varios adaptadores:

- **TIES-Merging** (Yadav et al. 2023): Recorta los parámetros de pequeña magnitud, resuelve los conflictos de signo y luego fusiona. Reduce la interferencia entre adaptadores.
- **DARE** (Yu et al. 2023): Elimina parámetros del adaptador al azar antes de fusionar y reescala el resto. Sorprendentemente eficaz para combinar capacidades.
- **Aritmética de tareas (task arithmetic)**: Simplemente suma o resta pesos de adaptadores. Añadir un adaptador de "código" y otro de "matemáticas" a menudo produce un modelo bueno en ambas.

### Cuándo NO hacer un ajuste fino

El ajuste fino es la tercera opción, no la primera.

**Primero: prompt engineering.** Escribe un mejor system prompt. Añade ejemplos few-shot. Usa chain-of-thought. Esto no cuesta nada y toma minutos. Si el prompting te lleva al 80% del camino, probablemente no necesitas hacer un ajuste fino.

**Segundo: RAG.** Si el modelo necesita conocer tus datos específicos (documentos, base de conocimiento, catálogo de productos), la recuperación es más barata y mantenible que hornearlo en los pesos. Ver la Lección 06.

**Tercero: ajuste fino.** Úsalo cuando necesitas que el modelo adopte un estilo, formato o patrón de razonamiento específico que no se puede lograr con prompting. Cuando necesitas salida estructurada consistente. Cuando necesitas destilar un modelo más grande en uno más pequeño. Cuando la latencia importa y no puedes permitirte los tokens extra del prompting few-shot.

```mermaid
graph TD
    Start["¿Necesitas mejor comportamiento del modelo?"] --> PE["Prueba la ingeniería de prompts"]
    PE -->|"Funciona"| Done["Llévalo a producción"]
    PE -->|"No basta"| RAG["¿Necesitas conocimiento externo?"]
    RAG -->|"Sí"| RAGBuild["Construye un pipeline RAG"]
    RAG -->|"No, necesitas cambio <br/>de estilo/formato"| FT["Ajuste fino con LoRA/QLoRA"]
    RAGBuild -->|"Funciona"| Done
    RAGBuild -->|"También necesitas <br/>cambio de estilo"| FT
    FT --> Done

    style Start fill:#1a1a2e,stroke:#e94560,color:#fff
    style Done fill:#0f3460,stroke:#16213e,color:#fff
```

```figure
lora-params
```

## Constrúyelo

Implementamos LoRA desde cero en PyTorch puro. Sin bibliotecas. Sin magia. Construirás la capa LoRA, la inyectarás en un modelo, la entrenarás y fusionarás los pesos de vuelta.

### Paso 1: La capa LoRA

```python
import torch
import torch.nn as nn
import math

class LoRALayer(nn.Module):
    def __init__(self, in_features, out_features, rank=8, alpha=16):
        super().__init__()
        self.rank = rank
        self.alpha = alpha
        self.scaling = alpha / rank

        self.A = nn.Parameter(torch.randn(in_features, rank) * (1 / math.sqrt(rank)))
        self.B = nn.Parameter(torch.zeros(rank, out_features))

    def forward(self, x):
        return (x @ self.A @ self.B) * self.scaling
```

A se inicializa con valores aleatorios escalados. B se inicializa a cero. El producto BA empieza en cero, así que el modelo comienza con su comportamiento original.

### Paso 2: Capa lineal envuelta en LoRA

```python
class LinearWithLoRA(nn.Module):
    def __init__(self, linear, rank=8, alpha=16):
        super().__init__()
        self.linear = linear
        self.lora = LoRALayer(
            linear.in_features, linear.out_features, rank, alpha
        )

        for param in self.linear.parameters():
            param.requires_grad = False

    def forward(self, x):
        return self.linear(x) + self.lora(x)
```

La capa lineal original está congelada. Solo los parámetros LoRA (A y B) son entrenables.

### Paso 3: Inyectar LoRA en un modelo

```python
def inject_lora(model, target_modules, rank=8, alpha=16):
    for param in model.parameters():
        param.requires_grad = False

    lora_layers = {}
    for name, module in model.named_modules():
        if isinstance(module, nn.Linear):
            if any(t in name for t in target_modules):
                parent_name = ".".join(name.split(".")[:-1])
                child_name = name.split(".")[-1]
                parent = dict(model.named_modules())[parent_name]
                lora_linear = LinearWithLoRA(module, rank, alpha)
                setattr(parent, child_name, lora_linear)
                lora_layers[name] = lora_linear
    return lora_layers
```

Primero, congela cada parámetro del modelo. Después recorre el árbol del modelo, busca las capas lineales cuyos nombres coincidan con tus objetivos y reemplázalas por versiones envueltas en LoRA. Las matrices A y B de LoRA son los únicos parámetros entrenables de todo el modelo.

### Paso 4: Contar parámetros

```python
def count_parameters(model):
    total = sum(p.numel() for p in model.parameters())
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    frozen = total - trainable
    return {
        "total": total,
        "trainable": trainable,
        "frozen": frozen,
        "trainable_pct": 100 * trainable / total if total > 0 else 0
    }
```

### Paso 5: Fusionar los pesos de vuelta

```python
def merge_lora_weights(model):
    for name, module in model.named_modules():
        if isinstance(module, LinearWithLoRA):
            with torch.no_grad():
                merged = (
                    module.lora.A @ module.lora.B
                ) * module.lora.scaling
                module.linear.weight.data += merged.T
            parent_name = ".".join(name.split(".")[:-1])
            child_name = name.split(".")[-1]
            if parent_name:
                parent = dict(model.named_modules())[parent_name]
            else:
                parent = model
            setattr(parent, child_name, module.linear)
```

Tras la fusión, las capas LoRA desaparecen. El modelo tiene el mismo tamaño que el original, con la adaptación integrada en los pesos. Sin sobrecarga de inferencia.

### Paso 6: Cuantización QLoRA simulada

```python
def quantize_to_nf4(tensor, block_size=64):
    blocks = tensor.reshape(-1, block_size)
    scales = blocks.abs().max(dim=1, keepdim=True).values / 7.0
    scales = torch.clamp(scales, min=1e-8)
    quantized = torch.round(blocks / scales).clamp(-8, 7).to(torch.int8)
    return quantized, scales

def dequantize_from_nf4(quantized, scales, original_shape):
    dequantized = quantized.float() * scales
    return dequantized.reshape(original_shape)
```

Esto simula la cuantización de 4 bits mapeando los pesos a 16 niveles discretos dentro de bloques de 64. La QLoRA en producción usa la biblioteca bitsandbytes para NF4 real en GPU.

### Paso 7: Bucle de entrenamiento

```python
def train_lora(model, data, epochs=5, lr=1e-3, batch_size=4):
    optimizer = torch.optim.AdamW(
        [p for p in model.parameters() if p.requires_grad], lr=lr
    )
    criterion = nn.MSELoss()

    losses = []
    for epoch in range(epochs):
        epoch_loss = 0.0
        n_batches = 0
        indices = torch.randperm(len(data["inputs"]))

        for i in range(0, len(indices), batch_size):
            batch_idx = indices[i:i + batch_size]
            x = data["inputs"][batch_idx]
            y = data["targets"][batch_idx]

            output = model(x)
            loss = criterion(output, y)

            optimizer.zero_grad()
            loss.backward()
            optimizer.step()

            epoch_loss += loss.item()
            n_batches += 1

        avg_loss = epoch_loss / n_batches
        losses.append(avg_loss)

    return losses
```

### Paso 8: Demo completa

```python
def demo():
    torch.manual_seed(42)
    d_model = 256
    n_classes = 10

    model = nn.Sequential(
        nn.Linear(d_model, 512),
        nn.ReLU(),
        nn.Linear(512, 512),
        nn.ReLU(),
        nn.Linear(512, n_classes),
    )

    n_samples = 500
    x = torch.randn(n_samples, d_model)
    y = torch.randint(0, n_classes, (n_samples,))
    y_onehot = torch.zeros(n_samples, n_classes).scatter_(1, y.unsqueeze(1), 1.0)

    data = {"inputs": x, "targets": y_onehot}

    params_before = count_parameters(model)

    lora_layers = inject_lora(
        model, target_modules=["0", "2"], rank=8, alpha=16
    )

    params_after = count_parameters(model)

    losses = train_lora(model, data, epochs=20, lr=1e-3)

    merge_lora_weights(model)
    params_merged = count_parameters(model)

    return {
        "params_before": params_before,
        "params_after": params_after,
        "params_merged": params_merged,
        "losses": losses,
    }
```

La demo crea un modelo pequeño, inyecta LoRA en dos capas, lo entrena y fusiona los pesos de vuelta. El recuento de parámetros entrenables baja del total a ~1% durante el entrenamiento LoRA, y luego vuelve a la arquitectura original tras la fusión.

## Úsalo

Con el ecosistema de Hugging Face, LoRA sobre un modelo real se hace en unas 20 líneas:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import LoraConfig, get_peft_model, TaskType

model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-3.1-8B")
tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")

lora_config = LoraConfig(
    task_type=TaskType.CAUSAL_LM,
    r=16,
    lora_alpha=32,
    lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"],
)

model = get_peft_model(model, lora_config)
model.print_trainable_parameters()
```

Para QLoRA, añade la cuantización de bitsandbytes:

```python
from transformers import BitsAndBytesConfig

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.bfloat16,
    bnb_4bit_use_double_quant=True,
)

model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.1-8B",
    quantization_config=bnb_config,
    device_map="auto",
)

model = get_peft_model(model, lora_config)
```

Y eso es todo. Mismo bucle de entrenamiento. Mismo pipeline de datos. El modelo base ahora vive en 4 bits, los adaptadores LoRA se entrenan en fp16, y todo cabe en 6 GB.

Para entrenar con el Trainer de Hugging Face:

```python
from transformers import TrainingArguments, Trainer
from datasets import load_dataset

dataset = load_dataset("tatsu-lab/alpaca", split="train[:5000]")

training_args = TrainingArguments(
    output_dir="./lora-llama",
    num_train_epochs=3,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,
    learning_rate=2e-4,
    fp16=True,
    logging_steps=10,
    save_strategy="epoch",
    optim="paged_adamw_8bit",
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=dataset,
)

trainer.train()

model.save_pretrained("./lora-adapter")
```

El adaptador guardado ocupa 10-100 MB. El modelo base queda intacto. Puedes compartir adaptadores en el Hugging Face Hub sin redistribuir el modelo completo.

## Llévalo a producción

Esta lección produce:
- `outputs/prompt-lora-advisor.md` -- un prompt que te ayuda a decidir el rango de LoRA, los módulos objetivo y los hiperparámetros para tu tarea específica
- `outputs/skill-fine-tuning-guide.md` -- una skill que enseña a los agentes el árbol de decisión sobre cuándo y cómo hacer un ajuste fino

## Ejercicios

1. **Estudio de ablación del rango.** Ejecuta la demo con los rangos 2, 4, 8, 16, 32 y 64. Grafica la pérdida final frente al rango. Encuentra el punto de retornos decrecientes donde doblar el rango ya no reduce la pérdida a la mitad. Para una tarea de clasificación simple sobre características de 256 dimensiones, debería estar en torno a r=8-16.

2. **Comparación de módulos objetivo.** Modifica inject_lora para apuntar solo a la capa "0", solo a la capa "2", solo a la capa "4" y a las tres. Entrena cada variante durante 20 épocas. Compara la velocidad de convergencia y la pérdida final. Esto refleja la decisión real de apuntar a q_proj vs v_proj vs todas las capas lineales.

3. **Análisis del error de cuantización.** Toma las matrices de pesos del modelo entrenado antes y después de quantize_to_nf4 / dequantize_from_nf4. Calcula el error cuadrático medio, el error absoluto máximo y la correlación entre los pesos originales y los reconstruidos. Experimenta con valores de block_size de 32, 64, 128 y 256.

4. **Servicio multiadaptador.** Entrena dos adaptadores LoRA en subconjuntos distintos de los datos (índices pares vs índices impares). Guarda ambos adaptadores. Carga el modelo base una sola vez, intercambia los adaptadores y verifica que cada uno produce salidas diferentes para la misma entrada. Así es como los sistemas de producción sirven múltiples modelos con ajuste fino desde una sola base.

5. **Inferencia fusionada vs. sin fusionar.** Compara la salida del modelo LoRA antes y después de merge_lora_weights con las mismas 100 entradas. Verifica que las salidas son idénticas (dentro de una tolerancia de coma flotante de 1e-5). Después mide la velocidad de inferencia de ambas: la fusionada debería ser ligeramente más rápida, ya que es una sola multiplicación de matrices en lugar de dos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| LoRA | "Ajuste fino eficiente" | Low-Rank Adaptation: congelar los pesos base y entrenar dos matrices pequeñas A y B cuyo producto aproxima la actualización completa de pesos |
| QLoRA | "Ajuste fino en un portátil" | LoRA cuantizado: cargar el modelo base en NF4 de 4 bits, entrenar adaptadores LoRA en fp16 encima, lo que permite ajuste fino de 7B en 6 GB de VRAM |
| Rango (r) | "Cuánto puede aprender el modelo" | La dimensión interna de las matrices A y B; controla la expresividad frente a la cantidad de parámetros |
| Alpha | "Tasa de aprendizaje de LoRA" | Factor de escala aplicado a la salida de LoRA; $\alpha/r$ escala la contribución de la adaptación a la salida final |
| NF4 | "Cuantización de 4 bits" | Normal Float 4: un tipo de dato de 4 bits con niveles de cuantización en los cuantiles de la distribución normal, óptimo para pesos de redes neuronales |
| Adaptador | "La pequeña parte entrenada" | Las matrices A y B de LoRA guardadas como un archivo separado (10-100 MB), que se puede cargar sobre cualquier copia del modelo base |
| Módulos objetivo | "A qué capas aplicar LoRA" | Las capas lineales específicas (q_proj, v_proj, etc.) donde se inyectan los adaptadores LoRA |
| Fusión | "Hornearlo en los pesos" | Calcular $W + (\alpha/r) \cdot BA$ y reemplazar el peso original, eliminando la sobrecarga del adaptador en la inferencia |
| Optimizadores paginados | "No OOM durante el entrenamiento" | Descargar los estados del optimizador (momento y varianza de Adam) a la CPU cuando se agota la memoria de la GPU |
| Olvido catastrófico | "El ajuste fino perjudicó las demás tareas" | Cuando actualizar todos los pesos hace que el modelo pierda capacidades aprendidas previamente |

## Lecturas adicionales

- Hu et al., "LoRA: Low-Rank Adaptation of Large Language Models" (2021) -- el artículo original que introduce el método de descomposición de bajo rango, probado en GPT-3 175B con rangos tan bajos como 4
- Dettmers et al., "QLoRA: Efficient Finetuning of Quantized Language Models" (2023) -- introduce NF4, la doble cuantización y los optimizadores paginados, permitiendo ajuste fino de 65B en una sola GPU de 48 GB
- Documentación de la biblioteca PEFT (huggingface.co/docs/peft) -- la biblioteca estándar para LoRA, QLoRA y otros métodos de eficiencia de parámetros en el ecosistema de Hugging Face
- Yadav et al., "TIES-Merging: Resolving Interference When Merging Models" (2023) -- técnicas para combinar múltiples adaptadores LoRA sin degradación de calidad
- [Rafailov et al., "Direct Preference Optimization: Your Language Model is Secretly a Reward Model" (NeurIPS 2023)](https://arxiv.org/abs/2305.18290) -- derivación de DPO; la etapa de ajuste por preferencias que sigue a SFT, sin necesidad de modelo de recompensa.
- [Documentación de TRL](https://huggingface.co/docs/trl/) -- referencia oficial de `SFTTrainer`, `DPOTrainer`, `KTOTrainer` y de la superficie de integración con PEFT/bitsandbytes/Unsloth.
- [Documentación de Unsloth](https://docs.unsloth.ai/) -- kernels fusionados que duplican el rendimiento del ajuste fino y reducen la memoria a la mitad; la capa de rendimiento bajo TRL.
- [Documentación de Axolotl](https://axolotl-ai-cloud.github.io/axolotl/) -- trainer multi-GPU SFT/DPO/QLoRA configurado con YAML; la alternativa de configuración como código a los scripts escritos a mano.