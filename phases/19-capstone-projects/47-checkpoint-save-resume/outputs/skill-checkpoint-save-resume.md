---
name: checkpoint-save-resume
description: Checkpoints atómicos y fragmentados con captura completa del RNG para que una ejecución interrumpida se reanude a mitad de época con la misma trayectoria de pérdida.
version: 1.0.0
phase: 19
lesson: 47
tags: [training, durability, resume, sharded-state]
---

## Cuándo usarlo

Cualquier entrenamiento más largo que el límite de tiempo de reloj del clúster, cualquier ejecución que deba sobrevivir a un reinicio de nodo, cualquier modelo demasiado grande para un solo payload.

## Forma del payload

```python
{
  "schema": "ckpt.v1",
  "model": model.state_dict(),
  "optimizer": opt.state_dict(),
  "scheduler": sched.state_dict(),
  "state": {"step": int, "epoch": int, "batch_in_epoch": int, "losses": [float, ...]},
  "rng": {"python": ..., "numpy": ..., "torch_cpu": ..., "torch_cuda": ...},
  "wall_saved_at": time.time(),
}
```

## Guardado atómico

1. Escribe el payload en un archivo temporal único en el mismo directorio que el destino.
2. `os.replace(tmp, target)` para intercambiar de forma atómica.
3. Nunca escribas directamente con el nombre de destino.

## Diseño fragmentado

- `model.shard-NNN.pt` por fragmento, por turnos sobre las claves o divididos por grupo de parámetros.
- `meta.pt` contiene optimizador, planificador, estado de entrenamiento, RNG y el manifiesto de fragmentos.
- `index.json` contiene el `sha256` de cada fragmento y de `meta.pt`.
- El cargador verifica cada hash antes de fusionar y rechaza rutas de fragmentos fuera del directorio del checkpoint.
- Carga cada archivo con `torch.load(path, map_location="cpu", weights_only=True)`. Mantén el estado del RNG como listas simples para que sobreviva al cargador solo de pesos.

## Reanudación a mitad de época

- Guarda `(epoch, batch_in_epoch)` junto a `step`.
- Restaura el estado del RNG antes del primer lote de la época reanudada.
- Avanza el generador rápido para saltar los lotes ya consumidos.

## Modos de fallo

- Renombrar entre dispositivos: no es atómico, se pierde el archivo anterior. Pon el temporal en el mismo directorio.
- Olvidar el RNG: la pérdida reanudada diverge de la línea base. Ejecuta la aserción de la demo.
- Olvidar el estado del optimizador: el siguiente paso da un salto brusco. La misma diferencia se dispara.
- Podar el checkpoint equivocado: conserva los últimos K más el mejor.
- Cargar con `weights_only=False`: un archivo `.pt` es un pickle, así que un checkpoint no confiable ejecuta código al cargarse.

