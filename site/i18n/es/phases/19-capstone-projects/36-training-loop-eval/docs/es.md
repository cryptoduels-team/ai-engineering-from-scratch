# Bucle de entrenamiento y evaluación

> Un bucle que no mide es un bucle que miente. Esta lección construye el bucle de entrenamiento que impulsa el modelo GPT: AdamW con la división del weight decay, una programación de la tasa de aprendizaje con warmup más decaimiento coseno, una función auxiliar `calc_loss_batch`, una pasada `evaluate_model` sobre datos reservados, una sonda cualitativa `generate_and_print_sample` cada K pasos, y un registro JSONL de pérdidas que puedes graficar después. El mismo esqueleto entrena cada LLM decodificador que llegues a construir.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30 a 35
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir un bucle de entrenamiento que calcule la pérdida de entropía cruzada con la alineación correcta de entrada y objetivo para la predicción del siguiente token.
- Configurar AdamW con weight decay aplicado a los tensores de pesos y no a los tensores de LayerNorm ni de sesgo.
- Implementar una programación de la tasa de aprendizaje con warmup lineal y decaimiento coseno, y leer la LR resultante a lo largo del tiempo.
- Evaluar en una partición reservada con `evaluate_model` para que la pérdida de evaluación sea comparable entre ejecuciones.
- Generar una muestra cualitativa cada K pasos con `generate_and_print_sample` para detectar la divergencia antes que la curva de pérdida.
- Persistir la pérdida por paso en JSONL para poder recargar, graficar y entregar el registro de entrenamiento como un entregable.

## El problema

Un script de entrenamiento que imprime la pérdida pero no hace nada más falla de tres maneras. No puede decirte si la pérdida disminuye por la razón correcta (el modelo podría sobreajustar el conjunto de entrenamiento y no aprender nunca). No puede decirte si está comenzando una divergencia (la pérdida puede registrar un pico durante un paso y recuperarse, o durante un paso y desplomarse). No puede decirte qué ha aprendido el modelo (la pérdida es un escalar; una muestra generada es un párrafo). Las tres fallas quedan ocultas a menos que el bucle mida.

El bucle de esta lección mide de tres maneras. Pérdida en el lote de entrenamiento en cada paso. Pérdida en un lote reservado cada K pasos. Una continuación generada a partir de un prompt fijo cada K pasos. El registro de entrenamiento queda en JSONL, de modo que el artefacto es el testimonio del bucle.

## El concepto

```mermaid
flowchart TB
  D[(Tensor de tokens<br/>entrenamiento + validación)] --> B[Hacer lotes<br/>entrada + objetivo desplazado uno]
  B --> F[Propagación hacia delante<br/>logits]
  F --> L[Entropía cruzada<br/>aplanar lote y tiempo]
  L --> Bw[Retropropagación]
  Bw --> Cg[Recortar norma del gradiente]
  Cg --> Step[Paso de AdamW]
  Step --> Sched[Tasa de aprendizaje con decaimiento cosenoidal]
  Sched --> JL[Agregar registro de paso<br/>a losses.jsonl]
  JL --> Probe{¿Toca evaluar en este paso?}
  Probe -- sí --> Eval[evaluate_model con datos de validación]
  Probe -- sí --> Sample[generate_and_print_sample]
  Probe -- no --> Next[Siguiente paso]
  Eval --> Next
  Sample --> Next
```

Las dos piezas nada evidentes son la alineación de la pérdida y la división del weight decay de AdamW.

### Alineación de la pérdida

El modelo predice el siguiente token en cada posición. Si el lote de entrada son los tokens `[t0, t1, t2, t3]`, el lote objetivo debe ser `[t1, t2, t3, t4]`. La entropía cruzada se calcula sobre la forma aplanada `(batch * seq, vocab)` contra el objetivo aplanado `(batch * seq,)`. Olvida el desplazamiento y entrenarás al modelo para que se prediga a sí mismo, lo que converge a pérdida cero sin aprender nada útil.

### División del weight decay de AdamW

El weight decay regulariza los tensores de pesos pero no las escalas de normalización ni los sesgos. Aplicar decay a la escala de LayerNorm conduce lentamente esa escala a cero y rompe la normalización. Aplicar decay a un sesgo es matemáticamente inofensivo, pero un desperdicio de ciclos. La división estándar es: los tensores con forma de matriz (pesos lineales, tablas de embedding) reciben decay, y todo lo que parece una escala o un desplazamiento no.

### Warmup más programación coseno

El warmup lleva la tasa de aprendizaje de cero al valor objetivo a lo largo de unos cientos de pasos para que el estado del optimizador tenga tiempo de llenarse. El decaimiento coseno devuelve la tasa de aprendizaje hacia cero durante los pasos restantes para que la fase final afine los pesos con un tamaño de paso pequeño. La combinación es la programación más común en el entrenamiento de LLM de pesos abiertos porque elimina la mayoría de los momentos frágiles en los primeros mil pasos y en los últimos mil pasos.

### Evaluación en datos reservados

`evaluate_model` ejecuta un número fijo de lotes de la partición de validación, acumula la pérdida, divide entre el número de lotes y devuelve. Sin gradiente. Sin dropout. El número es reproducible entre ejecuciones dada la misma semilla y la misma partición. Informar la pérdida en datos reservados junto a la pérdida de entrenamiento es la forma de detectar el sobreajuste.

### Muestreo cualitativo como señal temprana

Un modelo cuya pérdida de entrenamiento baja correctamente pero cuyas muestras generadas son siempre el mismo token está roto. Un modelo cuya curva de pérdida parece plana pero cuyas muestras generadas se afilan hasta formar palabras coherentes está aprendiendo. La sonda cualitativa corre más rápido que leer la curva completa y captura modos que el escalar pasa por alto.

```figure
cap-training-loop
```

## Constrúyelo

`code/main.py` implementa:

- `make_batches(token_ids, batch_size, context_length)`, que divide un tensor largo de tokens en pares de entrada y objetivo.
- `calc_loss_batch(model, inputs, targets)`, que hace el forward, aplana y devuelve la entropía cruzada escalar.
- `evaluate_model(model, val_loader, max_batches)`, que itera un número fijo de lotes de validación sin gradiente y devuelve la pérdida media.
- `generate_and_print_sample(model, prompt, max_new_tokens)`, que ejecuta la función de generación de la lección 35 sobre un prompt fijo e imprime el resultado.
- `build_param_groups(model, weight_decay)`, que produce la lista de parámetros de AdamW en dos grupos.
- `cosine_with_warmup(step, warmup_steps, total_steps, max_lr, min_lr)`, que devuelve la LR en un paso dado.
- `train(...)`, que ejecuta el bucle, persiste `outputs/losses.jsonl` e imprime la pérdida de evaluación y una muestra cada `eval_every` pasos.
- Una demo que entrena un modelo diminuto con datos sintéticos durante un número pequeño de pasos, escribe un registro JSONL e imprime la pérdida de evaluación y una muestra en los puntos de sondeo. La demo corre en mucho menos de un minuto en CPU.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: línea de pérdida por paso, pérdida de evaluación en cada paso de sondeo, una muestra generada en cada paso de sondeo, y un `outputs/losses.jsonl` final que puedes cargar línea por línea con `json.loads`.

## Stack

- `torch` para autograd, el optimizador y los módulos.
- `main.py` reimplementa localmente el `GPTModel` de la lección 35 y sus módulos de soporte.

## Patrones de producción en la práctica

Tres patrones convierten el bucle de libro de texto en algo que puedes dejar corriendo durante la noche.

**El recorte de la norma del gradiente no es negociable.** Un lote malo (datos anómalos, un pico de LR, un caso límite numérico) produce un gradiente enorme que arrasa horas de entrenamiento. `torch.nn.utils.clip_grad_norm_(params, max_norm=1.0)` después de `backward` y antes de `step` mantiene el optimizador en un rango seguro. El valor de recorte es un parámetro libre; uno es el valor por defecto que sobrevive en la mayoría de las configuraciones.

**Registro JSONL reanudable, no estado pickled.** Los registros de pérdida por paso, en forma de líneas `{"step": int, "train_loss": float, "lr": float}` en JSONL, son duraderos: cualquier fallo deja un artefacto legible, puedes hacer grep, puedes graficar con treinta líneas de Python, y puedes reanudar el entrenamiento leyendo el último paso. El estado pickled te ata a la estructura exacta de módulos que produjo el archivo, algo frágil frente a refactorizaciones.

**Lotes de evaluación tomados de una porción fija.** Los tokens de validación se dividen en lotes al inicio del script, no sobre la marcha. La reproducibilidad depende de que los lotes de evaluación sean idénticos de ejecución a ejecución; de lo contrario, comparar la pérdida de evaluación entre dos ejecuciones mide el barajado de lotes tanto como el modelo.

## Úsalo

- El bucle de esta lección es el mismo esqueleto que entrena un modelo de 124M con datos reales. Sustituye el tensor sintético de tokens por un cargador al estilo `datasets` y el bucle funciona sin cambios.
- El registro JSONL es el entregable que convierte una ejecución de entrenamiento en evidencia. La siguiente lección usa uno para comparar un checkpoint recién entrenado con uno preentrenado.
- La sonda de muestras cualitativas es el recurso universal que la pérdida escalar no puede reemplazar.

## Ejercicios

1. Añade pruebas unitarias `weight_decay_groups()` que confirmen que los parámetros de escala y sesgo caen en el grupo sin decay y que los pesos lineales y de embedding caen en el grupo con decay.
2. Reemplaza los tokens aleatorios sintéticos por bytes de un archivo de texto pequeño para que la demo entrene con algo legible. Verifica que la muestra generada usa caracteres presentes en el archivo.
3. Añade un piso `min_lr` del 10 por ciento de `max_lr` a la programación coseno y vuelve a graficar.
4. Guarda un checkpoint cada `eval_every` pasos además del registro JSONL. Añade una bandera `resume_from` que recargue el estado del modelo y el estado del optimizador.
5. Registra el rendimiento por paso (tokens por segundo) junto a la pérdida y confirma que se mantiene en una banda estable.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Alineación de la pérdida | "Desplazar en uno" | Tokens de entrada en las posiciones 0..T-1, tokens objetivo en las posiciones 1..T; la entropía cruzada se calcula sobre formas aplanadas |
| División del decay | "Dos grupos" | AdamW recibe tensores con forma de matriz con weight decay y tensores de escala o sesgo sin él |
| Warmup | "Rampa" | La tasa de aprendizaje sube de cero a su valor objetivo durante un número fijo de pasos para que el estado del optimizador pueda llenarse |
| Lotes de evaluación | "Lotes reservados" | Una porción fija del tensor de tokens de validación, dividida una sola vez al inicio del script y usada de forma idéntica en cada sondeo |
| Sonda cualitativa | "Impresión de una muestra" | Una generación breve a partir de un prompt fijo, impresa cada K pasos para detectar modos de fallo que la pérdida por sí sola oculta |

## Lecturas adicionales

- Fase 19, lección 35, para el modelo que impulsa el bucle.
- Fase 19, lección 37, para cargar pesos preentrenados en el mismo modelo.
- Fase 10, lección 04 (preentrenamiento de un mini GPT) para el procedimiento con datos reales.
- Fase 10, lección 10 (evaluación) para la superficie de evaluación más amplia más allá de la pérdida de entropía cruzada.