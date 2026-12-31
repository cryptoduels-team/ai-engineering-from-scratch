# Construcción de un pipeline LLM completo

> Todo lo de las lecciones 01 a 12 es una etapa de un único pipeline. Esta lección es el andamiaje que convierte esas etapas en una sola ejecución de extremo a extremo: tokenizar, pre-entrenar, escalar, SFT, alinear, evaluar, cuantizar, servir. No entrenarás un modelo de 70B en un portátil. Producirás la capa de orquestación, el manifiesto, la puerta de evaluación y el plan de reversión que un equipo de frontera de 2026 usa para decidir qué se entrega. Este es el proyecto final.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Todas las lecciones 01-12 de la Fase 10
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Componer las doce lecciones anteriores (dos lecciones de tokenizador, datos, pre-entrenamiento, escalado, SFT, RLHF, DPO, CAI, evaluación, cuantización, inferencia) en una única especificación de pipeline reproducible
- Definir el contrato de artefactos entre etapas: qué consume cada etapa, qué produce y cómo verifica la entrada la etapa siguiente
- Construir un orquestador que rastree experimentos, calcule el hash de los artefactos y condicione las decisiones de entrega a umbrales de evaluación
- Diseñar el plan de reversión: qué artefactos son baratos de re-ejecutar, cuáles son caros y cuánto cuesta un checkpoint dañado

## El problema

Las lecciones anteriores funcionan, cada una por su lado. Tokenizador entrenado. Tiny GPT pre-entrenado. Dataset SFT ensamblado. Modelo de recompensa entrenado. DPO ejecutado. Evaluaciones medidas. Pesos cuantizados exportados. Servidor de inferencia levantado. Cada una es un notebook. Cada una tiene sus propias convenciones, sus propias rutas de salida, su propia semilla.

Una ejecución de entrenamiento de frontera no es un notebook. Llama 3 405B tomó 30 millones de horas de H100 a lo largo de unos 54 días. DeepSeek-V3 usó alrededor de 2.8 millones de horas de H800. Durante ese tiempo, un checkpoint dañado, una contaminación de datos, una regresión de evaluación puede costar a un equipo una semana de tiempo de reloj y un mes de presupuesto de GPU. La forma en que los equipos sobreviven a esto es la higiene del pipeline: cada etapa tiene una entrada determinista, una salida determinista, un manifiesto, un hash y una puerta.

Este es el proyecto final. No ejecutarás el pipeline de extremo a extremo en un portátil. Escribirás el orquestador que coordina las etapas, el manifiesto que describe la ejecución, el verificador que condiciona las decisiones de entrega y el plan de repetición que permite a un tercero re-ejecutar tu trabajo a partir de un único archivo. El código es pequeño; la disciplina es grande.

El patrón escala de 100M a 1T parámetros sin cambios. Los mismos cuatro componentes -- manifiesto, orquestador, puerta de evaluación, almacén de artefactos -- ejecutan Llama 3 y también tu GPT de hobby. La diferencia está en el tamaño de los números dentro de la config de cada etapa, no en la forma del pipeline.

## El concepto

### Las doce etapas

Cada lección de la Fase 10 es una etapa. Este es el grafo de dependencias completo.

```mermaid
graph TD
    S1["01 Vocabulario del tokenizador"] --> S2["02 Tokenizador entrenado"]
    S2 --> S3["03 Conjunto de datos con shards"]
    S3 --> S4["04 Checkpoint del modelo base"]
    S4 --> S5["05 Receta de entrenamiento escalada"]
    S5 --> S6["06 Checkpoint SFT"]
    S6 --> S7["07 Modelo de recompensa + política PPO"]
    S6 --> S8["08 Política DPO"]
    S7 --> S9["09 Política refinada CAI / GRPO"]
    S8 --> S9
    S9 --> S10["10 Informe de evaluaciones"]
    S9 --> S11["11 Pesos cuantizados"]
    S11 --> S12["12 Servidor de inferencia"]
    S10 --> GATE["Puerta de lanzamiento"]
    S12 --> GATE

    style S1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style S4 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style S9 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style GATE fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Las etapas 07 y 08 pueden ejecutarse en paralelo. Todo lo demás es una dependencia dura. Un cambio en la etapa 02 (tokenizador) invalida todos los artefactos aguas abajo. Un cambio en la etapa 10 (evaluación) invalida solo la decisión de entrega.

### El manifiesto

Un manifiesto es un único archivo que describe una ejecución con el detalle suficiente para repetirla. Nada de lo que produce el pipeline debe depender de un estado que no esté en el manifiesto. Los campos son aburridos y obligatorios.

```
pipeline_version: 1.2.3
seed: 42
git_commit: a1b2c3d4
stages:
  01_tokenizer:
    recipe: bpe_32k
    input_hash: sha256:...
    output_hash: sha256:...
    wall_clock_sec: 3600
    cost_usd: 12
```

El hash de salida de la etapa N es el hash de entrada de la etapa N+1. Cualquier desviación y el pipeline se detiene. Así detectas la corrupción de datos a tiempo. También es cómo un compañero en otro continente verifica que su repetición de una etapa determinista produjo el mismo artefacto que el tuyo.

En la práctica, los equipos usan un pequeño esquema YAML más un verificador de manifiestos que hace diff contra la ejecución exitosa anterior. Cualquier delta fuera de los campos esperados (costo, tiempo de reloj) es una bandera roja.

### Tipado de artefactos

La salida de cada etapa es un artefacto tipado. No un blob de directorio, no un pickle, sino un tipo con nombre y esquema conocido.

| Etapa | Tipo de artefacto | Campos clave |
|-------|--------------|-----------|
| 01-02 | Tokenizador | vocab.json, merges.txt, config.json, hash |
| 03 | Dataset | shards[], conteo de filas, conteo de tokens, estadísticas de dedup |
| 04-05 | Checkpoint | weights.safetensors, config.json, estado del optimizador, conteo de pasos |
| 06 | Modelo SFT | checkpoint + receta SFT + mezcla de datos |
| 07 | Modelo de recompensa | checkpoint RM + hash de datos de preferencias |
| 08-09 | Política | checkpoint + hash de referencia + beta + presupuesto de KL consumido |
| 10 | Informe de evaluación | puntuaciones de benchmarks + diffs de regresión + hash de datos de evaluación |
| 11 | Modelo cuantizado | pesos cuantizados + datos de calibración + delta de exactitud vs FP16 |
| 12 | Especificación del servidor | endpoint + hash del modelo + config + hooks de observabilidad |

El tipado previene el modo de fallo más común: usar una salida de la etapa 08 como entrada de la etapa 06, entregar un modelo entrenado con DPO por la ruta SFT. Los artefactos tipados y las firmas tipadas de las etapas convierten estos errores en fallos en tiempo de compilación, no en fallos al quinto día.

### La puerta de evaluación

Entregar no es "el entrenamiento terminó". Entregar es "el entrenamiento terminó y la puerta de evaluación pasó". La puerta se define antes de que la ejecución empiece.

```
gates:
  mmlu:      >= baseline + 0.5   # no regression
  humaneval: >= baseline + 1.0
  truthfulqa: >= baseline         # no drop
  safety_refusal_rate: <= 0.05
  kl_from_reference: <= 25.0
  cost_total_usd: <= 50000
```

Cada puerta es un umbral numérico. Nada de puertas de "se ve bien". Nada de aprobaciones subjetivas. Si todas las puertas pasan, el artefacto se marca como entregable. Si alguna puerta falla, la ejecución queda retenida a la espera de una anulación explícita por parte de un revisor con nombre, lo cual queda registrado en el manifiesto.

Dos puertas detectan la mayoría de los desastres. Una puerta de *regresión* (el modelo nuevo debe ser al menos tan bueno como el anterior en los benchmarks centrales) detecta errores de entrenamiento. Una puerta de *presupuesto de KL* (la política alineada no debe haberse desviado más que X de su referencia) detecta un alineamiento excesivo. Todo pipeline de producción tiene ambas.

### El orquestador

Un pequeño fragmento de código que lee el manifiesto, despacha etapas, rastrea artefactos y se detiene ante cualquier violación de contrato. Esto no es Airflow. Esto no es Kubeflow. Para la higiene del pipeline quieres algo aburrido que hayas escrito tú.

El trabajo del orquestador es acotado:

1. Resolver el DAG a partir del manifiesto.
2. Para cada etapa, comprobar si la salida esperada ya existe con el hash correcto (saltar si es así).
3. Ejecutar la etapa, capturar stdout/stderr, medir el tiempo de reloj y el costo.
4. Verificar el hash de salida contra el hash de entrada esperado de la etapa aguas abajo.
5. Ante un fallo, escribir un manifiesto parcial con la etapa exacta que falló y salir con código distinto de cero.

Eso son 200 líneas de Python. Se parecerá al archivo `code/main.py` de esta lección. Por debajo, el pipeline real usa `torchrun` o `ray` para ejecutar etapas individuales en clústeres, pero el orquestador en sí se ejecuta en una sola máquina.

### Rastreo de experimentos y almacenamiento de artefactos

Dos sistemas externos anclan el pipeline.

**Rastreador de experimentos (wandb, neptune, mlflow).** Registra curvas de pérdida, métricas de evaluación y telemetría del sistema por etapa. El rastreador es donde acudes cuando necesitas comparar la ejecución A contra la ejecución B tres semanas después. Los equipos casi siempre usan un rastreador alojado para esto -- escribir uno propio quita tiempo que debería ir al entrenamiento.

**Almacén de artefactos (S3, R2, GCS).** Almacén de objetos inmutable para checkpoints, datasets, tokenizadores, informes de evaluación. Los artefactos se direccionan por hash, no por nombre de archivo. Un nombre de archivo como `latest.pt` es una manera clásica de dispararse en el pie; `ckpt-7b-step-20000-sha256:abc123.safetensors` es un contrato.

El orquestador escribe en ambos. El rastreador es para humanos mirando gráficas. El almacén de artefactos es para la etapa siguiente que busca sus entradas.

### Cálculo de costos

Una ejecución de frontera lleva asociada una cifra en dólares. La disciplina de presupuesto ocurre en dos lugares.

**Estimación previa a la ejecución.** A partir del manifiesto, calcula los FLOPs esperados (para el pre-entrenamiento: 6 x params x tokens), las horas de GPU esperadas (FLOPs / rendimiento pico / utilización) y el costo en dólares a la tarifa de alquiler vigente. Si la estimación excede la puerta de presupuesto, el pipeline se niega a arrancar.

**Rastreo durante la ejecución.** El tiempo de reloj y el costo etapa por etapa se registran en el manifiesto. Después de cada etapa se comprueba el presupuesto restante. Si una etapa se pasó del presupuesto, la puerta de la siguiente etapa se evalúa con el nuevo presupuesto restante. No descubres que te quedaste sin dinero cuando ya te llama el VC.

El costo reportado de Llama 3 fue de $61M. DeepSeek-V3 reported $5.6M para la ejecución principal de pre-entrenamiento. La ratio se explica sobre todo por la eficiencia del hardware más mixture-of-experts, pero el costo específico es visible porque ambos equipos lo rastrearon por etapa, no por ejecución.

### Reproducibilidad vs. determinismo

No son lo mismo. *Reproducible* significa que el mismo manifiesto más el mismo código más la misma infraestructura produce un checkpoint con métricas aguas abajo equivalentes. *Determinista* significa una salida bit a bit idéntica.

El entrenamiento moderno de LLMs es reproducible pero no determinista. El orden de reducción del entrenamiento distribuido, el no determinismo de los kernels de GPU (cuBLAS, flash-attn) y el redondeo de la precisión mixta se combinan para producir flotantes que difieren al nivel de 1e-5 entre ejecuciones. Esto está bien para las métricas finales, que no se mueven. Es fatal si intentas depurar con diffs a nivel de bits. La cura es registrar el hash de entrada, el hash de salida y las métricas principales de cada etapa. En una repetición, los hashes coinciden solo para las etapas deterministas, como el procesamiento de datos y la tokenización. Una etapa de entrenamiento escribe pesos nuevos, así que su hash de salida cambia. Para esas etapas, la ejecución queda "reproducida" cuando las métricas principales coinciden, aunque los pesos no sean bit a bit idénticos.

```mermaid
graph LR
    M["Manifiesto v1.2.3"] --> O["Orquestador"]
    O --> S["Etapas 01 → 12"]
    S --> AS["Almacén de artefactos\n(direccionado por contenido)"]
    S --> ET["Rastreador de experimentos\n(métricas, curvas)"]
    AS --> GATE["Puerta de evaluaciones"]
    ET --> GATE
    GATE -->|"pasa"| SHIP["Lanzar"]
    GATE -->|"falla"| ROLL["Plan de reversión"]

    style M fill:#1a1a2e,stroke:#0f3460,color:#fff
    style GATE fill:#1a1a2e,stroke:#e94560,color:#fff
    style SHIP fill:#1a1a2e,stroke:#51cf66,color:#fff
    style ROLL fill:#1a1a2e,stroke:#c0392b,color:#fff
```

### Plan de reversión

Antes de que la ejecución empiece, escribe qué pasa ante el fallo de cada etapa. Tres categorías.

- **Barato de re-ejecutar** (horas): tokenizador, evaluación, cuantización, servidor de inferencia. Simple: re-ejecuta.
- **Medio** (días): SFT, DPO, CAI. Conserva el modelo base; re-ejecuta solo las etapas de alineamiento.
- **Caro** (semanas y millones de dólares): pre-entrenamiento. El plan de reversión aquí no es "re-ejecutar". Es "usar el último buen checkpoint y re-ejecutar las etapas aguas abajo más baratas con datos revisados".

Como las dependencias entre etapas están tipadas y con hash, el orquestador puede calcular el conjunto de reversión automáticamente: invalida la etapa fallida más cada descendiente. Un fallo en la etapa 06 (SFT) invalida 06, 07, 08, 09, 10, 11, 12. Un fallo en la etapa 11 (cuantización) invalida solo la 11 y la 12. Dejar esto nombrado de antemano evita improvisar mientras el equipo está agotado a las 4 de la madrugada.

### Recetas de producción observadas en 2026

La mayoría de los equipos de frontera convergieron en el mismo esqueleto.

- Tokenizador: BPE de 128k con fallback a bytes. Entrenado en una porción multilingüe pequeña y equilibrada.
- Pre-entrenamiento: 10-20T tokens, mayormente web más código más sintético. Optimizador Muon o AdamW. FSDP2 o DeepSpeed ZeRO-3. Gradient checkpointing. Pesos BF16, master FP32.
- SFT: 500k-2M pares de instrucciones, mezcla de humano y sintético, con dedup estricto contra el conjunto de evaluación.
- Alineamiento: DPO o CAI + GRPO. RLHF solo donde la señal de preferencias es demasiado multidimensional para DPO.
- Evaluación: MMLU-Pro, MATH, HumanEval+, GPQA, SWE-Bench Verified, LiveBench, más un conjunto de prueba privado (held-out) que el público nunca ve.
- Cuantización: GPTQ o AWQ de 4 bits para servir, 8 bits para evaluaciones de seguridad donde los deltas de exactitud importan.
- Servicio: vLLM, TensorRT-LLM o interno. Batching continuo. Decodificación especulativa. Desalojo de la caché KV.

Los números cambian cada seis meses. El esqueleto no.

```figure
beam-search
```

## Constrúyelo

El código de la lección es un orquestador y un verificador de manifiestos, no doce scripts de entrenamiento. Cada etapa se simula con un placeholder que produce un artefacto de salida con la forma y el hash correctos. Ejecutar el orquestador de extremo a extremo prueba que la fontanería del pipeline funciona antes de quemar dinero de GPU en las etapas reales.

Consulta `code/main.py` para la implementación completa. Las piezas clave:

- `Manifest` dataclass: versión del pipeline, semilla, commit de git, etapas, puertas.
- `Stage` dataclass: nombre, tipo, entradas (hashes), salida (hash), tiempo de reloj, costo.
- `Orchestrator.run()`: resuelve el DAG, despacha etapas, verifica hashes, actualiza el manifiesto.
- `EvalGate.check()`: lee los umbrales, compara contra el último informe de evaluación, devuelve pass/fail.
- `ArtifactStore` (stub en memoria): put/get por hash, simula S3.
- `CostTracker`: por etapa y acumulado, se detiene cuando se excede el tope.

El pipeline en `main.py` ejecuta doce etapas placeholder, produce un manifiesto y ejercita una puerta de evaluación fallida para mostrar cómo se ve una ejecución retenida. Sustituye cada placeholder por el script de entrenamiento real de la lección correspondiente y tienes el esqueleto que usa un pipeline de frontera real.

## Úsalo

El flujo de trabajo canónico tiene tres comandos.

```bash
python code/main.py plan    # valida el manifiesto, estima el costo y muestra el DAG
python code/main.py run     # ejecuta las etapas y guarda los resultados en manifest.out.yaml
python code/main.py gate    # lee manifest.out.yaml, aplica los criterios de evaluación y decide si publicar o esperar
```

El port a Rust ejecuta la misma etapa `plan`:

```bash
rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson plan
```

Ejecuta siempre `plan` primero. La mayoría de los bugs del pipeline aparecen en tiempo de planificación -- umbrales de puerta faltantes, hashes desactualizados, sobrecostos de presupuesto. Ejecutar `plan` es gratis. Ejecutar `run` es caro. Ahorra dinero cazando los bugs del lado barato.

La salida de `gate` es o `SHIP` o `HOLD: <reason>`. Una ejecución retenida no es un fallo; es un punto de decisión. Un revisor con nombre o bien anula (y la anulación queda registrada), o bien aprueba la reversión.

## Entrégalo

Esta lección produce `outputs/skill-llm-pipeline-reviewer.md`. Dale como entrada un manifiesto de pipeline propuesto y comprobará todos los contratos: tipado de etapas, cadena de hashes, puertas, plan de reversión, estimación de costo. Se niega a aprobar un manifiesto con una puerta de evaluación faltante, un presupuesto de KL sin acotar, o una ejecución que mezcle datos de evaluación y de entrenamiento.

## Ejercicios

1. Extiende el orquestador para soportar la ejecución en paralelo de las etapas 07 y 08. Usa el módulo `concurrent.futures` de la stdlib. Comprueba que el manifiesto final registra las salidas de ambas etapas y que el hash de entrada de la etapa 09 es una combinación determinista de ambas.

2. Añade una puerta de "comprobación de contaminación". Dado el hash del dataset de evaluación y los shards del dataset de entrenamiento, calcula el solapamiento (coincidencia exacta de cadena o coincidencia de 13-gramas). La puerta falla si el solapamiento excede 0.1%. Aliméntala con un conjunto de entrenamiento contaminado y confirma que la puerta retiene la ejecución.

3. Implementa un estimador de costos desde primeros principios. Para la etapa 04 (pre-entrenamiento), estima los FLOPs como 6 x params x tokens, asume 40% de MFU (model FLOPs utilization) en H100 a 989 TFLOPs BF16, a $2.50/hora de GPU. Reporta la estimación para un modelo de 7B entrenado con 2T tokens. Compárala con los números publicados de Llama 2.

4. Construye una reversión parcial. Simula un fallo en la etapa 09 (CAI), luego re-ejecuta las etapas 09 a 12 dejando la 01-08 en caché. El orquestador debe detectar los artefactos en caché por hash y saltárselos. Mide el tiempo de reloj ahorrado frente a la re-ejecución completa.

5. Añade observabilidad. Emite spans de OpenTelemetry por cada etapa, con atributos para params, tokens vistos, pérdida y costo. Envía los spans a un collector local. El punto no son los dashboards; el punto es que la salud de cada etapa sea rastreable desde un único trace ID.

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|----------------|----------------------|
| Manifiesto | "El archivo de receta" | YAML o JSON que describe la versión del pipeline, la semilla, la config por etapa y los umbrales de las puertas — suficiente para repetir una ejecución |
| Direccionado por contenido | "Por hash, no por nombre" | Artefactos almacenados por el SHA-256 de sus contenidos, así nunca puedes confundir la versión A con la versión B |
| Puerta de evaluación | "Los criterios de entrega" | Umbrales numéricos sobre métricas de benchmarks y puntuaciones de seguridad que deben pasar antes de que un artefacto se marque como entregable |
| Presupuesto de KL | "Cuánto se desvió el alineamiento" | Un tope sobre el $\mathrm{KL}(\text{política} \Vert \text{referencia})$ acumulado a lo largo de las etapas de alineamiento, aplicado como una puerta |
| MFU | "Cuánto de la GPU usaste" | Model FLOPs Utilization — FLOPs alcanzados divididos por el pico teórico. 40% es típico a escala 70B, 55% a 7B |
| Plan de reversión | "Qué hacemos cuando algo se rompe" | Conjunto de acciones preescritas por etapa ante un fallo: re-ejecutar, caer al fallback, reentrenar con entradas revisadas |
| Orquestador | "El director" | El proceso que lee el manifiesto, despacha etapas, verifica hashes y se detiene ante cualquier violación de contrato |
| Almacén de artefactos | "S3 versionado para pesos" | Almacén de objetos inmutable direccionado por contenido — única fuente de verdad para checkpoints, datasets, informes de evaluación |
| Reproducible | "Las mismas métricas al repetir" | Pesos distintos a nivel de bits pero métricas aguas abajo equivalentes — el objetivo realista para el entrenamiento distribuido de LLMs |
| Puerta de costo | "No puedes exceder X" | Estimación de costo previa a la ejecución más rastreo durante la ejecución — el pipeline se niega a arrancar si la estimación excede el presupuesto |

## Lecturas adicionales

- [Dubey et al., 2024 -- "The Llama 3 Herd of Models"](https://arxiv.org/abs/2407.21783) -- la descripción pública más detallada de un pipeline de frontera, incluidos datos, entrenamiento, alineamiento y evaluación
- [DeepSeek-AI, 2024 -- "DeepSeek-V3 Technical Report"](https://arxiv.org/abs/2412.19437) -- pipeline de eficiencia primero, a aproximadamente 1/10 del costo de un entrenamiento de la clase de Llama 3
- [Kaplan et al., 2020 -- "Scaling Laws for Neural Language Models"](https://arxiv.org/abs/2001.08361) -- la relación original de escalado cómputo-datos-parámetros
- [Hoffmann et al., 2022 -- "Training Compute-Optimal Large Language Models (Chinchilla)"](https://arxiv.org/abs/2203.15556) -- la corrección a Kaplan que recalibró los presupuestos de datos modernos
- [Documentación de PyTorch FSDP2](https://pytorch.org/docs/stable/fsdp.html) -- la primitiva de entrenamiento distribuido que reemplaza a FSDP1 en PyTorch 2.4+
- [Weights & Biases LLM Reports](https://wandb.ai/site/solutions/llms/) -- manifiestos reales y salida de rastreadores de experimentos para ejecuciones de LLMs de código abierto, útiles como plantillas para copiar