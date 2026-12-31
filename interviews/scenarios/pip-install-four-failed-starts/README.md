---
id: pip-install-four-failed-starts
title: Four failed starts after a pip install
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, applied-ai-engineer]
rounds: [debugging, screen]
tags: [startup, cuda-toolkit, jit-kernels, flashinfer, pip-install, image]
minutes: 20
lessons: []
manuals: [sglang-101#s-operating-sglang, vllm-101#s-troubleshoot-by-symptom]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 from pip, and vLLM 0.31.0 from a uv install
  model: Qwen/Qwen3-8B
  hardware: un nodo con dos GPU L4, un driver de NVIDIA y sin CUDA toolkit
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-toolchain-failures.txt
  - manuals/vllm-101/capture/gpu/incidents/l4-vllm-flashinfer-jit.txt
  - manuals/sglang-101/sections/7-1-operating-sglang.md
  - manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md
---

## Situación

Un equipo de plataforma obtiene un nodo nuevo con dos tarjetas L4. El host corre Ubuntu 24.04 con un driver, y nada más de CUDA está en él. Instalan SGLang con pip, y la instalación no imprime ningún error. El primer `sglang serve` muere con un mensaje del compilador C sobre un encabezado faltante. Lo reparan y arrancan de nuevo. Un error nuevo. Reparan ese también. Después de una tarde, tienen cuatro arranques fallidos y cuatro errores diferentes, cada uno desde un componente diferente.

El otro equipo en el mismo nodo intenta vLLM a través de una instalación con uv. Su servidor muere con `Engine core initialization failed` justo después de un build de kernel. Ambos equipos ahora creen que el driver del nodo está defectuoso, y abren un ticket para reimagenarlo. Te piden que revises los registros antes de que el nodo se caiga.

## Evidencia

- [los dos primeros arranques: un header de Python faltante, luego sin compilador CUDA](evidence/attempts-1-and-2.txt)
- [el tercer arranque: el compilador y los headers no coinciden](evidence/attempt-3-header-mismatch.txt)
- [el cuarto arranque: el linker no puede encontrar la librería de runtime de CUDA](evidence/attempt-4-no-libcudart.txt)
- [el otro engine en el mismo host: la elección del sampler y el build JIT](evidence/other-engine-jit-build.txt)
- [el otro engine: el engine core falla, y los tres paquetes detrás de él](evidence/other-engine-core-failed.txt)
- [el hecho único detrás de los cuatro fallos, y la reparación para cada uno](evidence/the-four-repairs.txt)
- [la entrada de troubleshooting para el build del sampler en el otro engine](evidence/the-sampler-entry.txt)

## Preguntas

1. Cuatro errores nombran cuatro componentes. ¿Cuál es el hecho único que todos comparten?
2. ¿Por qué un engine de serving necesita las cabeceras de Python en absoluto, y qué parte del stack los pidió?
3. El tercer fallo apareció solo después de que el segundo fue reparado. ¿Qué causó esa reparación?
4. El segundo engine falló en el mismo host con el mismo chequeo de preprocessador. ¿Es la misma causa, y cuál es el workaround de una variable para un benchmark greedy?
5. ¿Qué le dices al equipo sobre el ticket de reimagen, y cuál es el fix para producción?

## Recorrido

1. **Lee el primer error de cada arranque, no el traceback.** El intento uno se para en `triton/backends/nvidia/driver.c` con `Python.h: No such file or directory`. Triton compila un pequeño helper de C contra las cabeceras de Python cuando el servidor arranca, y el Python del sistema no tiene ninguno. El manual cambió a un build de Python que trae sus cabeceras, desde `uv`. El intento dos se para con `Could not find nvcc and default cuda_home='/usr/local/cuda' doesn't exist`. Los wheels de pip llevan un `nvcc` en la versión 13.4 bajo `nvidia/cu13` en site-packages, pero nada apunta a él, así que el manual configura `CUDA_HOME` a ese directorio.
2. **Mira cómo una reparación expuso el siguiente fallo.** Con un compilador al alcance, FlashInfer construyó sus kernels de attention con ese `nvcc` contra sus propios headers empaquetados, y las versiones no coincidían. El build de Ninja se para en una línea de preprocessador: `CUDA compiler and CUDA toolkit headers are incompatible`. El manual instaló `flashinfer-jit-cache`, que contiene kernels compilados anticipadamente para SM 8.9, así que nada tiene que compilarlos en el host.
3. **Lee el cuarto error como un problema de linker.** Los kernels JIT de SGLang linkean con `-lcudart` desde `$CUDA_HOME/lib64`. El wheel solo tiene `lib/libcudart.so.13`, así que `ld` no encuentra `libcudart.so`. El manual hizo un `CUDA_HOME` con un directorio `lib64` que contiene la librería. El quinto arranque sirvió requests.
4. **Comprueba el segundo engine contra el tercer fallo.** vLLM escogió FlashInfer para muestreo top-p y top-k y empezó a construir el módulo JIT `sampling`. El build se paró en el mismo chequeo de cabecera, y el engine core nunca se levantó. La lista de paquetes debajo del error da la causa en tres líneas: la librería de kernel `flashinfer_python-0.7.0.post1`, los encabezados `nvidia_cuda_cccl-13.3.4.3.1` y el compilador `nvidia_cuda_nvcc-13.4.92` vienen de tres paquetes con tres versiones. El manual de vLLM da dos fixes: un toolkit que matchee el build de PyTorch, o `VLLM_USE_FLASHINFER_SAMPLER=0`, que se salta el build del sampler y es suficiente para un benchmark greedy.
5. **Nombra el hecho único.** SGLang, Triton y FlashInfer compilan kernels en la máquina target al arrancar, y un compilador necesita una toolchain completa. El driver nunca fue parte de ningún error. La GB10 del manual nunca chocó con esto, porque su sistema operativo DGX tiene un toolkit completo bajo `/usr/local/cuda`.

## Resolución

Cancela el reimagen. Nada en los registros nombra al driver. Cada error nombra un compilador, un set de cabeceras o un linker, y todos pertenecen al build de kernel que corre en el primer arranque.

Para producción, corre SGLang desde la imagen fijada, o en un host con un toolkit CUDA completo. El camino de pip funciona en un host con solo un driver después de las cuatro reparaciones de arriba, y el manual advierte que cada upgrade de SGLang puede necesitarlas de nuevo. Para vLLM, usa la imagen o un toolkit que matchee el build de PyTorch; configura `VLLM_USE_FLASHINFER_SAMPLER=0` solo cuando necesites un benchmark greedy rápido en un host sin uno. La prueba del fix es el quinto arranque, que sirvió requests, y la posición en el manual que salió de él: corre fuera de la imagen solo en un host con un toolkit completo.

## Desvíos

- "El driver está roto, reimaginea el nodo." Ningún error nombra al driver. Los cuatro mensajes vienen de un compilador C, de la búsqueda del compilador CUDA, de un chequeo de cabecera y del linker.
- "pip install terminó sin errores, así que la instalación está completa." La instalación no compila kernels. El primer arranque sí, y ahí es donde se comprueba la toolchain.
- "Instala el toolkit CUDA de la distribución y mantén los wheels." El toolkit debe matchear el build de CUDA de PyTorch. Un toolkit de host en nvcc 13.4 dio el encabezado mismatch en este nodo.
- "Arregla un error y declara el nodo listo." Cada reparación reveló el siguiente fallo. Corre un arranque completo y una solicitud antes de cerrar el ticket.

## Generaliza

Un engine que compila kernels al arrancar tiene un segundo paso de instalación, y corre en el primer arranque, en la máquina desde la que sirves. Cuando ese paso falla, lee la primera línea de error y pregunta qué herramienta falló: el compilador, las cabeceras que lee, o el linker. Arregla la toolchain o usa la imagen que la trae. Un bug del driver se anuncia en las palabras del driver mismo, no en un registro de build.

## Enseñado en

El manual de SGLang registra los cuatro arranques y sus reparaciones en [la parte de pip install de su página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md#lo-que-deja-fuera-pip-install), y el manual de vLLM da las entradas que coinciden para [el compilador faltante](../../../manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md#el-primer-arranque-se-detiene-con-un-mensaje-de-que-falta-nvcc) y [el build del sampler](../../../manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md#el-sampler-falla-al-compilar-después-de-fijar-cudahome).