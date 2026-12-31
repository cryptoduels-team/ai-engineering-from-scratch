---
id: kv-scales-silently-at-one
title: The FP8 KV scales that never loaded
card: gpu-memory-quantization
kind: debug
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [fp8, kv-cache, scales, accuracy, checkpoint]
minutes: 8
lessons: []
manuals: [vllm-101#s-fit-more-users-with-an-fp8-kv-cache, sglang-101#s-quantization]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Activaste una caché FP8 en un checkpoint que trae escalas calibradas, y la precisión de tu eval bajó. El registro de arranque contiene una línea sobre el scaling factor. ¿Qué pasó, cómo lo confirmas, y cuáles son tus opciones?

## Respuesta corta

El servidor está corriendo la caché con una escala de 1.0, porque el loader no usó las escalas del checkpoint: vLLM imprime `Using KV cache scaling factor 1.0` cuando eso es lo que pasa. SGLang imprime `Using FP8 KV cache but no scaling factors provided` cada vez que no se pasa `--quantization-param-path`, así que su advertencia por sola no muestra qué escalas usa el servidor. Confirma el caso de vLLM buscando en el weight index del checkpoint tensores que terminen en `k_scale` o `v_scale`; si existen y vLLM aun así imprime la advertencia, el loader las descartó, lo cual en 0.31.0 ocurre para una familia completa de modelos y para un draft loader, según issues abiertos. Las opciones son otro checkpoint o versión cuyas escalas sí carguen, un archivo de escalas pasado por el quantization parameter path en SGLang, o una caché BF16 hasta que carguen, con una ejecución de precisión en tu propia tarea tras cada cambio.

## Respuesta completa

### Qué hace una escala

FP8 necesita una escala por tensor para mapear el rango de las claves y los valores al formato. Sin una, toda escala es 1.0. El equipo de vLLM trata eso como el peor caso para la precisión. En sus pruebas de caches sin calibrar la mayoría de los modelos se mantuvo cerca de BF16, y una familia de modelos con un backend de latent attention no funcionó bien sin escalas calibradas. Un arreglo en SGLang para escalas descartadas en checkpoints de compressed-tensors midió GSM8K en 0.960 con las escalas descartadas y 0.965 con ellas cargadas, en un checkpoint cuyas escalas estaban cerca de 1.0; un checkpoint con escalas lejos de 1.0 pierde más.

### Confírmalo en tres pasos

1. Busca las escalas en el checkpoint. Busca en el weight index nombres de tensores que terminen en `k_scale` o `v_scale`:

```bash
grep -oE '"[^"]*(k|v)_scale"' model.safetensors.index.json | sort -u
```

Sin salida significa que el checkpoint no tiene escalas. Un checkpoint con un solo archivo de pesos no tiene index; lista sus nombres de tensores con el paquete safetensors en su lugar.

2. Lee el registro de arranque. En vLLM, la advertencia de scaling factor con escalas presentes en el checkpoint significa que el loader las descartó. En SGLang, la advertencia de escalas no provistas se imprime cada vez que no pasas un archivo de escalas, así que por sola no dice qué escalas usa el servidor; una advertencia sobre un parámetro `k_scale` o `v_scale` faltante sí dice que el loader los saltó.

3. Corre tus propios prompts con y sin la caché FP8 y compara las respuestas antes de ir a producción.

### Los loaders en las versiones fijadas

En vLLM 0.31.0 una familia de modelos nunca carga sus KV scales, y un draft loader especulativo también las descarta; ambos issues están abiertos. SGLang descartaba las KV scales de checkpoints de compressed-tensors antes de un arreglo fusionado el 2026-08-20, y el log reportaba cada parámetro `k_scale` como no encontrado; el arreglo está en v0.5.22. Una release posterior de vLLM también arregló un caso donde un sleep de nivel 2 borraba escalas calibradas y la primera request tras un reload devolvía valores incorrectos.

### Las escalas de los pesos difieren de las de la caché KV

El checkpoint FP8 de Qwen3-30B-A3B lista weight scales y ninguna KV scale en su index, así que su cache corrió con una escala de 1.0 en la GB10 del manual. Un checkpoint FP8 no dice nada sobre su cache hasta que la revisas.

### Lo que el manual midió sin escalas

Qwen3-8B no tiene KV scales, así que las ejecuciones de KV cache FP8 del manual usaron una escala de 1.0. En 500 preguntas de GSM8K, 8-shot y greedy, vLLM puntuó 90.8 por ciento con la caché FP8 contra 91.8 en BF16, y SGLang 91.6 contra 91.6. Todos los intervalos se solaparon. Eso no es una licencia: 500 preguntas no pueden descartar una pérdida de unos cuantos puntos, es un modelo y un benchmark, y un modelo con otro layout de attention puede perder más.

### Las opciones

- Otro checkpoint, u otra versión del motor, cuyas escalas sí carguen; lee el registro tras el cambio.
- En SGLang, un archivo de escalas por `--quantization-param-path`.
- Una caché BF16 hasta que las escalas carguen, y la capacidad a partir de los pesos FP8 en su lugar.
- En todos los casos, la ejecución de precisión en tu propia tarea, con la advertencia de la caché leída como un defecto que hay que rastrear.

## Seguimientos

- **Nivel 3:** El checkpoint tiene un solo archivo de pesos y ningún index. ¿Cómo buscas las escalas? Esperado: lista los nombres de tensores con el paquete safetensors en vez de buscar en el index, y busca nombres que terminen en k_scale o v_scale.
- **Nivel 3:** La advertencia se imprime, pero tu corrida de GSM8K no muestra pérdida. ¿Terminaste? Esperado: no; 500 preguntas no pueden descartar una pérdida de unos cuantos puntos, la pérdida depende del modelo y su layout de attention, y una familia necesitó escalas calibradas mientras que la mayoría no; corre tu propia tarea y rastrea la advertencia como un defecto.
- **Nivel 4:** ¿Por qué las escalas calibradas importan más para algunos layouts de attention que para otros? Esperado: la escala mapea el rango de las claves y los valores al rango FP8, y un layout cuyos values se dispersan más ancho recorta o pierde precisión con una escala de 1.0; el equipo de vLLM nombró una familia de latent attention que no funcionó bien sin calibrar mientras la mayoría de los modelos se mantuvo cerca de BF16, así que el layout y la calibración deciden juntos.

## Respuestas incorrectas

- "El checkpoint es FP8, así que las KV scales están cargadas." Las weight scales y las KV scales son tensores distintos, y un checkpoint con KV scales puede tenerlas descartadas igualmente por el loader; la advertencia te dice qué usa el servidor.
- "La advertencia es informativa." En vLLM significa que toda KV scale es 1.0, lo cual el equipo de vLLM trata como el peor caso para la precisión; con escalas en el checkpoint significa que el loader las descartó.
- "Una escala de 1.0 funcionó para Qwen3-8B, así que funciona." Dio intervalos que se solapan en 500 preguntas de GSM8K para un modelo, lo cual no puede descartar una pérdida de unos cuantos puntos, y otra familia perdió precisión con 1.0.
- "Pasa --quantization fp8 para cargar las escalas." El método de pesos y las escalas de la caché son separados; en SGLang las escalas vienen del checkpoint o del archivo del quantization parameter path, y un flag de pesos que no coincide con el checkpoint lanza un error al arranque.

## Enseñado en

[Fit more users with an FP8 KV cache](../../../manuals/vllm-101/sections/2-4-fit-more-users-with-an-fp8-kv-cache.md) y [la sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) muestran las advertencias de escala y cómo comprobar que las escalas cargan.