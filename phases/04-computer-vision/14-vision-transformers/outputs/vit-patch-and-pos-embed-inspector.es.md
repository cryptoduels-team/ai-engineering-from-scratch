---
name: skill-vit-patch-and-pos-embed-inspector
description: Verifica que las formas de la incrustación de parches y de la incrustación posicional de un ViT coincidan con la longitud de secuencia esperada del modelo
version: 1.0.0
phase: 4
lesson: 14
tags: [vision-transformer, debugging, pytorch]
---

# Inspector de incrustaciones de parches y posicionales de ViT

El error de portado más común en ViT: cargar un checkpoint preentrenado a 224x224 en un modelo configurado para 384x384 (o viceversa). La incrustación posicional tiene la longitud de secuencia equivocada y el modelo produce basura en silencio.

## Cuándo usarlo

- Ajustar finamente un ViT preentrenado a una resolución no predeterminada.
- Auditar por qué falla un portado de pesos entre ViT-B/16 y ViT-B/32; el inspector señalará el desajuste de tamaño de parche para que quien llama sepa que debe cambiar de arquitectura en lugar de forzar el portado.
- Depurar un ViT que carga sin error pero entrena mal.

## Entradas

- `model`: un `nn.Module` de ViT instanciado.
- `expected_image_size`: H x W que verá el modelo en producción.
- `patch_size`: tamaño de parche esperado.

## Pasos

1. Localiza la convolución de incrustación de parches dentro del modelo. Informa de su `kernel_size`, `stride`, `in_channels`, `out_channels`.
2. Calcula el número esperado de parches. Para una imagen cuadrada: `(image_size / patch_size)^2`. Para un rectángulo: `(H / patch_size) * (W / patch_size)`. Exige `H % patch_size == 0` y `W % patch_size == 0`; si no, señálalo y niégate.
3. Localiza la incrustación posicional aprendida. Informa de su forma `(1, N, dim)`.
4. Compara `N` con `num_patches + 1` (con CLS) o `num_patches` (sin CLS). Un desajuste significa que el checkpoint se preentrenó a otra resolución u otro tamaño de parche.
5. Comprueba que `out_channels` de la convolución de parches sea igual a `dim` de la incrustación posicional.
6. Si se supone que el modelo interpola las incrustaciones posicionales para resoluciones nuevas, verifica que exista la utilidad de interpolación (la mayoría de ViT de `timm` lo hacen automáticamente con `resize_pos_embed`).

## Informe

```
[vit-inspector]
  image_size:         HxW
  patch_size:         <int>
  num_patches (computed): <int>
  patch_conv:         k=<int>  s=<int>  in=<int>  out=<int>
  pos_embed shape:    (1, N, dim)
  has CLS token:      yes | no
  pos_embed N:        <int>    expected: <int>
  verdict:            ok | mismatch

[if mismatch]
  action:  reinitialise pos_embed for new sequence length
  tool:    timm.models.vision_transformer.resize_pos_embed
```

## Reglas

- Nunca interpoles en silencio sin avisar; muestra la acción para que el usuario sepa que la estructura posicional preentrenada puede haberse desplazado.
- Si `patch_size` no coincide, niégate a recomendar interpolación: cambia a la arquitectura correcta.
- No intentes arreglar el modelo en su lugar; informa y sugiere.
