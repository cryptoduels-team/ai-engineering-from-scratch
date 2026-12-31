---
name: skill-pytorch-patterns
description: Patrones de referencia para entrenamiento, evaluación y despliegue en PyTorch
version: 1.0.0
phase: 03
lesson: 11
tags: [pytorch, training, deep-learning, gpu, patterns]
---

## Bucle de entrenamiento canónico

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = Model().to(device)
criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=0.01)

for epoch in range(num_epochs):
    model.train()
    for inputs, targets in train_loader:
        inputs, targets = inputs.to(device), targets.to(device)
        optimizer.zero_grad()
        outputs = model(inputs)
        loss = criterion(outputs, targets)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
        optimizer.step()

    model.eval()
    with torch.no_grad():
        for inputs, targets in val_loader:
            inputs, targets = inputs.to(device), targets.to(device)
            outputs = model(inputs)
```

## Entrenamiento con precisión mixta

```python
from torch.amp import autocast, GradScaler

scaler = GradScaler()
for inputs, targets in train_loader:
    inputs, targets = inputs.to(device), targets.to(device)
    optimizer.zero_grad()
    with autocast(device_type="cuda"):
        outputs = model(inputs)
        loss = criterion(outputs, targets)
    scaler.scale(loss).backward()
    scaler.step(optimizer)
    scaler.update()
```

Úsalo cuando: entrenes en GPU con hardware compatible con float16 (V100, A100, H100, RTX 3090+). Espera ~1,5-2x de aceleración y ~50% de reducción de memoria.

## Acumulación de gradientes

```python
accumulation_steps = 4
optimizer.zero_grad()
for i, (inputs, targets) in enumerate(train_loader):
    inputs, targets = inputs.to(device), targets.to(device)
    outputs = model(inputs)
    loss = criterion(outputs, targets) / accumulation_steps
    loss.backward()
    if (i + 1) % accumulation_steps == 0:
        optimizer.step()
        optimizer.zero_grad()
```

Úsalo cuando: el tamaño de lote efectivo necesite ser mayor de lo que permite la memoria de la GPU. Dividir la pérdida por accumulation_steps mantiene coherente la escala del gradiente.

## Guardar y cargar

```python
torch.save({
    "epoch": epoch,
    "model_state_dict": model.state_dict(),
    "optimizer_state_dict": optimizer.state_dict(),
    "loss": loss.item(),
}, "checkpoint.pt")

checkpoint = torch.load("checkpoint.pt", weights_only=True)
model.load_state_dict(checkpoint["model_state_dict"])
optimizer.load_state_dict(checkpoint["optimizer_state_dict"])
```

Guarda siempre el estado del optimizador para reanudar el entrenamiento. Para solo inferencia, guarda justo `model.state_dict()`.

## Dataset propio

```python
class CustomDataset(torch.utils.data.Dataset):
    def __init__(self, data_dir, transform=None):
        self.samples = self._load_samples(data_dir)
        self.transform = transform

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        x, y = self.samples[idx]
        if self.transform:
            x = self.transform(x)
        return x, y

    def _load_samples(self, data_dir):
        ...
```

## Configuración de DataLoader

```python
train_loader = torch.utils.data.DataLoader(
    dataset,
    batch_size=64,
    shuffle=True,
    num_workers=4,
    pin_memory=True,
    drop_last=True,
    persistent_workers=True,
)
```

| Parámetro | Qué hace | Cuándo usarlo |
|-----------|-------------|-------------|
| num_workers=4 | Carga de datos en paralelo | Siempre en máquinas multinúcleo |
| pin_memory=True | Memoria CPU con páginas fijadas | Cuando entrenas en GPU |
| drop_last=True | Descarta el último lote incompleto | Cuando usas BatchNorm |
| persistent_workers=True | Mantiene vivos los workers entre épocas | Cuando num_workers > 0 |

## Programadores de tasa de aprendizaje

```python
scheduler = torch.optim.lr_scheduler.OneCycleLR(
    optimizer,
    max_lr=1e-3,
    total_steps=num_epochs * len(train_loader),
    pct_start=0.1,
)

for epoch in range(num_epochs):
    for inputs, targets in train_loader:
        ...
        optimizer.step()
        scheduler.step()
```

OneCycleLR: el mejor valor por defecto para la mayoría de tareas. Calienta hasta max_lr y luego decae en coseno. Llama a `scheduler.step()` después de cada lote, no de cada época.

## Inicialización de pesos

```python
def init_weights(module):
    if isinstance(module, nn.Linear):
        nn.init.kaiming_normal_(module.weight, nonlinearity="relu")
        if module.bias is not None:
            nn.init.zeros_(module.bias)
    elif isinstance(module, nn.Conv2d):
        nn.init.kaiming_normal_(module.weight, mode="fan_out", nonlinearity="relu")

model.apply(init_weights)
```

## Modo de inferencia

```python
model.eval()

with torch.inference_mode():
    outputs = model(inputs)
```

`torch.inference_mode()` es más rápido que `torch.no_grad()` porque desactiva autograd por completo en lugar de limitarse a suprimir el cálculo de gradientes.

## Lista de errores comunes

1. Aplicar softmax antes de CrossEntropyLoss (incluye log_softmax internamente)
2. Olvidar llamar a model.eval() durante la validación
3. Olvidar mover los tensores al mismo dispositivo que el modelo
4. No llamar a optimizer.zero_grad() (los gradientes se acumulan por defecto)
5. Usar torch.no_grad() durante el entrenamiento (desactiva el cálculo de gradientes)
6. Poner num_workers demasiado alto (lanza demasiados procesos, castiga la memoria)
7. No usar pin_memory=True cuando entrenas en GPU
8. Guardar el objeto modelo completo en lugar de state_dict (se rompe al refactorizar)
