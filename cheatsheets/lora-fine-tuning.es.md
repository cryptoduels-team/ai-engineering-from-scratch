---
id: lora-fine-tuning
title: Fine-Tuning with LoRA
code: FT
subtitle: Añade adaptadores LoRA, usa QLoRA con 4 bits y enmascara etiquetas en SFT. PyTorch, PEFT y bitsandbytes.
hue: 310
sources: phases/11-llm-engineering/08-fine-tuning-lora, phases/10-llms-from-scratch/06-instruction-tuning-sft, phases/19-capstone-projects/38-classifier-finetuning, phases/19-capstone-projects/39-instruction-tuning-sft
source_hash: e5edb281987b0b15
---

## Tareas
type: task-table
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/19-capstone-projects/39-instruction-tuning-sft/code/main.py, phases/19-capstone-projects/38-classifier-finetuning/code/main.py

| Tarea | Código |
|---|---|
| Añadir LoRA a un modelo | `model = get_peft_model(model, lora_config)` |
| Mostrar la parte entrenable | `model.print_trainable_parameters()` |
| Cargar la base en 4 bits | `BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4")` |
| Contar parámetros entrenables | `count_parameters(model)` |
| Guardar solo el adaptador | `model.save_pretrained("./lora-adapter")` |
| Mezclar el adaptador en W | `merge_lora_weights(model)` |
| Saltar etiquetas enmascaradas en la pérdida | `F.cross_entropy(..., ignore_index=ignore_index)` |
| Entrenamiento solo de cabeza | `freeze_body(model)` |

## Vía LoRA en una capa
type: architecture
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md

```arch
node | x | 1,1 | Entrada x |
node | w | 2,1 | W congelada | out x in
node | a | 2,2 | A | r x in, init gaussiana
node | b | 3,2 | B | out x r, init en cero
node | s | 4,2 | Escala | alpha / r
node | add | 4,1 | Suma | Wx + BAx escalado
node | y | 5,1 | Salida y |
node | m | 5,2 | W' | W + (alpha/r) BA
edge | x | w |
edge | x | a |
edge | a | b |
edge | b | s |
edge | w | add |
edge | s | add |
edge | add | y |
edge | s | m | fusiona
```

## LoRA desde cero
type: annotated-code
lang: python
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/11-llm-engineering/08-fine-tuning-lora/code/lora.py

```python
class LoRALayer(nn.Module):
    def __init__(self, in_features, out_features, rank=8, alpha=16):
        super().__init__()
        self.scaling = alpha / rank  # alpha / r
        self.A = nn.Parameter(torch.randn(in_features, rank) * (1 / math.sqrt(rank)))
        self.B = nn.Parameter(torch.zeros(rank, out_features))  # BA empieza en cero
    def forward(self, x):
        return (x @ self.A @ self.B) * self.scaling  # actualización escalada de bajo rango

class LinearWithLoRA(nn.Module):
    # __init__ envuelve linear y crea self.lora
        for param in self.linear.parameters():
            param.requires_grad = False  # congela W
    def forward(self, x):
        return self.linear(x) + self.lora(x)  # Wx + BAx escalado
```

## QLoRA con PEFT
type: annotated-code
lang: python
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md

```python
bnb_config = BitsAndBytesConfig(load_in_4bit=True,  # base de 4 bits
    bnb_4bit_quant_type="nf4",  # niveles NF4
    bnb_4bit_compute_dtype=torch.bfloat16,
    bnb_4bit_use_double_quant=True)  # cuantiza también las escalas
model = AutoModelForCausalLM.from_pretrained("<model>",
    quantization_config=bnb_config, device_map="auto")
lora_config = LoraConfig(task_type=TaskType.CAUSAL_LM, r=16,
    lora_alpha=32, lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"])  # consulta y valor
model = get_peft_model(model, lora_config)  # añade A y B
model.save_pretrained("./lora-adapter")  # adaptador de 10-100 MB
```

## Un paso de entrenamiento SFT
type: flow
from: phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md, phases/19-capstone-projects/39-instruction-tuning-sft/code/main.py

1. **Template**: cada par se vuelve `<INST> instruction <RESP> response`.
2. **Tokenizar**: ids de byte más `INST_ID = 256`, `RESP_ID = 257`, `PAD_ID = 258`.
3. **Collate**: `sft_collate` rellena cada lote hasta su secuencia más larga.
4. **Máscara**: las etiquetas reciben `-100` en instrucción, padding y el límite.
5. **Forward**: el modelo ve la secuencia completa, instrucción incluida.
6. **Pérdida**: `shifted_loss` predice la posición i+1 con `ignore_index=-100`.
7. **Actualización**: Adam actualiza los parámetros entrenables. Se mide la coincidencia exacta cada cinco épocas.

## Fórmulas clave
type: concepts
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/10-llms-from-scratch/06-instruction-tuning-sft/docs/en.md

- **Forward LoRA**: $y = Wx + BAx$ con $W$ congelado.
- **Actualización escalada**: $y = Wx + \frac{\alpha}{r} \cdot BAx$
- **Conteo de parámetros**: rango $r$ entrena $2 \cdot r \cdot d$ parámetros en vez de $d^2$.
- **Ejemplo**: $r=16$ en 4096x4096 entrena 131,072 de 16,777,216. Eso es 0.78%.
- **Fusión**: $W' = W + (\alpha/r) \cdot BA$. Mismo tamaño, sin sobrecarga de inferencia.
- **Memoria de ajuste completo**: 8B en fp16 son unos 56GB con gradientes y estados de Adam.

## Valores por defecto
type: defaults
from: phases/11-llm-engineering/08-fine-tuning-lora/outputs/skill-fine-tuning-guide.md, phases/11-llm-engineering/08-fine-tuning-lora/outputs/prompt-lora-advisor.md, phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/10-llms-from-scratch/06-instruction-tuning-sft/docs/en.md

| Ajuste | Defecto | Nota |
|---|---|---|
| r | 16 | arranque seguro para la mayoría de tareas |
| lora_alpha | 32 | 2 x rango, alpha = rango es conservador |
| lora_dropout | 0.05 | 0.1 bajo 5K ejemplos |
| target_modules | q_proj, v_proj | añade más solo si la calidad es baja |
| Tasa de aprendizaje QLoRA | 2e-4 | más alta que el ajuste completo |
| Tasa de aprendizaje LoRA fp16 | 5e-5 | más baja que QLoRA |
| Tasa de aprendizaje SFT completo | 2e-5 | Llama 2 Chat, 15x bajo el pre-entrenamiento |
| Épocas | 1-3 | más, riesgo de sobreajuste |

## Solución de problemas
type: troubleshooting
from: phases/11-llm-engineering/08-fine-tuning-lora/outputs/skill-fine-tuning-guide.md, phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/10-llms-from-scratch/06-instruction-tuning-sft/docs/en.md, phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdidas NaN en Llama | Falta el token de relleno | Configúralo |
| La pérdida no baja | tasa de aprendizaje demasiado baja para LoRA | prueba 2e-4 |
| La pérdida cae, la calidad de evaluación es mala | sobreajuste | menos épocas, más dropout, más datos |
| Bajo rendimiento en tareas complejas | Rango bajo o capas mal elegidas | Prueba r=32 o añade capas MLP |
| Las skills generales caen tras el SFT | tasa de aprendizaje demasiado alta | usa 1e-5 a 5e-5 y 1-3 épocas |
| El modelo predice la instrucción | falta máscara de pérdida | pon `-100` en instrucción y padding |
| OOM en secuencias largas | los estados del optimizador exceden la memoria GPU | usa `optim="paged_adamw_8bit"` |

## Abreviaturas
type: glossary
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/10-llms-from-scratch/06-instruction-tuning-sft/docs/en.md

- **LoRA**: Low-Rank Adaptation. Congela W, entrena A y B.
- **QLoRA**: LoRA cuantizado. Base 4-bit NF4, adaptadores fp16.
- **NF4**: Normal Float 4. 16 niveles en cuantiles normales.
- **PEFT**: librería de Hugging Face para LoRA, QLoRA, DoRA e IA3.
- **TRL**: entrenadores de Hugging Face para SFT, DPO, GRPO, PPO y ORPO.
- **SFT**: ajuste fino supervisado con pares de instrucciones y respuestas.
- **ChatML**: formato de roles con los tokens `<|im_start|>` y `<|im_end|>`.
- **Cuantización doble**: cuantiza las escalas por bloque a fp8.

## Preguntas
type: qa
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/19-capstone-projects/39-instruction-tuning-sft/docs/en.md, phases/11-llm-engineering/08-fine-tuning-lora/outputs/skill-fine-tuning-guide.md

- **¿Por qué B es cero en la init?** BA arranca en cero. El entrenamiento arranca desde el comportamiento original.
- **¿Qué hace alpha?** Escala la actualización por alpha / r, aparte de la tasa de aprendizaje base.
- **¿Fusionar o mantener por separado?** Por separado para servir muchas tareas. Fusionado para un solo modelo.
- **¿Por qué enmascarar la instrucción?** Sin máscara, el modelo aprende a predecir la instrucción y la señal de la respuesta se encoge.
- **¿Cuándo no hacer ajuste fino?** Cuando un prompt sirve, cuando necesitas hechos (usa RAG) o bajo 500 ejemplos.

## Consejos
type: tips
from: phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md, phases/11-llm-engineering/08-fine-tuning-lora/outputs/skill-fine-tuning-guide.md, phases/19-capstone-projects/38-classifier-finetuning/docs/en.md, phases/10-llms-from-scratch/06-instruction-tuning-sft/docs/en.md

- Prueba ingeniería de prompts primero, luego RAG, luego ajuste fino.
- Evalúa cada 100 pasos con datos reservados y guarda el mejor punto de control.
- Compara base más prompt contra base más LoRA en 200+ ejemplos retenidos.
- Con 800 ejemplos, entrena solo la cabeza con el body congelado.
- Sigue la pérdida del texto en bruto. Una subida sobre 10-15% significa que el SFT es demasiado agresivo.

## Elige un método
type: command-table
from: phases/11-llm-engineering/08-fine-tuning-lora/outputs/prompt-lora-advisor.md, phases/11-llm-engineering/08-fine-tuning-lora/docs/en.md

| Opción | Úsala cuando |
|---|---|
| Ajuste completo, unos 56GB para 7B | VRAM >= 2x el tamaño del modelo en fp16 |
| LoRA sobre base fp16, unos 18GB | VRAM >= el tamaño del modelo en fp16 |
| QLoRA sobre base 4-bit, unos 6GB | VRAM >= tamaño del modelo / 4 |
| `r=16` | tareas multi-dominio, seguir instrucciones, chat |
| `r=32` | generación de código, razonamiento complejo, matemáticas |
