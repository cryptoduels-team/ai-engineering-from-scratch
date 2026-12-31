# Elige una imagen para tu GPU

> La imagen decide qué kernels puede correr tu GPU, así que elígela desde la generación de tu GPU, y fija su digest.

Miles corre dentro de una imagen de contenedor que trae Miles, un SGLang con parches, las bibliotecas del entrenador y kernels de GPU precompilados. Los kernels son la parte que ata una imagen a una GPU.

Al terminar esta sección puedes elegir una imagen de Miles para tu GPU y registrar exactamente cuál usó una ejecución.

## Empieza desde la imagen oficial

El equipo de Miles publica `radixark/miles` con una etiqueta por release y una etiqueta `latest`. Cada imagen está construida para CUDA 13, para `linux/amd64` y `linux/arm64`.

En el release v0.1.2, las imágenes se construyen sobre SGLang v0.5.21 con los parches de Miles encima. Así que el SGLang dentro de la imagen no es un release normal de SGLang. Lee su versión desde la imagen, no desde el proyecto SGLang.

## Revisa los kernels contra tu GPU

La imagen trae FlashAttention 2 y FlashAttention 3. La compilación de FlashAttention 3 apunta solo a Hopper. En cualquier otra GPU, una configuración que necesite FlashAttention 3 falla al inicio, como muestra [la sección 4.6](#s-know-the-true-on-policy-limits).

La documentación de Miles lista GPU NVIDIA desde A100 hasta GB300, y AMD MI300X hasta MI355X. Nuestro GB10 no está en esa lista. La imagen arm64 aún corrió en nuestro GB10, con el entrenador FSDP y la atención FlashInfer por defecto.

## Registra lo que usó cada ejecución

`latest` se mueve. Dos ejecuciones separadas una semana pueden usar código distinto bajo la misma etiqueta. Registra tres hechos al inicio de cada ejecución: el digest de la imagen, el commit de Miles y la versión de SGLang. [La sección 1.1](#s-run-grpo-on-one-gpu-pull-the-image-and-record-what-you-pulled) da los tres comandos y nuestra salida.

Nuestra imagen `latest` traía Miles del 2026-10-15 y una compilación de desarrollo de SGLang 0.5.22, más nueva que el release v0.1.2.

Para repetir una ejecución, trae la imagen por su digest, no por su etiqueta:

```bash
docker pull radixark/miles@sha256:c64fa344e3a86715f03c0a1b6a422c474e0035355591a2f6da87bf52a74c52da
```

```takeaways
- Elige la imagen desde la generación de tu GPU, y revisa qué kernels de atención puede correr.
- Registra el digest de la imagen, el commit de Miles y la versión de SGLang para cada run.
- Trae por digest cuando repitas un run.
```

Sources: capture/gpu/out-gb10/image-identity.txt; capture/gpu/out-gb10/engine-settings.txt; Miles Dockerfile, build script, and release notes v0.1.2; Miles README hardware list.