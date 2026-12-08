# Transfer Learning & Fine-Tuning

> Alguien más gastó un millón de horas de GPU enseñándole a una red cómo se ven los bordes, las texturas y las partes de los objetos. Antes de entrenar las tuyas, deberías pedir prestadas esas características.

**Type:** Build
**Languages:** Python
**Prerequisites:** Fase 4 Lección 03 (CNNs), Fase 4 Lección 04 (Clasificación de imágenes)
**Time:** ~75 minutos

## Objetivos de aprendizaje

- Distinguir la extracción de características del fine-tuning y elegir la adecuada según el tamaño del dataset, la distancia entre dominios y el presupuesto de cómputo
- Cargar un backbone preentrenado, reemplazar su cabeza clasificadora y entrenar solo la cabeza hasta una línea base funcional en menos de 20 líneas
- Descongelar capas de forma progresiva con learning rates discriminativos, de modo que las características genéricas de las primeras capas reciban actualizaciones más pequeñas que las específicas de la tarea en las últimas capas
- Diagnosticar los tres errores comunes: la deriva de características por un LR demasiado alto en los bloques descongelados, el colapso de las estadísticas de BN en datasets diminutos y el olvido catastrófico

## El problema

Entrenar un ResNet-50 en ImageNet cuesta alrededor de 2.000 horas de GPU. Muy pocos equipos tienen ese presupuesto para cada tarea que ponen en producción. Lo que casi todos los equipos realmente ponen en producción es un backbone preentrenado con una cabeza nueva entrenada sobre unos cientos o unos pocos miles de imágenes específicas de la tarea.

Esto no es un atajo. El primer bloque conv de cualquier CNN entrenada en ImageNet aprende bordes y filtros tipo Gabor. Los siguientes bloques aprenden texturas y motivos simples. Los bloques intermedios aprenden partes de objetos. Los bloques finales aprenden combinaciones que empiezan a parecerse a las 1.000 categorías de ImageNet. El primer 90% de esa jerarquía se transfiere casi sin cambios a imágenes médicas, inspección industrial, datos satelitales y todas las demás tareas de visión — porque la naturaleza tiene un vocabulario limitado de bordes y texturas. El último 10% es lo que de verdad entrenas.

Hacer bien la transferencia implica tres bugs que te esperan: destruir las características preentrenadas con un learning rate demasiado alto, dejar al modelo sin información congelando demasiado, y dejar que las estadísticas acumuladas de BatchNorm deriven hacia un dataset diminuto del que el resto de la red nunca aprendió. Esta lección recorre cada uno de ellos a propósito.

## El concepto

### Extracción de características vs fine-tuning

Dos regímenes, elegidos según cuánto confíes en las características preentrenadas y cuántos datos tengas.

```mermaid
flowchart TB
    subgraph FE["Feature extraction — backbone frozen"]
        FE1["Pretrained backbone<br/>(no gradient)"] --> FE2["New head<br/>(trained)"]
    end
    subgraph FT["Fine-tuning — end-to-end"]
        FT1["Pretrained backbone<br/>(tiny LR)"] --> FT2["New head<br/>(normal LR)"]
    end

    style FE1 fill:#e5e7eb,stroke:#6b7280
    style FE2 fill:#dcfce7,stroke:#16a34a
    style FT1 fill:#fef3c7,stroke:#d97706
    style FT2 fill:#dcfce7,stroke:#16a34a
```

Reglas generales:

| Tamaño del dataset | Distancia entre dominios | Receta |
|--------------|-----------------|--------|
| < 1k imágenes | cerca de ImageNet | Congelar el backbone, entrenar solo la cabeza |
| 1k-10k | cerca | Congelar las primeras 2-3 etapas, hacer fine-tuning del resto |
| 10k-100k | cualquiera | Fine-tuning extremo a extremo con LR discriminativo |
| 100k+ | lejos | Fine-tuning de todo; considerar entrenar desde cero si el dominio es lo bastante lejano |

"Cerca de ImageNet" significa, aproximadamente, fotos RGB naturales con contenido tipo objetos. Las tomografías (CT) médicas, las imágenes satelitales aéreas y la microscopía son dominios lejanos — las características todavía ayudan, pero tendrás que dejar que más capas se adapten.

### Por qué congelar funciona

Las características de ImageNet que aprende una CNN no están especializadas en las 1.000 categorías. Están especializadas en las estadísticas de las imágenes naturales: bordes en orientaciones específicas, texturas, patrones de contraste, primitivas de forma. Esas estadísticas son estables en casi todos los dominios visuales que un humano pueda nombrar. Por eso un modelo entrenado en ImageNet y evaluado en zero-shot sobre CIFAR-10 con solo una nueva cabeza lineal (sin fine-tuning del backbone) alcanza una precisión por encima del 80%. La cabeza está aprendiendo cuáles de las características ya aprendidas ponderar para esta tarea.

### Learning rates discriminativos

Cuando descongeles, las primeras capas deberían entrenar más lento que las últimas. Las primeras capas codifican características genéricas que quieres preservar; las últimas codifican estructura específica de la tarea que necesitas mover bastante.

```
Typical recipe:

  stage 0 (stem + first group): lr = base_lr / 100    (mostly fixed)
  stage 1:                       lr = base_lr / 10
  stage 2:                       lr = base_lr / 3
  stage 3 (last backbone group): lr = base_lr
  head:                          lr = base_lr  (or slightly higher)
```

En PyTorch esto es solo una lista de grupos de parámetros pasada al optimizador. Un modelo, cinco learning rates, cero código extra.

### El problema de BatchNorm

Las capas de BN contienen los buffers `running_mean` y `running_var`, calculados sobre ImageNet. Si tu tarea tiene una distribución de píxeles distinta — otra iluminación, otro sensor, otro espacio de color —, esos buffers están mal. Tres opciones, en orden de preferencia:

1. **Fine-tuning con BN en modo train.** Deja que BN actualice sus estadísticas acumuladas junto con todo lo demás. La opción por defecto cuando el dataset de la tarea es de tamaño mediano (>= 5k ejemplos).
2. **Congelar BN en modo eval.** Conserva las estadísticas de ImageNet y entrena solo los pesos. Es lo correcto cuando tu dataset es lo bastante pequeño como para que la media móvil de BN sea ruidosa.
3. **Reemplazar BN con GroupNorm.** Elimina por completo el problema de la media móvil. Se usa en backbones de detección y segmentación donde el tamaño de batch por GPU es diminuto.

Hacer esto mal reduce la precisión en un 5-15% sin avisar.

### Diseño de la cabeza

La cabeza clasificadora consiste en 1-3 capas lineales más un dropout opcional. Todos los backbones de torchvision vienen con una cabeza por defecto que reemplazas:

```
backbone.fc = nn.Linear(backbone.fc.in_features, num_classes)          # ResNet
backbone.classifier[1] = nn.Linear(..., num_classes)                    # EfficientNet, MobileNet
backbone.heads.head = nn.Linear(..., num_classes)                       # torchvision ViT
```

Para datasets pequeños, suele bastar una única capa lineal. Añadir una capa oculta (Linear -> ReLU -> Dropout -> Linear) ayuda cuando la distribución de la tarea está más lejos de la distribución de entrenamiento del backbone.

### Decaimiento de LR por capa

Una versión más suave del LR discriminativo usada en el fine-tuning moderno (BEiT, DINOv2, fine-tunes de ViT-B). En lugar de agrupar capas en etapas, dale a cada capa un LR ligeramente menor que el de la capa superior:

```math
\text{lr\_layer}_k = \text{base\_lr} \cdot \text{decay}^{L - k}
```

Con decay = 0.75 y L = 12 bloques de transformer, el primer bloque entrena a `0.75^11 ≈ 0.04x` del LR de la cabeza. Importa más en los fine-tunes de transformers que en las CNN, donde los LR agrupados por etapas suelen bastar.

### Qué evaluar

Los entrenamientos con transfer learning necesitan dos números que no registrarías en una ejecución desde cero:

- **Precisión solo con preentrenamiento** — la precisión de la cabeza con el backbone congelado. Este es tu piso.
- **Precisión tras fine-tuning** — el mismo modelo después de entrenar extremo a extremo. Este es tu techo.

Si la precisión tras fine-tuning queda por debajo de la de solo preentrenamiento, tienes un bug de learning rate o de BN. Imprime siempre ambas.

```figure
transfer-learning
```

## Constrúyelo

### Paso 1: Cargar un backbone preentrenado e inspeccionarlo

```python
import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

backbone = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
print(backbone)
print()
print("classifier head:", backbone.fc)
print("feature dim:", backbone.fc.in_features)
```

`ResNet18` tiene cuatro etapas (`layer1..layer4`) además de un stem y una cabeza `fc`. Todos los backbones de clasificación de torchvision tienen una estructura análoga.

### Paso 2: Extracción de características — congelar todo, reemplazar la cabeza

```python
def make_feature_extractor(num_classes=10):
    model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
    for p in model.parameters():
        p.requires_grad = False
    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model

model = make_feature_extractor(num_classes=10)
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
frozen = sum(p.numel() for p in model.parameters() if not p.requires_grad)
print(f"trainable: {trainable:>10,}")
print(f"frozen:    {frozen:>10,}")
```

Solo `model.fc` es entrenable. El backbone es un extractor de características congelado.

### Paso 3: Fine-tuning discriminativo

Una utilidad que construye grupos de parámetros con learning rates por etapa.

```python
def discriminative_param_groups(model, base_lr=1e-3, decay=0.3):
    stages = [
        ["conv1", "bn1"],
        ["layer1"],
        ["layer2"],
        ["layer3"],
        ["layer4"],
        ["fc"],
    ]
    groups = []
    for i, names in enumerate(stages):
        lr = base_lr * (decay ** (len(stages) - 1 - i))
        params = [p for n, p in model.named_parameters()
                  if any(n.startswith(k) for k in names)]
        if params:
            groups.append({"params": params, "lr": lr, "name": "_".join(names)})
    return groups

model = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
model.fc = nn.Linear(model.fc.in_features, 10)
for p in model.parameters():
    p.requires_grad = True

groups = discriminative_param_groups(model)
for g in groups:
    print(f"{g['name']:>10s}  lr={g['lr']:.2e}  params={sum(p.numel() for p in g['params']):>8,}")
```

`decay=0.3` significa que cada etapa entrena al 30% de la tasa de la siguiente. `fc` recibe `base_lr`, `layer4` recibe `0.3 * base_lr`, `conv1` recibe `0.3^5 * base_lr ≈ 0.00243 * base_lr`. Suena extremo; empíricamente funciona.

### Paso 4: Manejo de BatchNorm

Un helper para congelar las estadísticas acumuladas de BN sin congelar sus pesos.

```python
def freeze_bn_stats(model):
    for m in model.modules():
        if isinstance(m, (nn.BatchNorm1d, nn.BatchNorm2d, nn.BatchNorm3d)):
            m.eval()
            for p in m.parameters():
                p.requires_grad = False
    return model
```

Llámalo después de poner `model.train()` al comienzo de cada época. `model.train()` pasa todo a modo train; esto lo revierte solo para las capas de BN.

### Paso 5: Un bucle mínimo de fine-tuning extremo a extremo

```python
from torch.optim import SGD
from torch.utils.data import DataLoader
from torch.optim.lr_scheduler import CosineAnnealingLR
import torch.nn.functional as F

def fine_tune(model, train_loader, val_loader, device, epochs=5, base_lr=1e-3, freeze_bn=False):
    model = model.to(device)
    groups = discriminative_param_groups(model, base_lr=base_lr)
    optimizer = SGD(groups, momentum=0.9, weight_decay=1e-4, nesterov=True)
    scheduler = CosineAnnealingLR(optimizer, T_max=epochs)

    for epoch in range(epochs):
        model.train()
        if freeze_bn:
            freeze_bn_stats(model)
        tr_loss, tr_correct, tr_total = 0.0, 0, 0
        for x, y in train_loader:
            x, y = x.to(device), y.to(device)
            logits = model(x)
            loss = F.cross_entropy(logits, y, label_smoothing=0.1)
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            tr_loss += loss.item() * x.size(0)
            tr_total += x.size(0)
            tr_correct += (logits.argmax(-1) == y).sum().item()
        scheduler.step()

        model.eval()
        va_total, va_correct = 0, 0
        with torch.no_grad():
            for x, y in val_loader:
                x, y = x.to(device), y.to(device)
                pred = model(x).argmax(-1)
                va_total += x.size(0)
                va_correct += (pred == y).sum().item()
        print(f"epoch {epoch}  train {tr_loss/tr_total:.3f}/{tr_correct/tr_total:.3f}  "
              f"val {va_correct/va_total:.3f}")
    return model
```

Cinco épocas con la receta de arriba sobre CIFAR-10 llevan `ResNet18-IMAGENET1K_V1` de una precisión zero-shot con linear probe de ~70% a una precisión de ~93% tras fine-tuning. La cabeza sola se estancaría en torno al 86% sin tocar nunca el backbone.

### Paso 6: Descongelamiento progresivo

Un cronograma que descongela una etapa por época, desde el final hacia el principio. Mitiga la deriva de características a costa de algunas épocas extra.

```python
def progressive_unfreeze_schedule(model):
    stages = ["layer4", "layer3", "layer2", "layer1"]
    yielded = set()

    def start():
        for p in model.parameters():
            p.requires_grad = False
        for p in model.fc.parameters():
            p.requires_grad = True

    def unfreeze(epoch):
        if epoch < len(stages):
            name = stages[epoch]
            yielded.add(name)
            for n, p in model.named_parameters():
                if n.startswith(name):
                    p.requires_grad = True
            return name
        return None

    return start, unfreeze
```

Llama a `start()` una vez antes de la primera época. Llama a `unfreeze(epoch)` al inicio de cada época. Reconstruye el optimizador cada vez que cambia el conjunto de parámetros entrenables; de lo contrario, los parámetros congelados aún conservan momentos en caché que lo confunden.

## Úsalo

Para la mayoría de las tareas reales, `torchvision.models` + tres líneas es suficiente. La maquinaria más pesada de arriba cobra importancia cuando te encuentras con los problemas que los valores por defecto de las librerías no pueden arreglar.

```python
from torchvision.models import resnet50, ResNet50_Weights

model = resnet50(weights=ResNet50_Weights.IMAGENET1K_V2)
model.fc = nn.Linear(model.fc.in_features, num_classes)
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4, weight_decay=1e-4)
```

Otros dos valores por defecto de nivel de producción:

- `timm` trae ~800 backbones de visión preentrenados con una API consistente (`timm.create_model("resnet50", pretrained=True, num_classes=10)`). Para cualquier fine-tune más allá del zoo de torchvision, es el estándar.
- Para transformers, `transformers.AutoModelForImageClassification.from_pretrained(name, num_labels=N)` te da ViT / BEiT / DeiT con la misma semántica de carga que los modelos de texto.

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-fine-tune-planner.md` — un prompt que elige entre extracción de características, descongelamiento progresivo y fine-tuning extremo a extremo según el tamaño del dataset, la distancia entre dominios y el presupuesto de cómputo.
- `outputs/skill-freeze-inspector.md` — una skill que, dado un modelo de PyTorch, reporta qué parámetros son entrenables, qué capas de BatchNorm están en modo eval y si al optimizador se le están pasando realmente los parámetros entrenables.

## Ejercicios

1. **(Fácil)** Entrena un `ResNet18` como linear probe (backbone congelado) y como fine-tune completo sobre el mismo dataset synthetic-CIFAR. Reporta ambas precisiones lado a lado. Explica qué brecha te dice que las características transfieren bien y cuál te dice que no.
2. **(Intermedio)** Introduce un bug a propósito: pon `base_lr = 1e-1` en la etapa del backbone en lugar de en la cabeza. Muestra cómo la pérdida de entrenamiento explota y luego se recupera al aplicar el helper `discriminative_param_groups`. Registra el LR al que cada etapa empieza a divergir.
3. **(Difícil)** Toma un dataset de imágenes médicas (p. ej. CheXpert-small, PatchCamelyon o HAM10000) y compara tres regímenes: (a) backbone preentrenado en ImageNet, congelado, + cabeza lineal; (b) preentrenado en ImageNet con fine-tune extremo a extremo; (c) entrenamiento desde cero. Reporta precisión y costo de cómputo para cada uno. ¿A partir de qué tamaño de dataset el entrenamiento desde cero se vuelve competitivo?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Extracción de características | "Congelar y entrenar la cabeza" | Parámetros del backbone congelados; solo la nueva cabeza clasificadora recibe gradiente |
| Fine-tuning | "Reentrenar extremo a extremo" | Todos los parámetros entrenables, normalmente con un LR mucho menor que en el entrenamiento desde cero |
| LR discriminativo | "LR menor para las primeras capas" | Grupos de parámetros del optimizador donde el LR de las primeras etapas es una fracción del LR de las últimas |
| Decaimiento de LR por capa | "Gradiente suave de LR" | LR por capa multiplicado por decay^(L - k); común en los fine-tunes de transformers |
| Olvido catastrófico | "El modelo perdió ImageNet" | Un LR demasiado alto sobrescribe las características preentrenadas antes de que se haya aprendido la señal de la nueva tarea |
| Deriva de estadísticas de BN | "La running mean está mal" | running_mean/var de BatchNorm calculadas sobre una distribución distinta a la de la tarea actual, dañando la precisión en silencio |
| Linear probe | "Backbone congelado + cabeza lineal" | Evaluación de las características preentrenadas — precisión del mejor clasificador lineal sobre la representación congelada |
| Colapso catastrófico | "Todo predice una clase" | Ocurre al hacer fine-tuning con un LR lo bastante alto como para destruir las características antes de que los gradientes de la cabeza puedan estabilizar |

## Lecturas adicionales

- [How transferable are features in deep neural networks? (Yosinski et al., 2014)](https://arxiv.org/abs/1411.1792) — el artículo que cuantificó la transferibilidad de las características entre capas
- [Universal Language Model Fine-tuning (ULMFiT, Howard & Ruder, 2018)](https://arxiv.org/abs/1801.06146) — la receta original de LR discriminativo / descongelamiento progresivo; las ideas se transfieren directamente a visión
- [Documentación de timm](https://huggingface.co/docs/timm) — la referencia para los backbones de visión modernos y los valores exactos de fine-tune con los que se entrenaron
- [A Simple Framework for Linear-Probe Evaluation (Kornblith et al., 2019)](https://arxiv.org/abs/1805.08974) — por qué importa la precisión del linear probe y cómo reportarla correctamente