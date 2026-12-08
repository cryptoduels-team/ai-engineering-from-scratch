# AI Engineering Glossary

Usa este glosario cuando una lección, un paper, una model card o una revisión de código presente un término más rápido de lo que lo explica. Busca por el término exacto o por un alias, lee primero la definición directa y luego usa la nota práctica para conectarlo con un sistema que puedas construir.

Cada entrada pertenece a una categoría de aprendizaje. `Related terms` te da los siguientes conceptos útiles sin forzar un camino fijo. Las definiciones describen el significado común de ingeniería, pero el comportamiento específico de cada proveedor puede diferir. Cuando un contrato de API o una model card discrepa de una definición general, gana la documentación oficial vigente.

The twelve categories are: Math & training; Models & inference; Data & representations; Retrieval & generation; Prompting & context; Agents & tools; Evaluation & safety; AI-native development; Infrastructure & serving; Reliability & operations; Security & governance; Multimodal systems.

## A

### Activation Checkpointing
- **Category:** Math & training
- **What it actually means:** Una técnica de memoria de entrenamiento que guarda solo las activaciones seleccionadas del forward pass y recalcula las omitidas durante la retropropagación.
- **Why it matters:** Permite entrenar modelos o secuencias más grandes dentro de un presupuesto de memoria fijo, intercambiando cómputo adicional por menor almacenamiento de activaciones.
- **In practice:** Marca checkpoint de los bloques transformer que más memoria consumen, mide el tiempo de paso adicional y mantén separados los checkpoints de recuperación de la configuración de recálculo de activaciones.
- **Common confusion:** El activation checkpointing no es un checkpoint de entrenamiento duradero. Ayuda a que un forward y un backward pasen en memoria, pero no puede reanudar una ejecución caída.
- **Related terms:** Autograd, Backpropagation, Checkpoint, Mixed Precision
- **Sources:** [Training Deep Nets with Sublinear Memory Cost](https://arxiv.org/abs/1604.06174)

### Activation Function
- **Category:** Math & training
- **What people say:** La operación no lineal entre capas.
- **What it actually means:** Una función que se aplica después de una capa lineal o afín e introduce no linealidad. Sin ella, componer capas con pesos y sesgos colapsa en una única transformación afín. ReLU, GELU y SiLU son opciones comunes. La elección afecta directamente a si los gradientes fluyen durante el entrenamiento.
- **Learn it:** [Activation Functions](../phases/03-deep-learning-core/04-activation-functions/)
- **Related terms:** ReLU, Gradient, Backpropagation

### Adam (Optimizer)
- **Category:** Math & training
- **What people say:** El optimizer que usas sin pensarlo.
- **What it actually means:** Adaptive Moment Estimation. Combina un promedio exponencial de gradientes con un promedio exponencial de gradientes al cuadrado, aplica corrección de sesgo y adapta la escala del update por parámetro. Es un baseline útil, pero aún necesita una learning rate y un schedule adecuados.
- **Common confusion:** Adam es un baseline fuerte, no el mejor optimizer universal.
- **Sources:** [Adam paper](https://arxiv.org/abs/1412.6980)
- **Related terms:** AdamW, Optimizer, Learning Rate

### AdamW
- **Category:** Math & training
- **What people say:** Adam con el weight decay arreglado.
- **What it actually means:** Una variante de Adam que desacopla el weight decay del update de parámetros basado en gradiente. Eso hace que el comportamiento de encogimiento sea más fácil de razonar que añadir una penalización L2 dentro del gradiente escalado adaptativamente de Adam.
- **Common confusion:** El weight decay desacoplado no hace a AdamW óptimo de forma universal. El modelo, los datos y la escala de entrenamiento siguen determinando el mejor optimizer y schedule.
- **Sources:** [Decoupled Weight Decay Regularization](https://arxiv.org/abs/1711.05101)
- **Related terms:** Adam (Optimizer), Weight Decay, Optimizer

### Admission Control
- **Category:** Reliability & operations
- **What it actually means:** Una puerta previa a la aceptación que decide si una solicitud puede entrar en una cola o servicio acotado según la capacidad, la prioridad y la política vigentes del sistema.
- **Why it matters:** Rechazar trabajo en exceso en un límite controlado protege las solicitudes admitidas del crecimiento de colas, las cascadas de timeouts y el agotamiento de recursos.
- **In practice:** Estima el coste de la solicitud, revisa la capacidad del tenant y del sistema, reserva atómicamente el presupuesto necesario e identifica el scope sobrecargado al rechazar. Da guidance de retry solo cuando la condición es transitoria y el presupuesto de retry del caller permite otro intento.
- **Common confusion:** El admission control actúa antes de la aceptación. El load shedding puede rechazar o eliminar trabajo en la entrada, en colas, en dependencias o en otros límites de sobrecarga.
- **Related terms:** Load Shedding, Backpressure, Rate Limit, Saturation
- **Sources:** [Google SRE: Handling Overload](https://sre.google/sre-book/handling-overload/)

### Agent
- **Category:** Agents & tools
- **What people say:** Un modelo autónomo que piensa y actúa solo.
- **What it actually means:** Un sistema de software que permite a un modelo seleccionar acciones hacia un objetivo, observar resultados de tools o del entorno y continuar bajo una política de orquestación. Un agente puede usar un loop, una máquina de estados, un workflow engine o aprobaciones humanas. El modelo es un componente, no el sistema completo.
- **Why it matters:** La fiabilidad viene del harness, los contratos de tools, el estado, los permisos y la verificación alrededor del modelo.
- **In practice:** Un coding agent lee el contexto del repositorio, propone un patch, corre tests en un sandbox y se detiene para obtener aprobación antes del despliegue.
- **Common confusion:** La autonomía es un grado de autoridad delegada, no una propiedad requerida de todo agente.
- **Learn it:** [The Agent Loop](../phases/14-agent-engineering/01-the-agent-loop/)
- **Related terms:** Agent Harness, Agent State, Tool Contract, Human-in-the-Loop (HITL)

### Agent Harness
- **Category:** Agents & tools
- **What it actually means:** El runtime alrededor de un modelo que ensambla contexto, expone tools, gestiona estado, aplica límites, registra traces y decide cuándo el agente debe continuar, reintentar, preguntar o parar.
- **Why it matters:** Dos sistemas con el mismo modelo pueden rendir de forma muy distinta porque sus harnesses proveen contexto, tools, feedback y límites de seguridad diferentes.
- **In practice:** Tu harness puede limitar a un agente a cinco tool calls, persistir un checkpoint tras cada patch aceptado y exigir un comando de tests que pase antes de completar.
- **Common confusion:** Un harness es más amplio que una plantilla de prompt y más estrecho que el producto completo.
- **Learn it:** [Minimal Agent Workbench](../phases/14-agent-engineering/32-minimal-agent-workbench/)
- **Related terms:** Agent, Tool Contract, Agent State, Verification Gate, Sandbox

### Agent Memory
- **Category:** Agents & tools
- **What it actually means:** Información almacenada fuera del modelo y seleccionada para su uso en pasos posteriores del agente, como decisiones previas, preferencias del usuario, episodios de tareas o hechos verificados.
- **Why it matters:** Le da al agente continuidad más allá de una context window sin forzar que cada evento pasado entre en cada prompt.
- **In practice:** Almacena el resultado compacto de una tarea con procedencia, recupéralo solo cuando sea relevante y deja que el usuario inspeccione o corrija información personal duradera.
- **Common confusion:** La memoria del agente no es lo mismo que el estado del agente. El estado rastrea la ejecución actual; la memoria preserva información seleccionada para posibles ejecuciones futuras.
- **Related terms:** Agent State, Context Engineering, Checkpoint, Semantic Cache
- **Sources:** [Generative Agents](https://arxiv.org/abs/2304.03442)

### Agent State
- **Category:** Agents & tools
- **What it actually means:** Los datos explícitos que un agente arrastra entre pasos, como el objetivo actual, acciones completadas, resultados de tools, preguntas abiertas, presupuestos, aprobaciones y referencias a artefactos.
- **Why it matters:** El estado explícito hace que las tareas largas sean reanudables e inspeccionables, y menos dependientes de que el modelo reconstruya el progreso desde una transcripción.
- **In practice:** Guarda el issue seleccionado, los archivos modificados, el último resultado de tests y los checks restantes en un objeto tipado que se actualiza tras cada acción.
- **Common confusion:** El estado no es lo mismo que el historial de conversación. Una transcripción es evidencia; el estado es el registro operacional compacto que se usa para decidir qué sigue.
- **Learn it:** [Repository Memory and State](../phases/14-agent-engineering/34-repo-memory-and-state/)
- **Related terms:** Checkpoint, Durable Execution, Context Engineering, Handoff

### Agent Skill
- **Category:** Agents & tools
- **What it actually means:** Un directorio descubrible de instrucciones procedimentales cuyo punto de entrada es `SKILL.md`, con referencias, scripts y assets opcionales que un runtime compatible puede cargar por etapas.
- **Why it matters:** Empaqueta conocimiento de tarea reutilizable por separado de una conversación, manteniendo el contexto más profundo y los helpers deterministas disponibles bajo demanda.
- **In practice:** Publica un nombre compacto y una descripción de routing, carga el workflow solo tras activarlo y lee referencias específicas de rama cuando la tarea las alcanza.
- **Common confusion:** Activar una skill aporta contexto. No expone una tool, no concede permiso, no crea un sandbox ni demuestra que el trabajo resultante sea correcto.
- **Learn it:** [Agent Skills: Portable Contract and Runtime Boundary](../phases/13-tools-and-protocols/22-skills-and-agent-sdks/)
- **Related terms:** Skill Bundle, Skill Catalog, Skill Invocation, Progressive Disclosure, MCP (Model Context Protocol)
- **Sources:** [Agent Skills specification](https://agentskills.io/specification)

### AI Risk Assessment
- **Category:** Security & governance
- **What it actually means:** Un análisis documentado de cómo un sistema de IA puede afectar a personas, organizaciones y entornos, incluyendo contexto, peligros, probabilidad, impacto, controles, riesgo residual y responsabilidades de monitoreo.
- **Why it matters:** La capacidad del modelo por sí sola no determina el riesgo. El contexto de despliegue, los grupos afectados, la autoridad humana, los datos y las integraciones del sistema cambian tanto los daños como los controles requeridos.
- **In practice:** Define el uso previsto y las partes afectadas, identifica escenarios creíbles de fallo y mal uso, asigna responsables a los controles, registra el riesgo residual y fija disparadores de revisión ante cambios materiales.
- **Common confusion:** Una evaluación de riesgo apoya una decisión bajo supuestos declarados. No es un certificado de seguridad único ni una prueba de que se hayan encontrado todos los peligros.
- **Related terms:** Threat Model, Guardrails, Human-in-the-Loop (HITL), Data Classification
- **Sources:** [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)

### Alignment
- **Category:** Evaluation & safety
- **What people say:** Hacer que la IA sea segura.
- **What it actually means:** El esfuerzo por hacer que un modelo o sistema de IA se comporte de formas acordes con objetivos, restricciones y preferencias humanas previstos, tanto en situaciones esperadas como adversarias.
- **Why it matters:** Un sistema puede optimizar la métrica declarada mientras viola la intención real del usuario, así que la alineación requiere evaluación, supervisión y controles del sistema además del entrenamiento del modelo.
- **Related terms:** Guardrails, Evaluation (Eval), Human-in-the-Loop (HITL)

### Approval Gate
- **Category:** Agents & tools
- **What it actually means:** Un punto de control que bloquea una acción consecuencial hasta que una persona autorizada o una política concede permiso.
- **Why it matters:** Limita el radio de impacto de decisiones inciertas del modelo preservando la automatización para trabajo reversible.
- **In practice:** Deja que un agente redacte una migración de base de datos y la ejecute contra una base de datos desechable, pero exige que un owner apruebe cualquier ejecución en producción.
- **Common confusion:** Un approval gate pregunta si una acción está autorizada. Un verification gate pregunta si la evidencia muestra que la acción es correcta.
- **Learn it:** [Verification Gates](../phases/14-agent-engineering/38-verification-gates/)
- **Related terms:** Human-in-the-Loop (HITL), Verification Gate, Least Privilege

### Approximate Nearest Neighbor (ANN)
- **Category:** Retrieval & generation
- **What it actually means:** Un método de búsqueda que devuelve vectores probablemente entre los más cercanos a una query sin comparar exhaustivamente la query con cada vector almacenado.
- **Why it matters:** La aproximación hace prácticos los índices vectoriales grandes, pero introduce un tradeoff medible entre velocidad de búsqueda, memoria y recall de recuperación.
- **In practice:** Ajusta los parámetros del índice y la búsqueda contra un conjunto de queries reservado, y reporta la latencia junto con Recall@K en vez de asumir que se encuentra cada vecino verdadero.
- **Common confusion:** ANN describe un objetivo y un tradeoff de búsqueda, mientras que HNSW es un algoritmo de índice particular que puede implementarlo.
- **Related terms:** Vector Database, HNSW, Cosine Similarity, Recall@K
- **Sources:** [Efficient and Robust Approximate Nearest Neighbor Search Using HNSW](https://dl.acm.org/doi/10.1109/TPAMI.2018.2889473)

### Attention
- **Category:** Models & inference
- **What people say:** Cómo un modelo se fija en los tokens importantes.
- **What it actually means:** Un mecanismo que forma representaciones contextuales comparando vectores query con vectores key, normalizando los scores resultantes y usándolos para combinar vectores value. Masks, reglas de posición o patrones sparse pueden restringir qué posiciones participan.
- **Why it matters:** La attention permite a un modelo enrutar información entre posiciones de la secuencia, pero por sí sola no explica ni prueba lo que el modelo entendió.
- **Common confusion:** Los pesos de attention son coeficientes de cómputo, no una explicación fiel del razonamiento del modelo.
- **Learn it:** [Self-Attention from Scratch](../phases/07-transformers-deep-dive/02-self-attention-from-scratch/)
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
- **Related terms:** Self-Attention, Transformer, KV Cache

### Audio Token
- **Category:** Multimodal systems
- **What it actually means:** Un identificador discreto producido por un codec o tokenizer de audio para un segmento corto o una característica de una señal de audio, a veces a través de varios codebooks.
- **Why it matters:** Las representaciones discretas de audio permiten que los modelos de secuencia procesen, predigan, almacenen o generen sonido usando arquitecturas orientadas a tokens.
- **In practice:** Versiona el codec junto con el modelo, preserva metadatos de sample rate y codebook, mide la calidad de reconstrucción y distingue entre audio tokens semánticos y tokens de compresión de waveform.
- **Common confusion:** Un audio token no es una duración fija, un fonema ni una palabra. Su significado y su duración dependen del diseño del tokenizer y del codebook.
- **Learn it:** [Neural Audio Codecs](../phases/06-speech-and-audio/13-neural-audio-codecs/)
- **Related terms:** Token, Embedding, Automatic Speech Recognition (ASR), Multimodal Model
- **Sources:** [SoundStream](https://arxiv.org/abs/2107.03312)

### Audit Log
- **Category:** Security & governance
- **What it actually means:** Un registro duradero con control de acceso de eventos relevantes para seguridad o accountability, incluyendo quién o qué actuó, qué cambió, cuándo ocurrió y el estado resultante.
- **Why it matters:** Las acciones consequenceles de un agente necesitan evidencia que soporte investigación, revisión de políticas y responsabilidad más allá del debugging de performance.
- **In practice:** Registra la autorización de tools, decisiones de aprobación, escrituras externas, versiones de política e identificadores de artefactos, mientras redactas secretos y restringes el acceso al log.
- **Common confusion:** Un trace ayuda a diagnosticar un camino de ejecución. Un audit log preserva los eventos requeridos para accountability entre ejecuciones y a lo largo del tiempo.
- **Related terms:** Trace, Observability, Approval Gate, Provenance Attestation
- **Sources:** [NIST SP 800-92](https://csrc.nist.gov/pubs/sp/800/92/final)

### Autograd
- **Category:** Math & training
- **What people say:** Gradientes automáticos.
- **What it actually means:** Un sistema que registra o transforma operaciones sobre tensores para poder calcular derivadas, usualmente con diferenciación automática en modo reverso. Tú escribes el forward computation y el framework deriva los gradientes necesarios para la retropropagación.
- **Learn it:** [Chain Rule and Automatic Differentiation](../phases/01-math-foundations/05-chain-rule-and-autodiff/)
- **Related terms:** Backpropagation, Gradient, Tensor

### Automatic Speech Recognition (ASR)
- **Category:** Multimodal systems
- **What it actually means:** La tarea y el pipeline de sistema que mapea una señal de voz a una transcripción, a veces con timing opcional por token o segmento e información de confianza.
- **Why it matters:** Las interfaces de voz dependen de más que modelado de lenguaje. La variación acústica, la segmentación, el decoding, el vocabulario y las condiciones del dominio afectan la transcripción final.
- **In practice:** Evalúa errores de palabra o carácter por idioma, hablante, ruido y dominio, conserva timestamps cuando el grounding posterior los necesite y prueba exactamente el preprocessing de audio usado en producción.
- **Common confusion:** El ASR transcribe lo que se dijo. Determinar quién habló requiere diarización o reconocimiento de hablante, mientras que la traducción y la comprensión de intención son tareas separadas.
- **Learn it:** [Speech Recognition and ASR](../phases/06-speech-and-audio/04-speech-recognition-asr/)
- **Related terms:** Audio Token, Encoder, Tokenization, Multimodal Model
- **Sources:** [Connectionist Temporal Classification](https://www.cs.toronto.edu/~graves/icml_2006.pdf)

### Autoregressive
- **Category:** Models & inference
- **What people say:** El modelo genera una palabra a la vez.
- **What it actually means:** Una factorización en la que cada token de salida se predice a partir de los tokens que lo preceden. Durante la generación, el token seleccionado se añade a la secuencia y pasa a formar parte del contexto de la siguiente predicción.
- **Common confusion:** La unidad es un token, no necesariamente una palabra, y la generación puede usar métodos de decoding distintos a seleccionar siempre el token de mayor probabilidad.
- **Related terms:** Token, Temperature, KV Cache

### Autoscaling
- **Category:** Infrastructure & serving
- **What it actually means:** Un loop de control que cambia el número o la capacidad de los workers de serving a partir de la demanda observada, el uso de recursos o métricas de aplicación, dentro de límites configurados.
- **Why it matters:** Las workloads de IA pueden cambiar más rápido que el provisioning manual, pero las decisiones de escalado deben considerar el tiempo de carga del modelo, la disponibilidad de aceleradores, el queueing y el coste de las solicitudes.
- **In practice:** Escala desde una señal de demanda ligada al trabajo útil, fija capacidad mínima caliente, limita el churn de scale-down y verifica que las nuevas réplicas pasen los readiness checks antes de recibir tráfico.
- **Common confusion:** El autoscaling añade o quita capacidad. No hace que una dependencia sobrecargada vaya más rápido ni garantiza poder adquirir hardware a tiempo.
- **Learn it:** [GPU Autoscaling on Kubernetes](../phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/)
- **Related terms:** Model Serving, Saturation, Readiness Probe, Backpressure
- **Sources:** [Kubernetes Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)

### Availability
- **Category:** Reliability & operations
- **What it actually means:** La proporción de interacciones de servicio elegibles o ventanas de tiempo en las que los usuarios pueden obtener el servicio aceptable definido, bajo un límite de medición declarado.
- **Why it matters:** Un servicio puede estar corriendo y aun así los usuarios no poder completar solicitudes útiles, así que la disponibilidad debe ligarse al éxito visible para el usuario, no solo al uptime del proceso.
- **In practice:** Define eventos elegibles y resultados aceptables, excluye solo casos documentados, calcula el indicador sobre una ventana fija e investiga tanto fallos totales como degradaciones parciales prolongadas.
- **Common confusion:** La disponibilidad es un resultado de fiabilidad. No describe latencia, correctitud, seguridad ni la experiencia de cada segmento de usuarios.
- **Related terms:** Service Level Indicator (SLI), Service Level Objective (SLO), Error Budget, Incident Response
- **Sources:** [Google SRE: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)

## B

### Backpressure
- **Category:** AI-native development
- **What it actually means:** Un mecanismo de control de flujo que ralentiza o rechaza trabajo upstream cuando un componente downstream no puede procesarlo de forma segura a la tasa actual.
- **Why it matters:** Sin backpressure, ejecuciones de agentes encoladas, tool calls o eventos en stream pueden agotar memoria, exceder rate limits y amplificar reintentos.
- **In practice:** Cuando la cola del evaluador alcanza su límite, pausa nuevos jobs de agente o devuelve una respuesta reintentabling en vez de aceptar trabajo sin límite.
- **Common confusion:** El backpressure protege la capacidad antes del fallo. Un circuit breaker detiene llamadas después de que los fallos muestran que una dependencia está mal.
- **Related terms:** Rate Limit, Retry with Backoff, Circuit Breaker

### Backpropagation
- **Category:** Math & training
- **What people say:** Cómo aprenden las redes neuronales.
- **What it actually means:** Una aplicación eficiente de la regla de la cadena que propaga derivadas desde una pérdida escalar hacia atrás a través de un grafo de cómputo. Calcula gradientes; un optimizer usa esos gradientes para actualizar parámetros.
- **Common confusion:** La retropropagación calcula gradientes. No elige la regla de update ni la learning rate.
- **Why it's called that:** Derivative information moves backward from the loss toward earlier operations.
- **Learn it:** [Backpropagation from Scratch](../phases/03-deep-learning-core/03-backpropagation/)
- **Related terms:** Autograd, Gradient, Optimizer

### Batch Size
- **Category:** Math & training
- **What people say:** Cuántos ejemplos se procesan a la vez.
- **What it actually means:** El número de ejemplos cuyas pérdidas contribuyen a una estimación de gradiente antes de un update del optimizer. Los batches más grandes pueden mejorar la utilización del hardware y reducir el ruido del gradiente, pero requieren más memoria y pueden necesitar opciones distintas de learning rate o scheduling.
- **Common confusion:** No existe un rango o regla universal de batch size que diga que cada aumento de batch debe producir el mismo aumento de learning rate.
- **Related terms:** Learning Rate, Gradient, Optimizer

### Benchmark Contamination
- **Category:** Evaluation & safety
- **What it actually means:** Solapamiento o fuga de información entre ejemplos de evaluación y datos usados para preentrenar, tunear, promptear, seleccionar o mejorar de otro modo el sistema evaluado.
- **Why it matters:** La contaminación puede hacer que un score de benchmark refleje exposición previa en vez de la capacidad de generalizar a tareas no vistas.
- **In practice:** Rastrea la procedencia del dataset, busca duplicados exactos y aproximados en las fuentes de entrenamiento, reserva casos de test privados y renueva los evals públicos con ejemplos recién creados.
- **Common confusion:** La contaminación es más amplia que la copia exacta. Paráfrasis, claves de respuesta, metadatos del benchmark y tuning repetido de prompts también pueden filtrar información de evaluación.
- **Related terms:** Data Leakage, Data Deduplication, Eval Set, Exact Match (EM)
- **Sources:** [Investigating Data Contamination in Modern Benchmarks for Large Language Models](https://arxiv.org/abs/2311.09783)

### BM25
- **Category:** Retrieval & generation
- **What it actually means:** Una función de ranking léxico que puntúa un documento según coincidencias de términos de la query, contando la rareza del término, las ocurrencias repetidas y la longitud del documento.
- **Why it matters:** Es un baseline fuerte de recuperación por término exacto y complementa la recuperación dense para identificadores, palabras raras y frases de dominio.
- **In practice:** Recupera candidatos con BM25 y búsqueda dense, combina sus ranks y evalúa los resultados combinados antes de añadir un reranker más caro.
- **Common confusion:** BM25 no entiende la similitud semántica directamente, y su score no tiene un significado universal entre distintas queries o configuraciones de índice.
- **Related terms:** Hybrid Retrieval, Dense Retrieval, Reranker, RAG (Retrieval-Augmented Generation)
- **Sources:** [The Probabilistic Relevance Framework: BM25 and Beyond](https://doi.org/10.1561/1500000019)

### Byte Pair Encoding (BPE)
- **Category:** Data & representations
- **What it actually means:** Un método de tokenización subword que fusiona repetidamente unidades adyacentes frecuentes para construir un vocabulario fijo a partir del texto de entrenamiento.
- **Why it matters:** Equilibra el tamaño del vocabulario con la capacidad de representar palabras raras o no vistas como unidades más pequeñas.
- **In practice:** Entrena el tokenizer solo con splits de corpus aprobados, versiona sus reglas de merge con el modelo e inspecciona cómo segmenta código, texto multilingüe y espacios.
- **Common confusion:** BPE es una familia de tokenizers, no una descripción universal de cómo cada modelo crea tokens.
- **Related terms:** Tokenization, Vocabulary, Token, Embedding
- **Sources:** [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)

## C

### Calibration
- **Category:** Evaluation & safety
- **What it actually means:** La concordancia entre la confianza declarada por un sistema y la frecuencia observada con la que las predicciones a esa confianza son correctas.
- **Why it matters:** Un sistema puede ser preciso en promedio y aun así peligrosamente overconfident en los casos donde la gente confía en su score.
- **In practice:** Agrupa predicciones por confianza, compara confianza con precisión empírica y recalibra o abstente cuando la brecha sea inaceptable.
- **Common confusion:** La calibración mide la fiabilidad de la confianza, no la precisión global, la factualidad ni la calidad del razonamiento.
- **Related terms:** Softmax, Evaluation (Eval), Precision & Recall, Logits
- **Sources:** [On Calibration of Modern Neural Networks](https://proceedings.mlr.press/v70/guo17a.html)

### Canary Release
- **Category:** Reliability & operations
- **What it actually means:** Una estrategia de deploy que expone una versión nueva a una porción limitada de tráfico o infraestructura antes de expandir el rollout.
- **Why it matters:** Limita el impacto de defectos y te da evidencia en producción antes de que el nuevo modelo, prompt, agente o servicio llegue a todos.
- **In practice:** Enruta una cohorte pequeña y elegible al release, compara métricas de calidad y operación con el control y para o haz rollback ante fallos predefinidos.
- **Common confusion:** Un canary release limita la exposición; no reemplaza los tests previos al deploy, la aprobación ni la preparación de rollback.
- **Related terms:** Evaluation (Eval), Observability, Rollback, Verification Gate
- **Sources:** [Kubernetes Deployments: Canary Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#canary-deployment)

### Chain of Thought (CoT)
- **Category:** Prompting & context
- **What people say:** Pedirle al modelo que muestre cada paso de su pensamiento.
- **What it actually means:** Razonamiento intermedio usado para descomponer una tarea antes de producir una respuesta. Un prompt puede pedir una justificación visible, mientras que algunos sistemas usan razonamiento interno que no se devuelve al usuario.
- **Why it matters:** La descomposición puede ayudar en tareas multi-paso, pero una justificación fluida no es prueba de que la respuesta sea correcta ni de que el texto represente fielmente el cómputo interno del modelo.
- **In practice:** Pide un plan conciso, verifica el resultado de forma independiente y solicita cálculos o citas verificables en vez de confiar en una transcripción larga de razonamiento.
- **Common confusion:** La chain of thought no es un sustituto de tools, tests ni verificación externa.
- **Learn it:** [Few-Shot and Chain of Thought](../phases/11-llm-engineering/02-few-shot-cot/)
- **Related terms:** Prompt Engineering, Verification Gate, Evaluation (Eval)

### Checkpoint
- **Category:** Agents & tools
- **What it actually means:** Un snapshot duradero usado para reanudar desde un límite conocido. En un workflow, almacena estado operacional y referencias a artefactos. En entrenamiento de modelos, puede almacenar parámetros, estado del optimizer, del scheduler y la posición de entrenamiento.
- **Why it matters:** Los workflows de larga duración y los entrenamientos pueden recuperarse de una interrupción sin repetir trabajo completado ni perder progreso costoso.
- **In practice:** Guarda el patch aceptado de un agente y la evidencia de tests tras un paso verificado, o guarda los pesos, el estado del optimizer, el estado aleatorio y la posición de datos de un entrenamiento antes de apagarlo.
- **Common confusion:** Un checkpoint de workflow y uno de entrenamiento de modelo sirven al mismo objetivo de recuperación pero preservan estado diferente. Ninguno es simplemente una transcripción o un archivo de pesos sin metadata de reanudación.
- **Learn it:** [Checkpoint Save and Resume](../phases/19-capstone-projects/47-checkpoint-save-resume/); [Repository Memory and State](../phases/14-agent-engineering/34-repo-memory-and-state/)
- **Related terms:** Agent State, Durable Execution, Parameter, Optimizer

### Chunked Prefill
- **Category:** Infrastructure & serving
- **What it actually means:** Una técnica de serving que divide el trabajo de prefill de un prompt largo en piezas más pequeñas y schedulables, para que el procesamiento del prompt pueda intercalarse con el decode de otras solicitudes.
- **Why it matters:** Un prompt largo puede ocupar el acelerador y retrasar generaciones activas, produciendo mala latencia de cola incluso cuando el throughput total parece sano.
- **In practice:** Elige una política de chunks desde workloads medidas, cuenta el overhead de scheduling y compara finalización de prefill, latencia de decode y goodput bajo longitudes de prompt mixtas.
- **Common confusion:** El chunked prefill cambia cómo se agenda el cómputo del prompt. No divide el contexto del usuario en chunks semánticos independientes ni cambia la context window del modelo.
- **Learn it:** [vLLM Serving Internals](../phases/17-infrastructure-and-production/04-vllm-serving-internals/)
- **Related terms:** Prefill, Decode Phase, Dynamic Batching, Tail Latency
- **Sources:** [Sarathi-Serve](https://arxiv.org/abs/2403.02310)

### Chunking
- **Category:** Retrieval & generation
- **What people say:** Dividir documentos en piezas.
- **What it actually means:** Dividir el material fuente en unidades recuperables antes de indexar. Los límites de chunk, el solapamiento, la metadata y la estructura del documento determinan si la recuperación devuelve suficiente contexto sin inundar el prompt.
- **Why it matters:** La estrategia de chunking correcta depende de la forma del documento, el tipo de query, el modelo de embedding y los resultados de evaluación. No hay un tamaño de tokens ni un porcentaje de solapamiento universal.
- **In practice:** Mantén intactos encabezados y bloques de código, adjunta metadata de fuente y luego mide la calidad de recuperación con preguntas reales antes de tunear el tamaño.
- **Related terms:** RAG (Retrieval-Augmented Generation), Reranker, Grounding

### Circuit Breaker
- **Category:** AI-native development
- **What it actually means:** Un control de fiabilidad que detiene temporalmente las llamadas a una dependencia después de que los fallos cruzan un umbral, y luego sondea si la dependencia se recuperó.
- **Why it matters:** Evita que fallos repetidos de modelo o tool consuman latencia, presupuesto y capacidad en el resto del sistema.
- **In practice:** Abre el breaker tras timeouts repetidos del proveedor, haz failover o devuelve una respuesta controlada y luego permite una sonda de salud limitada tras un cooldown.
- **Common confusion:** Un circuit breaker reacciona a la salud de la dependencia. Un rate limit controla el volumen de solicitudes permitido.
- **Related terms:** Retry with Backoff, Rate Limit, Model Router, Backpressure

### CNN (Convolutional Neural Network)
- **Category:** Models & inference
- **What people say:** Una red neuronal para imágenes.
- **What it actually means:** Una red neuronal que usa operaciones de convolución (filtros deslizantes sobre la entrada) para detectar patrones locales. Apilar convoluciones detecta features cada vez más complejos: bordes, texturas, objetos.
- **Common confusion:** Las convoluciones también funcionan con audio, series temporales y otros datos tipo grilla.
- **Related terms:** Feature, Inductive Bias, Activation Function

### Coding Agent
- **Category:** AI-native development
- **What it actually means:** Un agente especializado en trabajo de software que puede inspeccionar un repositorio, editar archivos, correr herramientas de desarrollo y usar sus salidas para avanzar una tarea de ingeniería acotada.
- **Why it matters:** Su valor depende del contexto del repositorio, los permisos de tools, los límites de revisión y la verificación, no solo de la calidad de generación de código.
- **In practice:** Dale al agente un issue, un scope contract, instrucciones del repositorio y un comando de tests; revisa el patch resultante y la evidencia antes de aceptarlo.
- **Common confusion:** Un asistente de código que solo sugiere texto no es necesariamente un agente. El agente actúa a través de tools y observa resultados.
- **Learn it:** [Skill Discovery and Progressive Disclosure](../phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/)
- **Related terms:** Agent Harness, Repository Map, Patch, Scope Contract, Reviewer Agent

### Compensating Action
- **Category:** Agents & tools
- **What it actually means:** Una operación deliberada que contrarresta semánticamente un efecto lateral ya completado cuando la operación original no puede revertirse de forma atómica.
- **Why it matters:** Los workflows de agente multi-paso cruzan bases de datos y servicios externos donde un fallo posterior no puede deshacer escrituras anteriores en una sola transacción.
- **In practice:** Si un workflow de reservas cobra una tarjeta pero falla la reserva, emite un reembolso trazado y preserva ambos eventos en vez de borrar el historial.
- **Common confusion:** La compensación es una nueva acción de negocio, no un viaje en el tiempo. Puede fallar y por eso necesita idempotencia, monitoreo y escalamiento.
- **Related terms:** Durable Execution, Idempotency, Checkpoint, Approval Gate
- **Sources:** [Sagas](https://dl.acm.org/doi/10.1145/38713.38742)

### Content Provenance
- **Category:** Security & governance
- **What it actually means:** Información verificable sobre el origen y el historial de edición de un medio u otro contenido digital, incluyendo los actores, tools, transformaciones y afirmaciones adjuntas a él.
- **Why it matters:** Los sistemas generativos hacen difícil inferir claims de origen solo por la apariencia, así que consumidores y plataformas necesitan evidencia inspeccionable sobre cómo se produjo el contenido.
- **In practice:** Vincula las afirmaciones de procedencia al contenido, fírmalas con identidades controladas, preserva el historial de transformaciones y muestra claramente cuando falta evidencia o no puede verificarse.
- **Common confusion:** La procedencia puede establecer quién afirmó un historial y si el registro fue alterado. No prueba que el evento representado sea verdadero ni que el contenido sea inofensivo.
- **Learn it:** [Watermarking, SynthID, Stable Signature, and C2PA](../phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/)
- **Related terms:** Data Provenance, Provenance Attestation, Audit Log, Grounding
- **Sources:** [C2PA Technical Specification](https://c2pa.org/specifications/specifications/2.2/specs/C2PA_Specification.html)

### Context Compression
- **Category:** Prompting & context
- **What it actually means:** Reducir la huella de tokens del material fuente intentando preservar la información requerida para una decisión posterior del modelo.
- **Why it matters:** La compresión puede hacer que tareas largas entren en presupuesto, pero cada detalle omitido crea el riesgo de que el modelo pierda evidencia, restricciones o estado sin resolver.
- **In practice:** Preserva hechos autoritativos e identificadores verbatim, resume historial redundante, adjunta punteros a fuentes y prueba el contexto comprimido en tareas representativas.
- **Common confusion:** La compresión es con pérdida salvo que retenga el original completo. Un resumen más corto no es automáticamente un contexto equivalente.
- **Related terms:** Token Budget, Context Engineering, Progressive Disclosure, Handoff
- **Sources:** [LLMLingua](https://arxiv.org/abs/2310.05736)

### Context Engineering
- **Category:** Prompting & context
- **What it actually means:** Diseñar el entorno de información completo que se provee a un modelo en cada paso, incluyendo instrucciones, archivos seleccionados, evidencia recuperada, resultados de tools, ejemplos, estado y restricciones de salida.
- **Why it matters:** El rendimiento del modelo a menudo falla porque la evidencia relevante falta, está desactualizada, está mal ordenada o queda aplastada por ruido.
- **In practice:** Construye un paquete de tarea compacto con el objetivo, las reglas del repositorio, las interfaces relevantes, el output reciente de tools y las decisiones sin resolver, y actualízalo conforme cambia el estado.
- **Common confusion:** La prompt engineering se enfoca en la redacción de instrucciones. La context engineering también decide qué evidencia y qué estado entran al contexto de trabajo del modelo.
- **Learn it:** [Context Engineering](../phases/11-llm-engineering/05-context-engineering/)
- **Related terms:** Context Window, Progressive Disclosure, Agent State, Repository Map

### Context Window
- **Category:** Prompting & context
- **What people say:** Cuánto recuerda el modelo.
- **What it actually means:** La capacidad máxima de tokens disponible para una inferencia del modelo bajo un contrato específico de modelo y API. La capacidad puede incluir instrucciones de sistema, mensajes, contenido recuperado, intercambios con tools y salida generada, con contabilidad específica del proveedor y límites de salida.
- **Why it matters:** El historial de conversación solo está disponible cuando la aplicación lo envía o lo reconstruye. Una ventana grande no garantiza que cada detalle incluido se use de forma fiable.
- **Common confusion:** El contexto es entrada temporal de una inferencia. La memoria duradera se almacena fuera del modelo y se selecciona de vuelta a contextos posteriores.
- **Learn it:** [Context Engineering](../phases/11-llm-engineering/05-context-engineering/)
- **Related terms:** Token Budget, Context Engineering, Prompt Cache, Agent State

### Continuous Batching
- **Category:** Infrastructure & serving
- **What it actually means:** Un scheduler de serving que añade y elimina solicitudes de generación en los límites de iteración en vez de esperar a que cada solicitud de un batch fijo termine.
- **Why it matters:** Las solicitudes autoregresivas producen longitudes de salida distintas, así que el continuous batching puede mantener los aceleradores utilizados sin obligar a las solicitudes cortas a esperar la más larga.
- **In practice:** Admite nuevas solicitudes cuando hay capacidad disponible, rastrea la latencia por solicitud y aplica backpressure cuando el batch activo o el presupuesto de cache KV está lleno.
- **Common confusion:** El continuous batching es una política de scheduling de inferencia, no acumulación de gradientes ni una técnica de batch size de entrenamiento.
- **Related terms:** Dynamic Batching, Decode Phase, Backpressure, Rate Limit
- **Sources:** [Orca](https://www.usenix.org/conference/osdi22/presentation/yu)

### Contrastive Learning
- **Category:** Math & training
- **What people say:** Aprender por comparación.
- **What it actually means:** Entrenamiento que acerca pares similares y aleja pares disímiles en el espacio de embeddings. CLIP usa esto: pares imagen-texto que coinciden vs los que no.
- **Related terms:** Embedding, Cosine Similarity, Loss Function

### Cosine Similarity
- **Category:** Data & representations
- **What people say:** Cuánto se parecen dos vectores.
- **What it actually means:** El producto punto normalizado de dos vectores. Compara su dirección en vez de su magnitud y varía de -1 a 1 para vectores de valores reales.
- **Common confusion:** La alta similitud coseno solo tiene sentido relativo al modelo de embedding y a la distribución de datos. No prueba equivalencia factual ni semántica.
- **Related terms:** Embedding, Semantic Search, Reranker

### Cost per Successful Task
- **Category:** AI-native development
- **What it actually means:** El coste total del sistema dividido entre el número de tareas que satisfacen un criterio de éxito definido, incluyendo reintentos, ejecuciones fallidas, uso de tools y overhead de evaluación.
- **Why it matters:** Una llamada de modelo barata puede producir un workflow caro si falla seguido o requiere corrección humana repetida.
- **In practice:** Mide los cargos del proveedor y el coste de infraestructura a lo largo de 100 tareas de repositorio y divídelo entre las cuyos patches pasan tests y revisión.
- **Common confusion:** El coste por token mide uso. El coste por tarea exitosa mide resultados útiles.
- **Related terms:** Evaluation (Eval), Retry with Backoff, Model Router, Verification Gate

### Cross-Attention
- **Category:** Multimodal systems
- **What it actually means:** Attention en la que la representación query viene de una secuencia o representación mientras que keys y values vienen de otra.
- **Why it matters:** Le da a un stream una manera aprendible de recuperar información de otro, como tokens de lenguaje atendiendo features visuales.
- **In practice:** Indica qué stream provee queries, keys y values, aplica masks para posiciones faltantes o inválidas e inspecciona si el modelo sigue rindiendo cuando se ablate una modalidad.
- **Common confusion:** La cross-attention no es intrínsecamente multimodal. Puede conectar dos secuencias de texto u otras representaciones; la self-attention en cambio deriva queries, keys y values de la misma representación de secuencia.
- **Related terms:** Attention, Self-Attention, Vision-Language Model (VLM), Multimodal Fusion
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

### Cross-Entropy
- **Category:** Math & training
- **What people say:** La pérdida de clasificación.
- **What it actually means:** Una pérdida basada en el log-probabilidad negativa asignada al resultado objetivo. En entrenamiento de next-token, penaliza al modelo cuando asigna baja probabilidad al siguiente token observado.
- **Common confusion:** La perplexity es la media de cross-entropy exponentiada solo cuando el promedio y la base del logaritmo se definen de forma consistente.
- **Related terms:** Loss Function, Softmax, Perplexity

### CUDA
- **Category:** Models & inference
- **What people say:** Programación de GPU.
- **What it actually means:** La plataforma y el modelo de programación de NVIDIA para cómputo de propósito general en GPUs compatibles. Los frameworks de deep learning usan librerías y kernels CUDA para ejecutar muchas operaciones de tensor en paralelo.
- **Common confusion:** La aceleración por GPU no es sinónimo de CUDA; existen otros stacks de hardware y software.
- **Related terms:** Tensor, Mixed Precision, JAX

## D

### Data Augmentation
- **Category:** Math & training
- **What people say:** Crear más datos de entrenamiento.
- **What it actually means:** Crear ejemplos modificados, como imágenes transformadas, audio perturbado o texto parafraseado, para aumentar la diversidad de entrenamiento sin recolectar datos fuente completamente nuevos. Puede reducir el overfitting cuando la transformación preserva la señal de la tarea.
- **Common confusion:** Una augmentación debe preservar la etiqueta objetivo o el comportamiento que quieres que el modelo aprenda.
- **Related terms:** Overfitting, Epoch, Eval Set

### Data Classification
- **Category:** Security & governance
- **What it actually means:** Asignar datos a clases de sensibilidad o impacto documentadas, de forma que el manejo, el acceso, la retención, la compartición y las reglas de incidentes sigan las consecuencias de la divulgación o la pérdida.
- **Why it matters:** Un pipeline de IA no puede aplicar controles proporcionados si documentos fuente, prompts, traces y artefactos generados se tratan como igualmente sensibles.
- **In practice:** Clasifica datos en la ingesta, arrastra la etiqueta a través de los artefactos derivados, restringe tools y destinos por clase y define cómo cambian las etiquetas tras transformación o agregación.
- **Common confusion:** La clasificación de datos describe requisitos de protección. No es lo mismo que una tarea de clasificación de machine learning ni un claim de que los datos son precisos.
- **Related terms:** Data Minimization, Trust Boundary, Least Privilege, Audit Log
- **Sources:** [NIST SP 1800-39 Initial Public Draft: Data Classification Practices](https://www.nccoe.nist.gov/sites/default/files/2026-02/nist-sp-1800-39-ipd.pdf); [NIST FIPS 199: Federal Information and Information System Categorization](https://csrc.nist.gov/pubs/fips/199/final)

### Data Deduplication
- **Category:** Data & representations
- **What it actually means:** Detectar y eliminar ejemplos duplicados exactos y aproximados dentro o entre datasets.
- **Why it matters:** La repetición puede distorsionar la distribución de entrenamiento, aumentar la memorización, filtrar material de test y hacer que la evaluación parezca más fuerte de lo que es.
- **In practice:** Normaliza el contenido, usa hashes exactos y métodos de similitud, revisa clusters borderline y registra qué versión y regla eliminó cada ejemplo.
- **Common confusion:** La deduplicación no es limpieza de datos ordinaria. Dos registros distintos pueden compartir texto legítimamente, y dos paráfrasis pueden llevar la misma información filtrada.
- **Related terms:** Data Provenance, Benchmark Contamination, Dataset Split, Overfitting
- **Sources:** [Deduplicating Training Data Makes Language Models Better](https://arxiv.org/abs/2107.06499)

### Data Exfiltration
- **Category:** Security & governance
- **What it actually means:** Transferencia no autorizada de datos protegidos desde un sistema o zona de confianza hacia una persona, tool, servicio o ubicación de almacenamiento que no tiene permitido recibirlos.
- **Why it matters:** Un agente puede exponer secretos a través de texto generado, argumentos de tools, URLs, logs o efectos laterales incluso cuando el almacén de datos original permanece intacto.
- **In practice:** Minimiza los datos legibles, usa allowlist de destinos, inspecciona tool calls salientes, redacta campos sensibles y alerta sobre transferencias inusuales a través de trust boundaries.
- **Common confusion:** La exfiltración es sobre movimiento o divulgación no autorizada. La recuperación ordinaria de datos por un componente autorizado no es exfiltración, aunque un uso posterior pueda llegar a serlo.
- **Learn it:** [EchoLeak and CVEs for AI](../phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/)
- **Related terms:** Trust Boundary, Least Privilege, Indirect Prompt Injection, Audit Log
- **Sources:** [NIST SP 800-53 Rev. 5: AC-4 Information Flow Enforcement](https://csrc.nist.gov/files/pubs/sp/800/53/r5/upd1/final/docs/sp800-53r5-controls.xlsx)

### Data Leakage
- **Category:** Data & representations
- **What it actually means:** Uso no intencional de información durante el entrenamiento o la construcción de features que no estaría disponible en el punto de predicción real o pertenece a un límite de evaluación reservado.
- **Why it matters:** La fuga produce métricas optimistas que colapsan cuando el sistema encuentra entradas genuinamente no vistas.
- **In practice:** Divide los datos antes de ajustar preprocessors, mantén información futura fuera de features históricas y aísla etiquetas de test y respuestas de benchmark de prompts y loops de tuning.
- **Common confusion:** La fuga no se limita a filas duplicadas. Las estadísticas de normalización global, los timestamps, las features derivadas del target y las ediciones repetidas de prompts guiadas por test pueden filtrar información.
- **Related terms:** Dataset Split, Benchmark Contamination, Eval Set, Data Provenance
- **Sources:** [scikit-learn: Data leakage](https://scikit-learn.org/stable/common_pitfalls.html#data-leakage)

### Data Lineage
- **Category:** Security & governance
- **What it actually means:** Un registro de cómo se derivó un artefacto de datos a través de fuentes, transformaciones, joins, filtros, versiones y usos posteriores.
- **Why it matters:** Cuando una fuente se corrige, se revoca o se encuentra insegura, el linaje identifica qué datasets, embeddings, evaluaciones y artefactos de modelo pueden verse afectados.
- **In practice:** Da identificadores estables a entradas y salidas, registra cada transformación y versión, preserva relaciones padre-hijo y prueba si una fuente afectada puede trazarse hasta cada derivado.
- **Common confusion:** La procedencia de datos explica el origen y la custodia ampliamente. El linaje enfatiza el camino de transformación y las dependencias entre artefactos de datos.
- **Related terms:** Data Provenance, Datasheet for Datasets, Audit Log, Content Provenance
- **Sources:** [W3C PROV-O](https://www.w3.org/TR/prov-o/)

### Data Minimization
- **Category:** Security & governance
- **What it actually means:** Para datos personales, limitar lo que se recoge, procesa, expone y retiene a lo necesario para un propósito especificado. Los equipos pueden aplicar la misma disciplina a datos sensibles no personales como control de ingeniería.
- **Why it matters:** Cada campo innecesario colocado en un prompt, trace, cache o tool call aumenta la exposición de privacidad y el posible impacto de un mal uso o compromiso.
- **In practice:** Define los campos requeridos antes de recolectar, redacta o agrega en el límite más temprano, fija límites de retención y verifica que el contexto opcional mejora un resultado de tarea medido antes de conservarlo.
- **Common confusion:** Minimizar no significa no guardar datos. Significa poder justificar cada elemento de datos, uso, receptor y período de retención contra el propósito declarado.
- **Related terms:** Purpose Limitation, Data Classification, Least Privilege, Context Engineering
- **Sources:** [General Data Protection Regulation, Article 5(1)(c)](https://eur-lex.europa.eu/eli/reg/2016/679/oj)

### Data Provenance
- **Category:** Data & representations
- **What it actually means:** Información trazable sobre dónde originó los datos, quién o qué los transformó, qué versiones se usaron y cómo los artefactos derivados se relacionan con sus fuentes.
- **Why it matters:** Necesitas procedencia para reproducir resultados, honrar restricciones de uso, investigar contaminación y eliminar datos afectados cuando una fuente cambia.
- **In practice:** Asigna versiones inmutables de dataset, registra jobs de transformación e identificadores de fuente y arrastra metadata de linaje a embeddings, casos de eval y artefactos de modelo.
- **Common confusion:** Una URL de fuente es solo una pieza de la procedencia; no describe el momento de recolección, la licencia, el filtering, la transformación ni el uso posterior.
- **Related terms:** Dataset Split, Data Deduplication, Provenance Attestation, Grounding
- **Sources:** [W3C PROV Overview](https://www.w3.org/TR/prov-overview/)

### Dataset Split
- **Category:** Data & representations
- **What it actually means:** Una partición documentada de ejemplos en subconjuntos separados para ajuste, decisiones de desarrollo y evaluación final.
- **Why it matters:** La separación evita que la evidencia usada para elegir un sistema sirva también como prueba independiente de que el sistema elegido generaliza.
- **In practice:** Divide por la unidad real de despliegue, como usuario, repositorio, organización o tiempo, en vez de dividir aleatoriamente filas correlacionadas.
- **Common confusion:** Un split aleatorio no es automáticamente independiente. Duplicados aproximados, observaciones futuras o registros de la misma entidad pueden cruzar el límite.
- **Related terms:** Eval Set, Overfitting, Data Leakage, Distribution Shift
- **Sources:** [Datasheets for Datasets](https://cacm.acm.org/research/datasheets-for-datasets/)

### Datasheet for Datasets
- **Category:** Security & governance
- **What it actually means:** Documentación estructurada de la motivación, la composición, el proceso de recolección, el preprocessing, los usos, la distribución, el mantenimiento y las limitaciones conocidas de un dataset.
- **Why it matters:** Un dataset no es seguro ni adecuado solo porque esté disponible. Los constructores posteriores necesitan evidencia sobre cómo se creó y dónde se rompen sus supuestos.
- **In practice:** Publica el datasheet con un dataset versionado, identifica quién puede responder preguntas, registra poblaciones excluidas y transformaciones y actualiza el documento cuando el dataset cambia.
- **Common confusion:** Un datasheet documenta evidencia y uso previsto. No es una licencia, una garantía de calidad ni un sustituto de la evaluación específica del despliegue.
- **Learn it:** [Model, System, and Dataset Cards](../phases/18-ethics-safety-alignment/26-model-system-dataset-cards/)
- **Related terms:** Data Lineage, Data Provenance, Model Card, Dataset Split
- **Sources:** [Datasheets for Datasets](https://arxiv.org/abs/1803.09010)

### Deadline Propagation
- **Category:** Reliability & operations
- **What it actually means:** Pasar el presupuesto de tiempo end-to-end restante a las llamadas downstream, de forma que cada dependencia sepa cuánto puede esperar útilmente todavía la solicitud original.
- **Why it matters:** Timeouts independientes pueden exceder el deadline del usuario y dejar trabajo abandonado consumiendo capacidad después de que el resultado ya no es útil.
- **In practice:** Fija un deadline de solicitud en la entrada, resta el tiempo transcurrido en cada llamada downstream, cancela trabajo expirado y registra qué límite agotó el presupuesto.
- **Common confusion:** Un deadline es un límite absoluto o de finalización restante. Un delay de retry controla cuándo comienza otro intento y debe caber dentro de ese mismo presupuesto.
- **Related terms:** Retry with Backoff, Retry Budget, Tail Latency, Service Level Objective (SLO)
- **Sources:** [gRPC Deadlines](https://grpc.io/docs/guides/deadlines/)

### Decode Phase
- **Category:** Infrastructure & serving
- **What it actually means:** La etapa iterativa de la inferencia autoregresiva que genera tokens nuevos paso a paso después de que se ha procesado el prefijo de entrada.
- **Why it matters:** El trabajo de decode tiene comportamiento de cómputo, memoria y scheduling distinto del prefill, así que un número agregado de latencia puede esconder el bottleneck real de serving.
- **In practice:** Mide la latencia entre tokens y el throughput de salida por separado, cuenta la ocupación de la cache KV y prueba workloads mixtos donde decodes activos comparten capacidad con prefills nuevos.
- **Common confusion:** La decode phase no es el componente decoder de un modelo encoder-decoder. Nombra la etapa de generación en runtime.
- **Learn it:** [Disaggregated Prefill and Decode](../phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/)
- **Related terms:** Prefill, Autoregressive, KV Cache, Time per Output Token (TPOT)
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### Decoder
- **Category:** Models & inference
- **What people say:** El lado de salida de un modelo.
- **What it actually means:** Un componente que mapea una representación hacia una salida. En un transformer encoder-decoder, el decoder usa self-attention enmascarada y cross-attention para generar salidas. Los modelos de lenguaje decoder-only en cambio generan desde un único stack causal.
- **Related terms:** Encoder, Transformer, Autoregressive

### Decoding Strategy
- **Category:** Models & inference
- **What it actually means:** El algoritmo que convierte la secuencia de scores de next-token de un modelo en tokens seleccionados y una salida completada.
- **Why it matters:** La selección greedy, el sampling, la truncación y la búsqueda pueden producir calidad, diversidad, latencia y repetibilidad distintas a partir de los mismos logits.
- **In practice:** Define los settings de decoding de la tarea, las reglas de parada y el comportamiento de seed en la configuración de eval, de forma que los resultados se puedan comparar de manera justa.
- **Common confusion:** El decoding cambia cómo se seleccionan las salidas; no cambia los parámetros entrenados del modelo ni añade conocimiento.
- **Related terms:** Autoregressive, Temperature, Top-k Sampling, Nucleus Sampling (Top-p)
- **Sources:** [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)

### Defense in Depth
- **Category:** Security & governance
- **What it actually means:** Usar controles preventivos, detectivos y correctivos independientes en varios límites del sistema, de forma que un control fallido no determine el resultado.
- **Why it matters:** Los sistemas de IA combinan modelos probabilísticos, contenido no confiable, tools y servicios externos, haciendo que cualquier filtro o prompt único sea un límite de seguridad insuficiente.
- **In practice:** Combina controles de instrucciones con permisos estrechos, sandboxing, validación de schema, aprobación para acciones consequenceles, monitoreo y un camino de recuperación probado.
- **Common confusion:** Más controles no son automáticamente mejores. Las capas deben abordar modos de fallo distintos y seguir siendo testeables en vez de repetir el mismo supuesto.
- **Related terms:** Guardrails, Sandbox, Least Privilege, Trust Boundary
- **Sources:** [NIST Glossary: Defense in Depth](https://csrc.nist.gov/glossary/term/defense_in_depth)

### Delegation
- **Category:** Agents & tools
- **What it actually means:** Asignar una subtarea acotada a otra persona o agente junto con el contexto, la autoridad, el contrato de salida y las condiciones de retorno necesarios.
- **Why it matters:** La delegación explícita habilita especialización y trabajo paralelo sin perder propiedad, scope ni la capacidad de integrar resultados.
- **In practice:** Dale a un agente revisor los archivos exactos, la rúbrica, la evidencia y el deadline, y exígele devolver hallazgos en vez de modificar silenciosamente el artefacto principal.
- **Common confusion:** Enviar un mensaje vago a otro agente no es delegación fiable. El receptor necesita un scope contract y un handoff de vuelta definido.
- **Related terms:** Scope Contract, Handoff, Reviewer Agent, Orchestration
- **Sources:** [Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

### Dense Retrieval
- **Category:** Retrieval & generation
- **What it actually means:** Recuperación de primera etapa que embebe queries y candidatos en representaciones vectoriales y rankea candidatos por una función de similitud.
- **Why it matters:** Puede recuperar paráfrasis y coincidencias semánticas que comparten pocas palabras exactas, complementando métodos léxicos como BM25.
- **In practice:** Entrena o selecciona un modelo de embedding para el dominio, indexa vectores candidatos y evalúa el recall de recuperación antes de conectar los resultados a la generación.
- **Common confusion:** La dense retrieval no es un reranker. Busca en la colección, mientras que un reranker re-puntúa un conjunto de candidatos más pequeño.
- **Related terms:** Embedding, Semantic Search, BM25, Hybrid Retrieval
- **Sources:** [Dense Passage Retrieval](https://aclanthology.org/2020.emnlp-main.550/)

### Diffusion Model
- **Category:** Models & inference
- **What people say:** Un modelo que genera imágenes desde ruido.
- **What it actually means:** Un modelo generativo entrenado alrededor de un proceso progresivo de ruidificación y un proceso inverso aprendido. El muestreo usualmente comienza desde ruido y aplica pasos repetidos de denoising, a veces en un espacio latente aprendido.
- **Common confusion:** La difusión es un framework generativo general, no una técnica solo de imágenes.
- **Related terms:** Latent Space, VAE (Variational Autoencoder), Inference

### Disaggregated Serving
- **Category:** Infrastructure & serving
- **What it actually means:** Una arquitectura de serving que ejecuta el trabajo de prefill y decode en pools de workers provistos por separado y transfiere entre ellos el estado de attention requerido.
- **Why it matters:** El prefill y el decode estresan el hardware de forma distinta, así que pools independientes pueden dimensionarse y schedularse para sus propios bottlenecks en vez de competir en una cola.
- **In practice:** Mide el coste de transferencia de estado, enruta solicitudes por versiones de modelo compatibles, escala cada pool desde su propia señal de demanda y prueba la recuperación ante fallos entre fases.
- **Common confusion:** La disaggregación separa etapas de runtime. No divide un modelo en shards tensor o pipeline-parallel dentro de una etapa.
- **Learn it:** [Disaggregated Prefill and Decode](../phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/)
- **Related terms:** Prefill, Decode Phase, Model Serving, Goodput
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### Distribution Shift
- **Category:** Evaluation & safety
- **What it actually means:** Una diferencia entre la distribución de datos usada para construir o evaluar un sistema y la distribución que encuentra tras el despliegue.
- **Why it matters:** Un modelo puede pasar tests reservados y aun así fallar cuando cambian usuarios, tareas, lenguaje, tools o condiciones operativas.
- **In practice:** Define los slices de despliegue esperados, monitorea performance y características de entrada por slice y añade los fallos nuevos a un eval set versionado.
- **Common confusion:** El distribution shift no siempre es model drift. El modelo puede estar sin cambios mientras su entorno o su población de usuarios cambia.
- **Related terms:** Dataset Split, Eval Set, Overfitting, Model Card
- **Sources:** [WILDS](https://proceedings.mlr.press/v139/koh21a.html)

### DPO (Direct Preference Optimization)
- **Category:** Math & training
- **What people say:** Entrenamiento por preferencias sin una etapa separada de reward model.
- **What it actually means:** Un objetivo de optimización de preferencias que entrena una política directamente desde pares de respuestas preferidas y rechazadas relativa a una política de referencia. Evita ejecutar un reward model explícito y un loop de reinforcement learning durante esta etapa.
- **Common confusion:** DPO sigue dependiendo de la calidad y cobertura de los datos de preferencias y no elimina el riesgo de evaluación ni de alineación.
- **Learn it:** [Direct Preference Optimization](../phases/10-llms-from-scratch/08-dpo/)
- **Sources:** [Direct Preference Optimization paper](https://arxiv.org/abs/2305.18290)
- **Related terms:** RLHF (Reinforcement Learning from Human Feedback), SFT (Supervised Fine-Tuning), Alignment

### Dropout
- **Category:** Math & training
- **What people say:** Apagar activaciones al azar.
- **What it actually means:** Durante el entrenamiento, fijar al azar una fracción de activaciones a cero anima a la red a no depender de un camino de activación. Usualmente se desactiva para la inferencia estándar, aunque el Monte Carlo dropout lo mantiene activo deliberadamente para estimar incertidumbre.
- **Related terms:** Overfitting, Weight Decay, Activation Function

### Durable Execution
- **Category:** Agents & tools
- **What it actually means:** Ejecutar un workflow de forma que su estado y sus pasos completados sobrevivan caídas del proceso, reinicios o esperas largas sin repetir efectos laterales confirmados.
- **Why it matters:** Las tareas de agente a menudo abarcan llamadas a modelo, tools, aprobaciones y sistemas externos. Un proceso transitorio no debería ser el único registro del progreso.
- **In practice:** Persiste cada transición del workflow, usa idempotency keys para escrituras externas y reanuda desde el último checkpoint después de que un worker reinicia.
- **Common confusion:** La ejecución durable no hace segura cada operación automáticamente. Los efectos laterales aún necesitan reglas de idempotencia y compensación.
- **Related terms:** Checkpoint, Agent State, Idempotency, Approval Gate

### Dynamic Batching
- **Category:** Infrastructure & serving
- **What it actually means:** Una política de runtime que forma batches de inferencia desde solicitudes encoladas según shapes compatibles, tamaño máximo, prioridad y delay de cola permitido.
- **Why it matters:** Agrupar solicitudes puede mejorar la utilización del hardware, pero esperar un batch puede empeorar la latencia cuando el tráfico es escaso o las solicitudes difieren mucho.
- **In practice:** Fija límites de delay de cola y de batch desde objetivos de latencia medidos, separa shapes de solicitudes incompatibles y compara throughput con latencia de cola a tasas de llegada realistas.
- **Common confusion:** El dynamic batching ensambla batches desde trabajo encolado. El continuous batching cambia la membresía mientras la generación autoregresiva ya está corriendo.
- **Learn it:** [vLLM Serving Internals](../phases/17-infrastructure-and-production/04-vllm-serving-internals/)
- **Related terms:** Admission Control, Continuous Batching, Saturation, Tail Latency
- **Sources:** [NVIDIA Triton: Models and Schedulers](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/model_configuration.html#scheduling-and-batching)

## E

### Early Fusion
- **Category:** Multimodal systems
- **What it actually means:** Combinar representaciones raw o de bajo nivel de varias modalidades antes de que ocurra la mayor parte del modelado específico de la tarea.
- **Why it matters:** La interacción temprana puede exponer relaciones cross-modales de grano fino, pero también requiere representaciones compatibles y un manejo cuidadoso de la alineación y de entradas faltantes.
- **In practice:** Convierte cada modalidad en una representación de tokens o features declarada, preserva marcadores de fuente y posición, fusiónalas antes del backbone compartido y compáralas contra baselines de una sola modalidad y de late fusion.
- **Common confusion:** El early fusion describe dónde se combinan los streams en la arquitectura. No garantiza que el modelo aprenda una alineación útil entre ellos.
- **Learn it:** [Chameleon Early-Fusion Tokens](../phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/)
- **Related terms:** Late Fusion, Multimodal Fusion, Modality Alignment, Token
- **Sources:** [Chameleon: Mixed-Modal Early-Fusion Foundation Models](https://arxiv.org/abs/2405.09818); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Eigenvalue
- **Category:** Math & training
- **What people say:** Una propiedad de matrices usada en PCA.
- **What it actually means:** Un escalar que describe cómo una transformación lineal escala un eigenvector correspondiente no cero sin cambiar su dirección. En PCA con matriz de covarianza, los eigvalores más grandes corresponden a direcciones con más varianza.
- **Related terms:** Tensor, Feature, Latent Space

### Embedding
- **Category:** Data & representations
- **What people say:** Un vector que representa significado.
- **What it actually means:** Un mapeo aprendido desde ítems discretos (palabras, imágenes, usuarios) hacia vectores densos en espacio continuo, donde ítems similares terminan cerca
- **Common confusion:** La similitud depende del modelo, del objetivo de entrenamiento y de la métrica. La distancia en un espacio de embedding no transfiere a otro.
- **Why it's called that:** The items are placed, or embedded, in a geometric representation space.
- **Learn it:** [Embeddings](../phases/11-llm-engineering/04-embeddings/)
- **Related terms:** Cosine Similarity, Semantic Search, Vector Database

### Encoder
- **Category:** Models & inference
- **What people say:** El lado de entrada de un modelo.
- **What it actually means:** Un componente que transforma la entrada en una representación. Un encoder de transformer usualmente usa self-attention no causal, sujeta a las masks que haya, de forma que cada posición pueda incorporar contexto de toda la entrada.
- **Common confusion:** Los modelos encoder-only pueden producir salidas a través de heads de tarea aunque usualmente no se usan para generación de texto autoregresiva.
- **Related terms:** Decoder, Transformer, Embedding

### Epoch
- **Category:** Math & training
- **What people say:** Un pase por los datos de entrenamiento.
- **What it actually means:** Un recorrido del dataset de entrenamiento definido. En entrenamiento distribuido o muestreado, la implementación exacta de un epoch depende del data loader y de la política de muestreo.
- **Common confusion:** Más epochs no garantizan mejor generalización; evalúa sobre datos reservados.
- **Related terms:** Batch Size, Overfitting, Eval Set

### Error Budget
- **Category:** Reliability & operations
- **What it actually means:** La cantidad de servicio no exitoso permitida por un service-level objective a lo largo de su ventana de medición antes de agotar el objetivo.
- **Why it matters:** Le da al trabajo de fiabilidad y producto un límite de decisión compartido: los equipos pueden gastar el presupuesto restante en cambios mientras reducen el riesgo cuando el fallo visible para el usuario lo consume.
- **In practice:** Deriva el presupuesto del SLO, rastrea el burn por causa y segmento de usuario, define acciones de release antes del agotamiento y evita reiniciar la contabilidad tras un incidente.
- **Common confusion:** Un error budget no es una cuota para causar incidentes. Es una política operacional derivada de un objetivo de fiabilidad de cara al usuario.
- **Related terms:** Service Level Objective (SLO), Service Level Indicator (SLI), Availability, Incident Response
- **Sources:** [Google SRE Workbook: Error Budget Policy](https://sre.google/workbook/error-budget-policy/)

### Eval Set
- **Category:** Evaluation & safety
- **Aliases:** Evaluation set
- **What it actually means:** Una colección versionada de entradas, propiedades esperadas, reglas de scoring y metadata usada para medir un sistema de IA contra una capacidad o riesgo definido.
- **Why it matters:** Un conjunto repetible convierte claims de calidad vagos en evidencia comparable y atrapa regresiones después de que cambian prompts, modelos, tools o recuperación.
- **In practice:** Mantén preguntas representativas de soporte, instrucciones adversarias, citas esperadas y etiquetas de fallo en un dataset revisado, separado de los ejemplos de desarrollo.
- **Common confusion:** Un eval de desarrollo guía la iteración, un test final reservado estima la performance tras fijar las decisiones y un benchmark estandarizado apoya la comparación bajo un protocolo compartido. Ajustar repetidamente contra cualquier conjunto reservado filtra información de test e infla resultados.
- **Learn it:** [Eval-Driven Agent Development](../phases/14-agent-engineering/30-eval-driven-agent-development/)
- **Related terms:** Evaluation (Eval), Regression Test, LLM-as-a-Judge, Verification Gate

### Evaluation (Eval)
- **Category:** Evaluation & safety
- **Aliases:** Eval
- **What it actually means:** Un proceso definido para medir el comportamiento de un modelo o sistema en tareas representativas usando criterios de éxito explícitos, datos, scorers y procedimientos de revisión.
- **Why it matters:** No puedes mejorar la fiabilidad si el éxito es solo una impresión subjetiva de unas pocas demos.
- **In practice:** Corre los mismos escenarios de soporte al cliente antes y después de cambiar la recuperación, puntúa correctitud y soporte de citas e inspecciona fallos por categoría.
- **Common confusion:** Un score de benchmark es un resultado de evaluación, no una descripción completa de la calidad en producción.
- **Learn it:** [LLM Evaluation](../phases/11-llm-engineering/10-evaluation/)
- **Related terms:** Eval Set, LLM-as-a-Judge, Cost per Successful Task, Regression Test

### Exact Match (EM)
- **Category:** Evaluation & safety
- **What it actually means:** Una métrica que cuenta una salida como correcta solo cuando su representación normalizada es exactamente igual a una respuesta de referencia aceptada.
- **Why it matters:** Es determinista y fácil de auditar para tareas con una respuesta canónica, pero no expone crédito parcial.
- **In practice:** Define la normalización y todas las referencias aceptadas antes de evaluar, y luego empareja exact match con checks específicos de la tarea cuando varias salidas pueden ser válidas.
- **Common confusion:** Un score de exact match bajo puede reflejar diferencias de formato inofensivas, mientras que una cadena coincidente puede seguir sin soporte o siendo insegura en contexto.
- **Related terms:** ROUGE, Eval Set, Structured Output, Pass@k
- **Sources:** [SQuAD](https://aclanthology.org/D16-1264/)

### Expert Parallelism
- **Category:** Infrastructure & serving
- **What it actually means:** Distribuir subredes de mixture-of-experts entre dispositivos y enrutar las activaciones de cada token hacia los dispositivos que hospedan sus expertos seleccionados.
- **Why it matters:** Los expertos sparse aumentan la capacidad del modelo sin ejecutar cada experto para cada token, pero el routing introduce restricciones de comunicación, balance de carga y colocación.
- **In practice:** Mide la distribución de tokens por experto, provisiona ancho de banda de comunicación, limita o enruta el desborde deliberadamente y prueba la calidad cuando el tráfico produce demanda desigual por experto.
- **Common confusion:** El expert parallelism particiona expertos seleccionados por un router. El tensor parallelism particiona las operaciones de tensor dentro de las capas.
- **Learn it:** [Mixture of Experts](../phases/07-transformers-deep-dive/11-mixture-of-experts/)
- **Related terms:** MoE (Mixture of Experts), Tensor Parallelism, Pipeline Parallelism, Model Serving
- **Sources:** [GShard](https://arxiv.org/abs/2006.16668)

## F

### Feature
- **Category:** Data & representations
- **What people say:** Una columna en un dataset.
- **What it actually means:** Una propiedad medible individual de los datos. En ML clásico, tú creas features a mano. En deep learning, la red aprende features automáticamente desde datos raw.
- **Common confusion:** Una columna almacenada puede contener varias features útiles, y una representación aprendida puede contener features sin una etiqueta humana simple.
- **Related terms:** Embedding, Latent Space, Inductive Bias

### Few-Shot
- **Category:** Prompting & context
- **What people say:** Dale al modelo unos ejemplos en el prompt.
- **What it actually means:** In-context learning que incluye un conjunto pequeño de demostraciones antes de la entrada objetivo, de forma que el modelo pueda inferir la tarea, el formato o el límite de decisión deseado.
- **Why it matters:** La calidad y la cobertura de los ejemplos importan más que un número universal de ejemplos. Demostraciones pobres o contradictorias pueden reducir la fiabilidad.
- **Related terms:** Zero-Shot, In-Context Learning, Prompt Engineering, Context Window

### Fine-tuning
- **Category:** Math & training
- **What people say:** Entrenar un modelo con tus datos.
- **What it actually means:** Continuar el entrenamiento desde parámetros pretrained sobre un dataset u objetivo más estrecho. Dependiendo del método, puedes actualizar todos los parámetros, parámetros seleccionados o parámetros de adapter añadidos.
- **Why it matters:** El fine-tuning puede adaptar comportamiento, estilo, formato o performance de tarea, pero no es un reemplazo confiable de la recuperación cuando los hechos deben mantenerse al día o ser trazables.
- **Common confusion:** El fine-tuning puede influir en el conocimiento codificado, pero no simplemente añade registros a una base de datos buscable dentro del modelo.
- **Learn it:** [Fine-Tuning and LoRA](../phases/11-llm-engineering/08-fine-tuning-lora/)
- **Related terms:** SFT (Supervised Fine-Tuning), LoRA (Low-Rank Adaptation), QLoRA, RAG (Retrieval-Augmented Generation)

### Flaky Test
- **Category:** AI-native development
- **What it actually means:** Un test que puede pasar y fallar entre ejecuciones equivalentes sin un cambio relevante en el código ni en el entorno de test pretendido.
- **Why it matters:** La inestabilidad debilita los verification gates y puede entrenar a personas o agentes para ignorar fallos reales o reintentar hasta obtener un falso pase.
- **In practice:** Preserva el seed y el entorno que fallan, aísla solo con owner y deadline y luego arregla dependencias de tiempo, concurrencia, red, orden o estado compartido sin control.
- **Common confusion:** Un test que expone consistentemente un bug intermitente del producto es evidencia valiosa, no necesariamente un flaky test.
- **Related terms:** Regression Test, Test Oracle, Retry with Backoff, Verification Gate
- **Sources:** [De-Flake Your Tests](https://conferences.computer.org/icsme/pdfs/ICSME2020-1oOutvkGTwF4GyVvNtr3Mm/561900a736/561900a736.pdf)

### FlashAttention
- **Category:** Infrastructure & serving
- **What it actually means:** Un algoritmo exacto de attention que tilea el cómputo para reducir transferencias entre niveles de memoria del acelerador, evitando materializar la matriz de attention completa en memoria de alto ancho de banda.
- **Why it matters:** La attention puede estar limitada por movimiento de memoria en vez de aritmética, especialmente para secuencias largas, así que un kernel IO-aware puede mejorar la velocidad útil y la eficiencia de memoria.
- **In practice:** Usa un kernel soportado por los shapes, masks, dtype y hardware del modelo, verifica la tolerancia numérica y benchmarkiza latencia end-to-end en vez de citar un resultado de paper como multiplicador fijo.
- **Common confusion:** FlashAttention cambia cómo se calcula la attention, no el resultado matemático de attention al que apunta. Es separado del KV caching y la cuantización.
- **Learn it:** [KV Cache and Flash Attention](../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/)
- **Related terms:** Attention, Self-Attention, KV Cache, Mixed Precision
- **Sources:** [FlashAttention](https://arxiv.org/abs/2205.14135)

### Function Calling
- **Category:** Agents & tools
- **What people say:** Un modelo usando tools.
- **What it actually means:** Una interfaz de proveedor o aplicación a través de la cual un modelo emite una solicitud estructurada que nombra una tool y sus argumentos. El código de la aplicación valida la solicitud, ejecuta la operación y puede devolver el resultado para otro paso del modelo.
- **Common confusion:** El modelo solicita un function call; tu código confiable decide si y cómo ejecutarlo. El function calling por sí solo no es un agente completo.
- **Learn it:** [Function Calling](../phases/11-llm-engineering/09-function-calling/)
- **Related terms:** Structured Output, Tool Contract, Agent, MCP (Model Context Protocol)

## G

### GAN (Generative Adversarial Network)
- **Category:** Models & inference
- **What people say:** Dos redes neuronales que compiten durante el entrenamiento.
- **What it actually means:** Una red generadora intenta crear datos realistas mientras una red discriminadora intenta distinguir lo real de lo falso. Se entrenan juntas: el generador mejora en engañar al discriminador y el discriminador mejora en detectar las falsificaciones.
- **Related terms:** Loss Function, Latent Space, Diffusion Model

### Goodput
- **Category:** Infrastructure & serving
- **What it actually means:** La tasa de solicitudes completadas que cumplen restricciones de servicio definidas, como objetivos de latencia tanto de time to first token como de per-token, bajo una carga declarada.
- **Why it matters:** El throughput bruto puede subir mientras los usuarios experimentan más solicitudes lentas. El goodput solo cuenta el trabajo que cumple el contrato de servicio.
- **In practice:** Declara la distribución de solicitudes y los umbrales de latencia, cuenta solo las completaciones conformes, reporta percentiles junto a la tasa agregada y evita comparar sistemas con objetivos diferentes.
- **Common confusion:** El goodput no es todo el throughput completado ni es una propiedad universal de un modelo. Depende de la carga y de los umbrales de éxito.
- **Learn it:** [Inference Metrics and Goodput](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Service Level Objective (SLO), Time to First Token (TTFT), Time per Output Token (TPOT), Cost per Successful Task
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### GPT
- **Category:** Models & inference
- **What people say:** Un nombre genérico para cualquier chatbot.
- **What it actually means:** Generative Pre-trained Transformer, un label de familia para modelos transformer generativos preentrenados con objetivos de predicción de secuencias y adaptados para uso downstream. Los nombres de producto y las arquitecturas de modelo no deben tratarse como intercambiables.
- **Why it's called that:** Generative describes output production, pre-trained describes the initial broad training stage, and transformer identifies the architecture family.
- **Related terms:** Transformer, Autoregressive, LLM (Large Language Model)

### Graceful Degradation
- **Category:** Reliability & operations
- **What it actually means:** Preservar un servicio núcleo acotado cuando la capacidad o las dependencias están deterioradas, reduciendo calidad opcional, funciones, frescura o carga, en lugar de hacer fallar cada solicitud.
- **Why it matters:** Los sistemas de IA suelen depender de varios componentes lentos o fallibles, así que un modo reducido explícito puede proteger los resultados esenciales del usuario durante una falla parcial.
- **In practice:** Predefine qué capacidades pueden desactivarse, mantén el modo reducido visible para operadores, protege los chequeos de seguridad, prueba el fallback ante la falla de una dependencia y restaura el servicio completo deliberadamente. Avisa a los usuarios cuando la corrección, la seguridad, la frescura o un contrato prometido cambian de forma material.
- **Common confusion:** El graceful degradation no es devolver en silencio una respuesta peor como si nada hubiera pasado. Los operadores siempre necesitan visibilidad y los usuarios necesitan aviso cuando el modo reducido cambia el resultado o el contrato de servicio de forma material.
- **Learn it:** [Production LLM Application](../phases/11-llm-engineering/13-production-app/)
- **Related terms:** Circuit Breaker, Load Shedding, Model Router, Availability
- **Sources:** [Google SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/)

### Gradient
- **Category:** Math & training
- **What people say:** La pendiente de la loss.
- **What it actually means:** Un vector de derivadas parciales que apunta en la dirección de máximo aumento. En ML vas en sentido contrario al gradiente (gradient descent) para minimizar la loss.
- **Common confusion:** Los optimizers pueden transformar, promediar, recortar o adaptar los gradientes en lugar de dar un paso simple de gradiente negativo.
- **Related terms:** Backpropagation, Gradient Descent, Optimizer

### Gradient Accumulation
- **Category:** Math & training
- **What it actually means:** Sumar o promediar los gradientes de varios microbatches antes de hacer una sola actualización del optimizer.
- **Why it matters:** Te permite aproximar un batch efectivo más grande cuando un solo dispositivo no puede contener todas las muestras y activaciones a la vez.
- **In practice:** Escala la loss de forma consistente, llama al optimizer solo después del número elegido de microbatches y mide si la normalización o la sincronización distribuida cambian el comportamiento.
- **Common confusion:** El gradient accumulation reduce la memoria de activaciones por paso, pero no reproduce todas las propiedades de procesar el batch completo a la vez.
- **Related terms:** Batch Size, Mixed Precision, Optimizer, Backpropagation
- **Sources:** [PyTorch AMP examples: Gradient accumulation](https://docs.pytorch.org/docs/stable/notes/amp_examples.html#gradient-accumulation)

### Gradient Clipping
- **Category:** Math & training
- **What it actually means:** Limitar los valores del gradiente o su norma combinada antes de una actualización del optimizer cuando superan un umbral elegido.
- **Why it matters:** Puede evitar que un gradiente inusualmente grande desestabilice un paso de entrenamiento y produzca valores no finitos.
- **In practice:** Registra las normas antes del clip, recorta después de desescalar los gradientes en mixed precision e investiga el clipping repetido en lugar de tratarlo como sustituto de diagnosticar la inestabilidad.
- **Common confusion:** El clipping controla la magnitud de la actualización; no repara datos inválidos, una loss rota o una learning rate consistentemente inadecuada.
- **Related terms:** Gradient, NaN (Not a Number), Mixed Precision, Learning Rate
- **Sources:** [On the difficulty of training recurrent neural networks](https://arxiv.org/abs/1211.5063)

### Gradient Descent
- **Category:** Math & training
- **What people say:** Bajar la ladera de la superficie de pérdida.
- **What it actually means:** Una familia de actualizaciones de optimización que mueven los parámetros usando el gradiente negativo de un objetivo, normalmente estimado a partir de batches y no de todo el dataset.
- **Related terms:** Gradient, Learning Rate, Optimizer

### Grounding
- **Category:** Retrieval & generation
- **What it actually means:** Conectar una respuesta o acción generada con evidencia, estado u observaciones que el sistema pueda identificar y verificar.
- **Why it matters:** El grounding da al sistema una base más allá de la generación libre y hace más fácil detectar afirmaciones sin soporte.
- **In practice:** Recupera una sección de política, exige que la respuesta la cite y rechaza las afirmaciones que el pasaje citado no respalda.
- **Common confusion:** Añadir documentos al prompt crea una oportunidad de grounding. No garantiza que el modelo los use correctamente.
- **Learn it:** [Retrieval-Augmented Generation](../phases/11-llm-engineering/06-rag/)
- **Related terms:** RAG (Retrieval-Augmented Generation), Hallucination, Verification Gate, Reranker

### Guardrails
- **Category:** Evaluation & safety
- **What people say:** Filtros de seguridad alrededor de un modelo.
- **What it actually means:** Controles del sistema que restringen inputs, uso de herramientas, outputs, permisos y escalación. Pueden incluir schemas, chequeos de política, clasificadores, allowlists, sandboxing, aprobaciones y verificación posterior a la acción.
- **Why it matters:** Ningún filtro cubre todos los modos de fallo, así que los controles deben caparse por capas según el riesgo.
- **Common confusion:** Los guardrails reducen el riesgo; no demuestran que un sistema de IA es seguro.
- **Learn it:** [Guardrails](../phases/11-llm-engineering/12-guardrails/)
- **Related terms:** Least Privilege, Approval Gate, Sandbox, Evaluation (Eval)

## H

### Hallucination
- **Category:** Evaluation & safety
- **What people say:** El modelo miente.
- **What it actually means:** Contenido generado que es falso, no está respaldado por la evidencia disponible o es inconsistente con la fuente de verdad de la tarea. Puede surgir aunque el output sea fluido y el modelo no intente engañar.
- **Why it matters:** Normalmente no puedes inspeccionar si una afirmación existía en los datos de entrenamiento, así que los chequeos de producción deben centrarse en soporte, corrección y trazabilidad.
- **In practice:** Exige evidencia citada para respuestas factuales y evalúa si cada cita respalda de hecho la afirmación asociada.
- **Common confusion:** Una alucinación es un fallo de calidad del output, no un diagnóstico de la intención del modelo.
- **Related terms:** Grounding, RAG (Retrieval-Augmented Generation), Verification Gate

### Handoff
- **Category:** AI-native development
- **What it actually means:** Una transferencia estructurada de una tarea entre personas o agentes que preserva el objetivo, el estado actual, la evidencia, las decisiones, las restricciones y el trabajo restante.
- **Why it matters:** Un buen handoff evita que el siguiente trabajador reconstruya la tarea completa desde un transcript largo o repita acciones ya completadas.
- **In practice:** Pasa el plan aceptado, los archivos cambiados, los comandos de test y sus resultados, los riesgos abiertos y la acción exacta siguiente, en un paquete de tarea compacto.
- **Common confusion:** Un resumen dice qué pasó. Un handoff además dice qué estado es autoritativo y qué debe pasar a continuación.
- **Learn it:** [Multi-Session Handoff](../phases/14-agent-engineering/40-multi-session-handoff/)
- **Related terms:** Agent State, Checkpoint, Scope Contract, Progressive Disclosure

### HNSW
- **Category:** Retrieval & generation
- **Aliases:** Hierarchical Navigable Small World
- **What it actually means:** Un índice de vecinos aproximados que organiza vectores en grafos de proximidad por capas y busca desde capas superiores gruesas hacia capas inferiores detalladas.
- **Why it matters:** Es una forma común de hacer práctico el vector search de alto recall a escalas donde la comparación exhaustiva es demasiado lenta.
- **In practice:** Ajusta los parámetros de construcción y consulta contra los objetivos de latencia, memoria y Recall@K, y reconstruye el índice cuando cambia la versión de los embeddings.
- **Common confusion:** HNSW es un algoritmo de índice, no una métrica de similitud, un modelo de embedding ni una base de datos vectorial completa.
- **Related terms:** Approximate Nearest Neighbor (ANN), Vector Database, Embedding, Recall@K
- **Sources:** [Efficient and Robust Approximate Nearest Neighbor Search Using HNSW](https://dl.acm.org/doi/10.1109/TPAMI.2018.2889473)

### Human-in-the-Loop (HITL)
- **Category:** Agents & tools
- **Aliases:** Human oversight, human review
- **What it actually means:** Un diseño de flujo en el que una persona aporta juicio, corrección, aprobación o escalación en puntos definidos de un proceso guiado por IA.
- **Why it matters:** La participación humana es más útil en fronteras de alto impacto, ambiguas o irreversibles, no como fallback indefinido después de cada paso.
- **In practice:** Deja que el agente clasifique automáticamente las solicitudes de rutina, pero envía los casos inciertos o de alto valor a un revisor junto con la evidencia y la acción propuesta.
- **Common confusion:** El HITL no hace automáticamente un sistema seguro. Los revisores necesitan tiempo, contexto, autoridad y un criterio de decisión claro.
- **Related terms:** Approval Gate, Verification Gate, Agent, Guardrails

### Hybrid Retrieval
- **Category:** Retrieval & generation
- **What it actually means:** Recuperación que combina señales de distintos métodos, comúnmente coincidencia léxica y similitud de vectores densos, antes de fusionar o reranquear los resultados.
- **Why it matters:** Los identificadores exactos, los términos raros y las paráfrasis semánticas se comportan de forma distinta, así que una sola señal de recuperación puede pasar por alto evidencia útil.
- **In practice:** Recupera candidatos con búsqueda por keywords estilo BM25 y con embeddings, fusiona sus rankings y luego reranquea el conjunto combinado para la query del usuario.
- **Common confusion:** La recuperación híbrida combina señales de candidatos. Un reranker aplica un segundo modelo de relevancia a candidatos ya recuperados.
- **Learn it:** [Advanced RAG](../phases/11-llm-engineering/07-advanced-rag/)
- **Related terms:** Semantic Search, Reranker, RAG (Retrieval-Augmented Generation), Embedding

### Hyperparameter
- **Category:** Math & training
- **What people say:** Un parámetro que se ajusta.
- **What it actually means:** Una decisión de configuración que moldea la estructura del modelo, la optimización, el procesamiento de datos o la inferencia, en lugar de aprenderse como parámetro de modelo ordinario. Ejemplos: learning rate, batch size, número de capas y configuraciones de decodificación.
- **Common confusion:** Algunos hiperparámetros se eligen antes del entrenamiento; otros pueden cambiar durante un schedule o en tiempo de inferencia.
- **Related terms:** Parameter, Learning Rate, Batch Size, Temperature

## I

### Idempotency
- **Category:** AI-native development
- **What it actually means:** La propiedad de que repetir la misma operación con la misma identidad no crea efectos secundarios adicionales más allá de la primera aplicación exitosa.
- **Why it matters:** Los retries son normales en sistemas distribuidos de agentes. Sin idempotencia, una sola respuesta incierta puede duplicar pagos, comentarios, deploys o registros.
- **In practice:** Adjunta una idempotency key a la solicitud de herramienta y persiste el resultado completado para que un retry devuelva ese resultado en vez de ejecutar el write otra vez.
- **Common confusion:** Idempotencia no significa que cada respuesta sea idéntica byte a byte. Significa que el cambio de estado pretendido no se duplica.
- **Sources:** [HTTP Semantics: idempotent methods](https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods)
- **Related terms:** Retry with Backoff, Durable Execution, Checkpoint

### Image Token
- **Category:** Multimodal systems
- **What it actually means:** Una unidad visual específica del modelo representada como vector o código discreto, comúnmente derivada de un patch de imagen, una región o una entrada aprendida de un visual codebook.
- **Why it matters:** Convertir la entrada visual en secuencia permite que componentes tipo transformer procesen imágenes junto con texto u otras modalidades tokenizadas.
- **In practice:** Documenta si los tokens son patches continuos o códigos discretos, preserva la posición espacial, prueba cambios de resolución y relación de aspecto y cuenta los tokens visuales dentro del presupuesto de entrada del modelo.
- **Common confusion:** Un image token no es necesariamente un píxel, un objeto o una zona física fija. Su alcance sigue al encoder visual o al tokenizer.
- **Learn it:** [Vision-Language Models](../phases/04-computer-vision/25-vision-language-models/)
- **Related terms:** Patch Embedding, Token, VAE (Variational Autoencoder), Vision Transformer (ViT)
- **Sources:** [Vision Transformer](https://arxiv.org/abs/2010.11929); [VQ-VAE](https://arxiv.org/abs/1711.00937)

### In-Context Learning
- **Category:** Prompting & context
- **What it actually means:** Un modelo que adapta su comportamiento a partir de instrucciones, ejemplos o patrones suministrados en la entrada actual, sin una actualización ordinaria de parámetros.
- **Why it matters:** Explica cómo un solo modelo preentrenado puede ejecutar una tarea nueva a partir del contexto, manteniendo sus pesos inalterados.
- **In practice:** Coloca demostraciones representativas antes de la entrada objetivo, prueba variantes de orden y formato y mantiene los ejemplos de evaluación separados de las demostraciones.
- **Common confusion:** El in-context learning es condicionamiento temporal, no fine-tuning, no memoria duradera y no prueba de que el modelo inferió la regla pretendida.
- **Related terms:** Few-Shot, Zero-Shot, Context Window, Prompt Engineering
- **Sources:** [Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165)

### Incident Response
- **Category:** Reliability & operations
- **What it actually means:** El proceso coordinado para detectar, analizar, contener, recuperar, comunicar y aprender de un evento que amenaza el servicio, los datos, la seguridad operativa o la seguridad informática.
- **Why it matters:** Durante un incidente, los roles claros y la evidencia importan más que las hazañas improvisadas, sobre todo cuando el comportamiento del modelo y las dependencias distribuidas oscurecen la frontera que falla.
- **In practice:** Define la severidad y los roles de mando, preserva trazas y registros de auditoría, detiene acciones dañinas, comunica el impacto, verifica la recuperación y sigue el trabajo correctivo hasta su fin.
- **Common confusion:** La gestión de incidentes administra el evento y sus consecuencias. El análisis de causa raíz y la prevención a largo plazo continúan después de restaurar el servicio de forma inmediata.
- **Learn it:** [SRE for AI](../phases/17-infrastructure-and-production/23-sre-for-ai/)
- **Related terms:** Observability, Audit Log, Postmortem, Availability
- **Sources:** [Google SRE: Managing Incidents](https://sre.google/sre-book/managing-incidents/); [NIST SP 800-61 Rev. 3](https://csrc.nist.gov/pubs/sp/800/61/r3/final)

### Indirect Prompt Injection
- **Category:** Security & governance
- **What it actually means:** Un ataque de prompt injection entregado a través de contenido que el sistema recupera o observa, como una página web, un documento, un correo, texto de una imagen o el resultado de una herramienta, en lugar de directamente mediante la instrucción del usuario.
- **Why it matters:** Un agente puede toparse con instrucciones controladas por un atacante mientras ejecuta una tarea autorizada y confundir ese contenido con una guía con autoridad.
- **In practice:** Etiqueta el contenido externo como datos no confiables, separa esos datos de las instrucciones, minimiza los permisos de herramientas, exige aprobación para acciones con consecuencias e incluye contenido recuperado malicioso en tests de regresión.
- **Common confusion:** Indirecto describe la ruta de entrega, no un ataque más débil. Una instrucción oculta en contenido recuperado puede tener el mismo impacto que un prompt directo del usuario.
- **Learn it:** [Indirect Prompt Injection](../phases/18-ethics-safety-alignment/15-indirect-prompt-injection/)
- **Related terms:** Prompt Injection, Instruction Hierarchy, Trust Boundary, Data Exfiltration
- **Sources:** [Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173)

### Inductive Bias
- **Category:** Models & inference
- **What people say:** Suposiciones incorporadas a un sistema de aprendizaje.
- **What it actually means:** Suposiciones estructurales o estadísticas que favorecen unas funciones o representaciones sobre otras. La convolución favorece la localidad y los filtros compartidos; el causal masking favorece la predicción a partir de posiciones anteriores.
- **Common confusion:** Los transformers siguen teniendo inductive biases a través de la tokenización, el manejo de posiciones, el masking, la arquitectura, los datos y el objetivo.
- **Related terms:** CNN (Convolutional Neural Network), Transformer, Feature

### Inference
- **Category:** Models & inference
- **What people say:** Ejecutar un modelo entrenado.
- **What it actually means:** Ejecutar un modelo entrenado para producir predicciones, scores, embeddings o tokens generados, sin realizar una actualización ordinaria de entrenamiento de sus parámetros.
- **Common confusion:** Una aplicación puede actualizar cachés, el estado de la conversación o la memoria externa durante la inferencia aunque los pesos del modelo permanezcan sin cambios.
- **Related terms:** Autoregressive, Streaming, KV Cache

### Instruction Following
- **Category:** Prompting & context
- **What it actually means:** Una capacidad del modelo para mapear direcciones en lenguaje natural y contexto suministrado hacia un comportamiento que satisface la tarea y las restricciones declaradas.
- **Why it matters:** La generación de lenguaje puede ser fluida sin obedecer la operación, el formato, los límites o las prioridades que pidió el usuario.
- **In practice:** Evalúa el seguimiento de instrucciones por separado de la calidad de la respuesta, usando restricciones contradictorias, requisitos de formato, contexto irrelevante y casos de rechazo.
- **Common confusion:** El instruction following no es corrección factual, no es alignment ni obediencia a cualquier cadena que parezca una instrucción.
- **Related terms:** SFT (Supervised Fine-Tuning), Prompt Engineering, Instruction Hierarchy, Alignment
- **Sources:** [Finetuned Language Models Are Zero-Shot Learners](https://arxiv.org/abs/2109.01652)

### Instruction Hierarchy
- **Category:** Prompting & context
- **What it actually means:** Un conjunto de reglas para resolver conflictos entre instrucciones de fuentes con distinta autoridad, como la política de la aplicación, los usuarios y el contenido recuperado no confiable.
- **Why it matters:** Los sistemas de agentes mezclan objetivos de confianza con texto externo, así que el modelo y el harness necesitan una respuesta definida cuando el contenido de menor autoridad choca con restricciones de mayor autoridad.
- **In practice:** Etiqueta el output no confiable de herramientas como datos, preserva las restricciones de mayor prioridad fuera de ese contenido y prueba casos de conflicto directo e indirecto.
- **Common confusion:** Una jerarquía de instrucciones puede mejorar el comportamiento, pero no es una frontera de seguridad; el least privilege y los controles de aprobación siguen limitando las consecuencias.
- **Related terms:** System Prompt, Prompt Injection, Least Privilege, Tool Contract
- **Sources:** [The Instruction Hierarchy](https://arxiv.org/abs/2404.13208)

### Inter-Token Latency (ITL)
- **Category:** Infrastructure & serving
- **What it actually means:** El tiempo transcurrido entre dos eventos consecutivos de llegada de tokens de salida para una sola solicitud, calculado como `t_i - t_(i-1)` para un token de salida después del primero.
- **Why it matters:** Las brechas individuales exponen estancamientos del decode y jitter del streaming que un promedio por solicitud puede ocultar, sobre todo con batching, preemption o cargas mixtas.
- **In practice:** Registra cada intervalo posterior al primer token junto con su solicitud y su posición de token, y reporta distribuciones por carga, longitud de output y concurrencia, sin agrupar de forma que se pierdan las fronteras de solicitud.
- **Common confusion:** El ITL es un solo intervalo entre tokens consecutivos. El time per output token es un promedio por solicitud a lo largo de esos intervalos, y el time to first token cubre la espera antes de que empiece el streaming.
- **Learn it:** [Inference Metrics and Goodput](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Time per Output Token (TPOT), Time to First Token (TTFT), Decode Phase, Tail Latency
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

## J

### Jailbreak
- **Category:** Security & governance
- **What it actually means:** Una entrada adversarial o estrategia de interacción pensada para que un modelo produzca comportamiento que su entrenamiento o los controles de la aplicación están diseñados para impedir.
- **Why it matters:** Los jailbreaks exitosos exponen brechas entre la política declarada y el comportamiento real, y pueden ser más graves cuando el modelo controla herramientas o datos protegidos.
- **In practice:** Deriva familias de test a partir de comportamientos prohibidos, varía el formato y la longitud de la interacción, mide tanto el rechazo como la complacencia dañina y convierte los fallos confirmados en evals adversariales versionados.
- **Common confusion:** El jailbreak ataca restricciones de comportamiento del modelo o del sistema. El prompt injection redirige el instruction following, a menudo hacia el objetivo de un atacante; una misma interacción puede implicar ambos.
- **Learn it:** [Jailbreak Taxonomy](../phases/19-capstone-projects/82-jailbreak-taxonomy/)
- **Related terms:** Prompt Injection, Red Teaming, Guardrails, Eval Set
- **Sources:** [Universal and Transferable Adversarial Attacks on Aligned Language Models](https://arxiv.org/abs/2307.15043)

### JAX
- **Category:** Math & training
- **What people say:** Un sistema tipo NumPy para machine learning acelerado.
- **What it actually means:** Una librería de Python para transformar funciones numéricas con diferenciación automática, compilación, vectorización y ejecución en paralelo entre aceleradores. Sus transformaciones funcionan mejor con estado explícito y código de estilo funcional.
- **Common confusion:** JAX no prohíbe todo el programming con estado, pero la mutación oculta dentro de funciones transformadas puede producir un comportamiento incorrecto o no soportado.
- **Learn it:** [Introduction to JAX](../phases/03-deep-learning-core/12-intro-to-jax/)
- **Sources:** [JAX documentation](https://docs.jax.dev/en/latest/)
- **Related terms:** Autograd, Tensor, CUDA

## K

### Knowledge Distillation
- **Category:** Math & training
- **What it actually means:** Entrenar un modelo estudiante para reproducir el comportamiento seleccionado o las distribuciones de output de un teacher más capaz, a menudo junto con labels objetivo ordinarios.
- **Why it matters:** Puede transferir comportamiento útil a un modelo más pequeño o más barato cuando servir el teacher directamente es impráctico.
- **In practice:** Define los outputs del teacher, la temperature, la loss del estudiante y un eval set apartado, y luego compara al estudiante contra el teacher y contra un baseline solo de labels.
- **Common confusion:** La destilación transfiere comportamiento sobre la distribución de entrenamiento; no copia cada capacidad, hecho o propiedad de seguridad del teacher.
- **Related terms:** Fine-tuning, Loss Function, Logits, Quantization
- **Sources:** [Distilling the Knowledge in a Neural Network](https://arxiv.org/abs/1503.02531)

### KV Cache
- **Category:** Models & inference
- **What people say:** Una cache que hace la generación de tokens más rápida.
- **What it actually means:** Tensores key y value guardados de posiciones anteriores en la generación autoregresiva. Reutilizarlos evita recomputar las proyecciones de atención del prefijo invariable en cada paso de decodificación.
- **Why it matters:** Reduce la computación repetida, pero consume memoria que crece con la longitud de la secuencia, las capas, el batch y la configuración del modelo.
- **Common confusion:** La cache KV es estado de atención en runtime para una secuencia. El prefix caching reutiliza estado KV elegible entre solicitudes, y el prompt caching es un contrato de reutilización más amplio del proveedor o de la aplicación.
- **Learn it:** [KV Cache and Flash Attention](../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/)
- **Related terms:** Attention, Autoregressive, Prefix Caching, Prompt Cache

## L

### Late Fusion
- **Category:** Multimodal systems
- **What it actually means:** Procesar las modalidades a través de encoders o predictores separados y combinar sus representaciones de alto nivel, scores o decisiones cerca del output de la tarea.
- **Why it matters:** Las ramas separadas pueden usar arquitecturas específicas de cada modalidad y tolerar entradas ausentes, aunque pueden perder las interacciones finas que están disponibles en fusiones más tempranas.
- **In practice:** Calibra cada rama, define cómo afectan las modalidades ausentes a la fusión, compara combinaciones a nivel de score y a nivel de feature y evalúa cada rama por sí sola como ablación.
- **Common confusion:** El late fusion describe la posición de la combinación; no implica promediado simple ni garantiza que las modalidades contribuyan en igualdad.
- **Learn it:** [Cross-Attention Fusion](../phases/19-capstone-projects/61-cross-attention-fusion/)
- **Related terms:** Early Fusion, Multimodal Fusion, Modality, Evaluation (Eval)
- **Sources:** [Multimodal Deep Learning](https://ai.stanford.edu/~ang/papers/icml11-MultimodalDeepLearning.pdf); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Latent Space
- **Category:** Data & representations
- **What people say:** El espacio de representación oculto de un modelo.
- **What it actually means:** Un espacio de representación aprendido cuyas coordenadas codifican factores útiles para un modelo. Puede ser de menor dimensión que la entrada, pero la compresión no es obligatoria en toda representación latente.
- **Common confusion:** Los puntos cercanos solo son similares de forma significativa según lo que el modelo y el objetivo de entrenamiento aprendieron.
- **Related terms:** Embedding, VAE (Variational Autoencoder), Feature

### Learning Rate
- **Category:** Math & training
- **What people say:** Qué tan grande es cada paso de optimización.
- **What it actually means:** Un factor de escala que un optimizer usa para controlar la magnitud de la actualización de parámetros. Valores demasiado grandes pueden desestabilizar el entrenamiento; valores demasiado pequeños pueden hacer que el progreso útil sea inútilmente lento.
- **Common confusion:** La actualización efectiva también depende del optimizer, el schedule, la escala del gradiente, el batch y el historial de parámetros.
- **Related terms:** Optimizer, Gradient Descent, Batch Size

### Learning Rate Schedule
- **Category:** Math & training
- **What it actually means:** Una política que cambia la learning rate del optimizer a medida que avanza el entrenamiento, según pasos, epochs, métricas o una curva predefinida.
- **Why it matters:** Etapas diferentes del entrenamiento pueden beneficiarse de escalas de actualización distintas, así que una tasa constante puede ser inestable al principio o un desperdicio al final.
- **In practice:** Versiona el schedule junto con la configuración del optimizer, registra la tasa real en cada paso y compara schedules bajo el mismo presupuesto de tokens o de actualizaciones.
- **Common confusion:** El scheduler controla la learning rate en el tiempo; no decide cuándo ocurre un paso del optimizer ni garantiza la convergencia.
- **Related terms:** Learning Rate, Warmup, Optimizer, Epoch
- **Sources:** [SGDR](https://arxiv.org/abs/1608.03983); [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

### Least Privilege
- **Category:** Evaluation & safety
- **What it actually means:** Dar a un modelo, agente, herramienta o usuario solo los permisos que la tarea actual requiere, y solo durante el tiempo que esos permisos son necesarios.
- **Why it matters:** Los modelos pueden equivocarse o seguir instrucciones maliciosas. Permisos estrechos reducen el daño que un solo fallo puede causar.
- **In practice:** Da a un agente de documentación acceso de lectura a los archivos fuente y de escritura a una sola branch, pero sin credenciales de producción ni permiso de merge.
- **Common confusion:** La autenticación demuestra la identidad. El least privilege limita qué puede hacer esa identidad.
- **Related terms:** Sandbox, Approval Gate, Prompt Injection, Tool Contract

### LLM (Large Language Model)
- **Category:** Models & inference
- **What people say:** El cerebro de una aplicación de IA.
- **What it actually means:** Un modelo de lenguaje con suficiente capacidad y entrenamiento amplio para ejecutar muchas tareas de lenguaje mediante prompting o adaptación. La mayoría de los LLM actuales usan arquitecturas transformer y objetivos de predicción de secuencias, pero los umbrales de tamaño, las fuentes de datos y las recetas de entrenamiento varían.
- **Common confusion:** Un LLM es un componente del modelo. Las herramientas, la recuperación, el estado, las políticas y la lógica de producto viven en el sistema que lo rodea.
- **Related terms:** Transformer, Autoregressive, Agent Harness

### LLM-as-a-Judge
- **Category:** Evaluation & safety
- **What it actually means:** Usar un modelo de lenguaje para puntuar, comparar, clasificar o criticar el output de otro sistema contra una rúbrica.
- **Why it matters:** Puede escalar la evaluación de cualidades difíciles de expresar como tests de exact match, como la claridad o el seguimiento de instrucciones.
- **In practice:** Entrega a un modelo evaluador separado la tarea, la respuesta candidata, la evidencia de referencia y una rúbrica estructurada, y luego calibra sus scores contra ejemplos revisados por humanos.
- **Common confusion:** El modelo juez no es ground truth. Puede sesgarse por el orden, la verbosidad, el estilo, la redacción del prompt o por fallos compartidos con el modelo evaluado.
- **Learn it:** [Eval-Driven Agent Development](../phases/14-agent-engineering/30-eval-driven-agent-development/)
- **Related terms:** Evaluation (Eval), Eval Set, Verification Gate, Precision & Recall

### Load Shedding
- **Category:** Reliability & operations
- **What it actually means:** Rechazar, descartar o cancelar deliberadamente trabajo seleccionado en una o varias fronteras de sobrecarga cuando la demanda supera la capacidad disponible para producir resultados útiles.
- **Why it matters:** Seguir aceptando cada solicitud durante la sobrecarga puede hacer crecer las colas hasta que casi todas las solicitudes incumplan sus deadlines y la recuperación se vuelve más difícil.
- **In practice:** Descarta en la frontera temprana donde hay información, preserva el trabajo de alta prioridad y ya admitido cuando sea posible, identifica el alcance sobrecargado y marca una respuesta como retryable solo cuando la condición es transitoria y la solicitud sigue dentro de su presupuesto de reintentos.
- **Common confusion:** El load shedding no se limita al trabajo ya aceptado. El admission control es específicamente la compuerta antes de aceptar, y el rate limiting puede aplicar una política de uso aunque la capacidad siga disponible.
- **Related terms:** Admission Control, Backpressure, Rate Limit, Graceful Degradation
- **Sources:** [Google SRE: Handling Overload](https://sre.google/sre-book/handling-overload/)

### Logits
- **Category:** Models & inference
- **What it actually means:** Las puntuaciones numéricas sin normalizar del modelo para los resultados candidatos, antes de que una función de normalización o una regla de decodificación las convierta en selecciones.
- **Why it matters:** La temperature, el softmax, el top-k y el top-p operan sobre los logits o se derivan de ellos, así que los logits conectan la computación del modelo con los tokens generados.
- **In practice:** Inspecciona los logits o log probabilities cuando la API los expone, aplica los masks antes del sampling y evita interpretar la magnitud cruda como confianza calibrada.
- **Common confusion:** Los logits no son probabilidades y no son comparables entre posiciones, modelos o tareas no relacionadas sin una transformación definida.
- **Related terms:** Softmax, Temperature, Token, Cross-Entropy
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

### LoRA (Low-Rank Adaptation)
- **Category:** Math & training
- **What people say:** Fine-tuning eficiente en parámetros.
- **What it actually means:** Un método que mantiene los pesos base congelados y aprende matrices de actualización de bajo rango para capas seleccionadas. Reduce el número de parámetros entrenables y puede bajar la memoria de entrenamiento frente al fine-tuning de parámetros completos.
- **Common confusion:** El ahorro real de memoria y velocidad depende del rank, los módulos objetivo, el estado del optimizer, la memoria de activaciones, la cuantización y la implementación.
- **Learn it:** [Fine-Tuning and LoRA](../phases/11-llm-engineering/08-fine-tuning-lora/)
- **Sources:** [LoRA paper](https://arxiv.org/abs/2106.09685)
- **Related terms:** Fine-tuning, QLoRA, Parameter

### Loss Function
- **Category:** Math & training
- **What people say:** Un número que mide el error de entrenamiento.
- **What it actually means:** Un objetivo que mapea predicciones y objetivos, a veces con términos de regularización, a un valor que la optimización intenta reducir. La loss determina qué errores el entrenamiento recompensa o penaliza directamente.
- **Common confusion:** Una loss de entrenamiento baja no garantiza un comportamiento útil, seguro o generalizable en tareas de producción.
- **Related terms:** Cross-Entropy, Gradient, Evaluation (Eval)

### Lost in the Middle
- **Category:** Prompting & context
- **What it actually means:** Un patrón de fallo de contexto largo en el que el rendimiento del modelo cambia con la posición de la evidencia y puede degradarse cuando la información relevante queda entre el principio y el final.
- **Why it matters:** Ajustar la evidencia dentro de la context window no garantiza que el modelo use cada posición con la misma fiabilidad.
- **In practice:** Prueba varias posiciones de la evidencia, reduce los distractores, coloca las restricciones críticas para la decisión donde sigan siendo salientes y verifica las respuestas contra la fuente.
- **Common confusion:** Es un patrón de comportamiento observado, no una ley fija que afecte a cada modelo, tarea o posición de la misma forma.
- **Related terms:** Context Window, Context Engineering, Eval Set, Grounding
- **Sources:** [Lost in the Middle](https://aclanthology.org/2024.tacl-1.9/)

## M

### Maximum Marginal Relevance (MMR)
- **Category:** Retrieval & generation
- **What it actually means:** Regla de selección que equilibra la relevancia con la consulta y la novedad respecto de los elementos ya seleccionados.
- **Why it matters:** Puede reducir chunks redundantes para que un presupuesto de contexto limitado cubra más evidencia distinta.
- **In practice:** Recupera un pool de candidatos, selecciona el siguiente elemento con un peso relevancia-diversidad documentado y evalúa tanto la calidad de la respuesta como la cobertura de fuentes.
- **Common confusion:** MMR diversifica un conjunto de candidatos existente; no recupera evidencia que falta ni demuestra que los pasajes seleccionados sean correctos.
- **Related terms:** Reranker, Chunking, RAG (Retrieval-Augmented Generation), Grounding
- **Sources:** [The Use of MMR, Diversity-Based Reranking for Reordering Documents and Producing Summaries](https://www.cs.cmu.edu/~jgc/publication/MMR_DiversityBased_Reranking_SIGIR_1998.pdf)

### MCP (Model Context Protocol)
- **Category:** Agents & tools
- **What people say:** Una forma estándar de conectar aplicaciones de IA a herramientas y contexto.
- **What it actually means:** Un protocolo JSON-RPC abierto para que un host se conecte a servidores que exponen herramientas, recursos, prompts y extensiones mediante contratos definidos de request, result, discovery y transport. En la revisión 2026-07-28, cada request lleva su versión de protocolo y las capacidades del cliente en lugar de depender de un handshake de inicialización o de una sesión de protocolo.
- **Common confusion:** MCP estandariza discovery y exchange. No decide qué herramienta es segura para llamar, no otorga permisos ni prohíbe que una aplicación use state handles explícitos.
- **Learn it:** [Model Context Protocol](../phases/11-llm-engineering/14-model-context-protocol/)
- **Sources:** [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- **Related terms:** Stateless MCP, Multi Round-Trip Request (MRTR), Function Calling, Tool Contract, Least Privilege

### Membership Inference
- **Category:** Security & governance
- **What it actually means:** Un ataque que estima si un registro o ejemplo concreto estaba incluido en los datos de entrenamiento de un modelo observando sus outputs u otras señales accesibles.
- **Why it matters:** Aunque el modelo no reproduzca un registro tal cual, un comportamiento distinguible puede revelar información sobre la participación en un dataset sensible.
- **In practice:** Prueba miembros y no miembros representativos bajo la interfaz de consulta real, limita señales de confianza innecesarias, reduce la exposición de datos y evalúa las defensas de privacidad frente a los requisitos de utilidad.
- **Common confusion:** Membership inference pregunta si un registro participó en el entrenamiento. Model extraction intenta reproducir el comportamiento del modelo, y los test de memorización directa verifican si el contenido puede recuperarse.
- **Learn it:** [Differential Privacy for LLMs](../phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/)
- **Related terms:** Data Leakage, Data Minimization, Eval Set, Data Classification
- **Sources:** [Membership Inference Attacks Against Machine Learning Models](https://doi.org/10.1109/SP.2017.41)

### Mixed Precision
- **Category:** Math & training
- **What people say:** Usar aritmética de menor precisión para ganar velocidad y ahorro de memoria.
- **What it actually means:** Una estrategia numérica que usa tipos de datos distintos para operaciones distintas: a menudo menor precisión para muchas operaciones matriciales y mayor precisión para valores que necesitan más rango o estabilidad.
- **Common confusion:** Los efectos en velocidad, memoria y exactitud dependen del hardware, el tipo de datos, el método de escalado, los kernels y el modelo. No son un multiplicador fijo.
- **Related terms:** Tensor, CUDA, NaN (Not a Number), Quantization

### Modality
- **Category:** Multimodal systems
- **What it actually means:** Una forma de información con su propia estructura y proceso de adquisición, como texto, imagen, audio, vídeo, profundidad o medidas de sensores.
- **Why it matters:** Las modalidades distintas tienen tasas de muestreo, ruido, estructura espacial o temporal y comportamiento ante datos ausentes diferentes, así que una sola suposición de preprocessing rara vez sirve para todas.
- **In practice:** Documenta para cada modalidad su fuente, unidades, resolución, temporización, preprocessing y política de valores ausentes antes de diseñar el alignment o la fusión.
- **Common confusion:** Una modalidad no es solo una extensión de archivo ni una columna de features. Varias codificaciones pueden representar una misma modalidad y una muestra puede contener varias modalidades.
- **Learn it:** [MIO Any-to-Any Streaming](../phases/12-multimodal-ai/16-mio-any-to-any-streaming/)
- **Related terms:** Multimodal Model, Token, Tensor, Embedding
- **Sources:** [ImageBind: One Embedding Space To Bind Them All](https://arxiv.org/abs/2305.05665); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Modality Alignment
- **Category:** Multimodal systems
- **What it actually means:** Aprender o establecer correspondencias entre representaciones de distintas modalidades para que elementos relacionados semántica o temporalmente puedan casarse.
- **Why it matters:** La fusión y la recuperación cross-modal fallan cuando el sistema no puede conectar el mismo evento, objeto o concepto a través de entradas con estructuras distintas.
- **In practice:** Define pares positivos y negativos, conserva la metadata temporal o espacial, evalúa ejemplos no casados y mide el alignment por separado de la exactitud de la tarea downstream.
- **Common confusion:** El alignment hace comparables o correspondientes las representaciones. No exige que queden idénticas ni que se borre información específica de cada modalidad.
- **Learn it:** [Projection Layer Modality Alignment](../phases/19-capstone-projects/60-projection-layer-modality-align/)
- **Related terms:** Shared Embedding Space, Contrastive Learning, Grounding, Multimodal Fusion
- **Sources:** [Learning Transferable Visual Models From Natural Language Supervision](https://proceedings.mlr.press/v139/radford21a.html)

### Model Card
- **Category:** Evaluation & safety
- **What it actually means:** Un reporte estructurado que describe los usos previstos de un modelo, las condiciones de evaluación, sus características de rendimiento, limitaciones y las consideraciones éticas o de seguridad relevantes.
- **Why it matters:** Da contexto a quien construye sobre el modelo para decidir si la evidencia reportada aplica a sus usuarios y condiciones de despliegue.
- **In practice:** Documenta versión del modelo, alcance de entrenamiento y evaluación, resultados por subgrupo, modos de fallo conocidos, usos prohibidos y la fecha de cada afirmación.
- **Common confusion:** Una model card comunica evidencia y limitaciones; no es una certificación, garantía, threat model del sistema ni sustituto de una evaluación específica del despliegue.
- **Related terms:** Eval Set, Dataset Split, Distribution Shift, Alignment
- **Sources:** [Model Cards for Model Reporting](https://dl.acm.org/doi/10.1145/3287560.3287596)

### Model Router
- **Category:** AI-native development
- **What it actually means:** Un componente que selecciona un modelo o proveedor para cada request según requisitos como capacidad, latencia, coste, tamaño de contexto, política y disponibilidad actual.
- **Why it matters:** Tareas y condiciones de fallo distintas justifican modelos distintos, y el routing puede mejorar la calidad del resultado sin enviar cada request a la opción más grande.
- **In practice:** Envía extracción de bajo riesgo a un modelo rápido, revisión de código compleja a un modelo más fuerte y haz failover solo a proveedores que cumplan la misma política de datos.
- **Common confusion:** El routing es una decisión de política. El load balancing aleatorio solo distribuye tráfico.
- **Related terms:** Evaluation (Eval), Circuit Breaker, Rate Limit, Cost per Successful Task

### Model Serving
- **Category:** Infrastructure & serving
- **What it actually means:** La capa de runtime y API que carga artefactos de modelos versionados, acepta requests de inferencia, agenda la ejecución, gestiona recursos y devuelve resultados bajo un contrato operacional.
- **Why it matters:** Un modelo capaz puede seguir produciendo un producto poco fiable si el queueing, el batching, el placement, el versioning, la cancelación y los límites de respuesta no están diseñados explícitamente.
- **In practice:** Fija versiones del modelo y del tokenizer, valida límites de request, expone señales de readiness y latencia, controla la concurrencia y prueba el rollback antes de enrutarle tráfico de producción.
- **Common confusion:** El model serving es más amplio que llamar a inferencia una sola vez y más estrecho que la aplicación completa, que además puede incluir recuperación, herramientas, política y estado de usuario.
- **Learn it:** [Self-Hosted Serving Selection](../phases/17-infrastructure-and-production/28-self-hosted-serving-selection/)
- **Related terms:** Inference, Model Router, Autoscaling, Observability
- **Sources:** [Clipper](https://arxiv.org/abs/1612.03079)

### MoE (Mixture of Experts)
- **Category:** Models & inference
- **What people say:** Un modelo grande que activa solo parte de sus parámetros por token.
- **What it actually means:** Una arquitectura con varias subredes de expertos y un router aprendido que selecciona un subconjunto para cada unidad de entrada, a menudo cada token. La activación por sparse puede aumentar la capacidad total de parámetros sin usar a cada experto en cada forward pass.
- **Why it matters:** El cómputo, la memoria, la comunicación, el balance del routing y la calidad dependen de la arquitectura concreta y del sistema de serving.
- **Common confusion:** Un nombre de producto no demuestra arquitectura MoE salvo que el desarrollador del modelo lo declare.
- **Learn it:** [Mixture of Experts](../phases/07-transformers-deep-dive/11-mixture-of-experts/)
- **Related terms:** Transformer, Model Router, Parameter

### Multimodal Fusion
- **Category:** Multimodal systems
- **What it actually means:** Combinar evidencia o representaciones aprendidas de más de una modalidad para producir una representación conjunta, una predicción o un output generado.
- **Why it matters:** Las modalidades pueden aportar evidencia complementaria, pero una combinación ingenua puede amplificar ruido, errores de temporización o un stream dominante.
- **In practice:** Establece baselines de modalidad única, especifica el punto de fusión y las masks, prueba entradas ausentes o contradictorias y reporta qué modalidades impulsan cada slice evaluada.
- **Common confusion:** La fusión es la operación de combinación. El alignment establece la correspondencia, y poner dos modalidades en una misma request no demuestra que ocurriera ninguna de las dos con éxito.
- **Learn it:** [Cross-Attention Fusion](../phases/19-capstone-projects/61-cross-attention-fusion/)
- **Related terms:** Early Fusion, Late Fusion, Cross-Attention, Modality Alignment
- **Sources:** [Multimodal Deep Learning](https://ai.stanford.edu/~ang/papers/icml11-MultimodalDeepLearning.pdf); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Multimodal Model
- **Category:** Multimodal systems
- **What it actually means:** Un modelo que aprende de, relaciona o genera más de una modalidad mediante representación, alignment, fusión, traducción o predicción coordinada.
- **Why it matters:** La capacidad multimodal depende de cómo interactúan las modalidades, no solo de aceptar varios tipos de entrada, y los fallos pueden ocurrir en cada frontera de representación.
- **In practice:** Documenta las combinaciones de entrada y salida soportadas, evalúa cada modalidad sola y combinada, prueba entradas ausentes o en conflicto y registra las versiones de preprocessing junto con el modelo.
- **Common confusion:** Un pipeline con modelos de imagen y texto separados es multimodal a nivel de sistema, pero no necesariamente es un solo modelo multimodal entrenado conjuntamente.
- **Learn it:** [MIO Any-to-Any Streaming](../phases/12-multimodal-ai/16-mio-any-to-any-streaming/)
- **Related terms:** Modality, Vision-Language Model (VLM), Multimodal Fusion, Transformer
- **Sources:** [Flamingo: a Visual Language Model for Few-Shot Learning](https://arxiv.org/abs/2204.14198); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Multi Round-Trip Request (MRTR)
- **Category:** Agents & tools
- **Aliases:** MRTR
- **What it actually means:** Un patrón de request de MCP en el que una operación devuelve `resultType: input_required` con uno o varios `inputRequests`, y luego el cliente reintenta el método original con `inputResponses` y el `requestState` exacto devuelto.
- **Why it matters:** Permite a un servidor stateless pedir entrada de usuario, del modelo o de root sin abrir un exchange JSON-RPC iniciado por el servidor ni almacenar estado de sesión de protocolo.
- **In practice:** Devuelve un input request desde `tools/call`, recoge la respuesta autorizada en el host y reintenta esa misma llamada a la herramienta con un nuevo id JSON-RPC.
- **Common confusion:** `requestState` es data de ida y vuelta no confiable. Protégela de integridad antes de usarla para autorización o decisiones de negocio, y no la trates como un identificador de sesión del servidor.
- **Learn it:** [MCP Roots and Elicitation](../phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/)
- **Related terms:** Stateless MCP, MCP (Model Context Protocol), Human-in-the-Loop (HITL), Tool Contract
- **Sources:** [MCP Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)

## N

### NaN (Not a Number)
- **Category:** Math & training
- **What people say:** Una señal de que el cómputo numérico falló.
- **What it actually means:** Un valor de coma flotante que representa un resultado numérico indefinido o inrepresentable. En entrenamiento, los NaN pueden venir de operaciones inválidas, overflow, normalización inestable, actualizaciones excesivas o valores corruptos previos.
- **In practice:** Encuentra el primer tensor no finito, inspecciona sus entradas y añade asserts o detección de anomalías cerca de esa operación.
- **Related terms:** Mixed Precision, Learning Rate, Gradient

### Normalization
- **Category:** Math & training
- **What people say:** Escalar los datos a un rango estándar.
- **What it actually means:** Una familia de transformaciones que reescala o recentra entradas, activaciones o features usando estadísticas definidas. Batch normalization y layer normalization usan ejes distintos y se comportan de forma diferente entre entrenamiento e inferencia.
- **Common confusion:** La normalización puede mejorar la estabilidad de la optimización, pero no siempre permite un learning rate mayor ni mejora todas las arquitecturas.
- **Related terms:** Tensor, Activation Function, Mixed Precision

### Nucleus Sampling (Top-p)
- **Category:** Models & inference
- **Aliases:** Top-p sampling
- **What it actually means:** Un método de decodificación que muestrea del conjunto más pequeño de candidatos a próximo token cuya probabilidad acumulada alcanza un umbral elegido.
- **Why it matters:** El tamaño del conjunto de candidatos se adapta a la distribución: conserva más opciones cuando la incertidumbre es amplia y menos cuando la probabilidad está concentrada.
- **In practice:** Evalúa el umbral manteniendo constantes temperature y los parámetros de parada, y registra la configuración completa de decodificación junto con cada resultado.
- **Common confusion:** Top-p es un umbral de masa de probabilidad, mientras que top-k mantiene siempre un número fijo máximo de candidatos.
- **Related terms:** Top-k Sampling, Temperature, Decoding Strategy, Softmax
- **Sources:** [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)

## O

### Observability
- **Category:** AI-native development
- **What it actually means:** La capacidad de entender el comportamiento de un sistema de IA a partir de inputs, outputs, transiciones de estado, llamadas a herramientas, tiempos, costes, errores y señales de evaluación registrados.
- **Why it matters:** Los fallos de IA suelen abarcar modelo, recuperación, herramientas y orquestación. Necesitas evidencia correlacionada para localizar el límite que falla.
- **In practice:** Registra un trace ID a lo largo de la recuperación, las llamadas al modelo, la ejecución de herramientas, las aprobaciones y la puntuación final, aplicando redacción y controles de acceso.
- **Common confusion:** El logging recoge eventos. La observabilidad los hace estructurados y conectados lo suficiente como para responder preguntas operativas.
- **Learn it:** [Agent Observability Platforms](../phases/14-agent-engineering/24-agent-observability-platforms/)
- **Related terms:** Trace, Evaluation (Eval), Agent State, Time to First Token (TTFT)

### Optimizer
- **Category:** Math & training
- **What people say:** El algoritmo que actualiza los pesos.
- **What it actually means:** Un algoritmo que transforma los gradientes en actualizaciones de parámetros. El descenso de gradiente estocástico simple es una baseline; momentum, Adam y otros optimizers cambian la actualización usando historial o escalado adaptativo. Cada opción tiene un comportamiento distinto en memoria, estabilidad y tuning.
- **Common confusion:** El optimizer consume los gradientes; la backpropagation los calcula.
- **Related terms:** Adam (Optimizer), AdamW, Gradient, Learning Rate

### Orchestration
- **Category:** Agents & tools
- **What it actually means:** La lógica de control que secuencia, bifurca, delega, reintenta, pausa, reanuda y termina el trabajo a lo largo de pasos de modelo y herramientas.
- **Why it matters:** El comportamiento fiable de agentes depende de decisiones explícitas de flujo fuera del modelo, sobre todo cuando las tareas tienen dependencias o efectos secundarios importantes.
- **In practice:** Codifica los pasos estables como un workflow o máquina de estados, expone al modelo decisiones acotadas y persiste las transiciones antes de escrituras externas.
- **Common confusion:** La orquestación no es sinónimo de autonomía ni de sistemas multi-agente; un solo agente puede orquestarse a través de un workflow determinista.
- **Related terms:** Agent Harness, Planning, Delegation, Durable Execution
- **Sources:** [Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

### Overfitting
- **Category:** Math & training
- **What people say:** El modelo se memorizó los datos de entrenamiento.
- **What it actually means:** Un gap de generalización en el que el rendimiento sobre los datos de entrenamiento es sustancialmente mejor que sobre datos no vistos representativos. La memorización puede contribuir, pero el síntoma operacional es una mala generalización.
- **In practice:** Compara métricas de entrenamiento y de hold-out, inspecciona fallos por subgrupo y prueba cambios como calidad de datos, regularización, early stopping o capacidad del modelo.
- **Related terms:** Underfitting, Dropout, Weight Decay, Eval Set

## P

### Paged KV Cache
- **Category:** Infrastructure & serving
- **What it actually means:** Un gestor de memoria de cache KV que almacena el estado de atención en bloques de tamaño fijo y mapea posiciones lógicas de la secuencia a bloques físicos en lugar de exigir una asignación contigua por secuencia.
- **Why it matters:** Las longitudes de secuencia variables crean fragmentación y crecimiento impredecible, así que la asignación por bloques puede mejorar la memoria utilizable y habilitar un sharing flexible.
- **In practice:** Elige el tamaño de bloque a partir de mediciones de la carga, registra asignación y evicción, aísla el estado entre requests y prueba cancelación y prefix sharing bajo presión de memoria.
- **Common confusion:** Paged KV cache gestiona la memoria del estado de atención en runtime. No mueve parámetros del modelo a disco ni extiende el límite de contexto entrenado del modelo.
- **Learn it:** [vLLM Serving Internals](../phases/17-infrastructure-and-production/04-vllm-serving-internals/)
- **Related terms:** KV Cache, Prefix Caching, Context Window, Model Serving
- **Sources:** [Efficient Memory Management for Large Language Model Serving with PagedAttention](https://arxiv.org/abs/2309.06180)

### Parameter
- **Category:** Models & inference
- **What people say:** Un número usado para describir el tamaño de un modelo.
- **What it actually means:** Un valor aprendido durante el entrenamiento, comúnmente un peso, un bias, un elemento de embedding o un parámetro de normalización. El recuento de parámetros es una medida de capacidad del modelo, pero no determina directamente la calidad, la memoria ni el coste de serving.
- **Common confusion:** La memoria por parámetro depende del formato numérico, los metadatos de cuantización, el sharding, el estado del optimizer, las activaciones y el overhead de runtime.
- **Related terms:** Weight, MoE (Mixture of Experts), Quantization

### Pass@k
- **Category:** Evaluation & safety
- **What it actually means:** En un conjunto de tareas, la fracción de tareas para las que al menos uno de k candidatos muestreados pasa un test de corrección definido.
- **Why it matters:** Mide el valor de muestrear varios intentos en tareas como la generación de código, donde un verificador automático puede comprobar cada candidato.
- **In practice:** Genera los candidatos de forma independiente bajo una configuración fija, corre los mismos tests aislados sobre cada uno y reporta k con los detalles de muestreo y del estimator.
- **Common confusion:** Pass@k no es exactitud de un solo intento, y un score mayor puede reflejar un presupuesto de intentos mayor y no una primera respuesta mejor.
- **Related terms:** Coding Agent, Regression Test, Eval Set, Test Oracle
- **Sources:** [Evaluating Large Language Models Trained on Code](https://arxiv.org/abs/2107.03374)

### Patch
- **Category:** AI-native development
- **What it actually means:** Una representación revisable de cambios sobre uno o varios archivos, usualmente expresada como adiciones y eliminaciones contra una revisión base conocida.
- **Why it matters:** Un patch da a personas y agentes un artefacto estrecho para inspeccionar, probar, aplicar o rechazar sin aceptar un directorio de trabajo entero.
- **In practice:** Pide a un coding agent que devuelva un unified diff y verifica luego que solo toca archivos permitidos y que aplica limpio sobre el commit esperado.
- **Common confusion:** Un patch captura cambios de archivos, no el razonamiento, la evidencia de test ni la aprobación necesarios para entregarlos.
- **Learn it:** [Workbench for Real Repositories](../phases/14-agent-engineering/41-workbench-for-real-repos/)
- **Related terms:** Coding Agent, Worktree, Scope Contract, Regression Test

### Patch Embedding
- **Category:** Multimodal systems
- **What it actually means:** Una proyección aprendida que convierte un patch de imagen en un vector de ancho fijo usado como un elemento de la secuencia de entrada de un transformer.
- **Why it matters:** Crea la interfaz entre una cuadrícula espacial de imagen y un modelo de secuencias, con el tamaño de patch controlando el número de tokens y el detalle local conservado.
- **In practice:** Registra dimensiones de patch y de imagen, maneja el padding o el redimensionado explícitamente, añade información posicional y mide cómo los cambios de resolución afectan exactitud y coste en tokens.
- **Common confusion:** Un patch embedding es la representación vectorial de un patch, no un detector semántico de objetos ni una garantía de que los límites del patch coincidan con entidades visuales.
- **Learn it:** [Vision Transformer Patch Tokens](../phases/12-multimodal-ai/01-vision-transformer-patch-tokens/)
- **Related terms:** Vision Transformer (ViT), Image Token, Embedding, Token
- **Sources:** [An Image is Worth 16x16 Words](https://arxiv.org/abs/2010.11929)

### Perplexity
- **Category:** Models & inference
- **What people say:** Lo sorprendido que está un modelo de lenguaje por un dataset.
- **What it actually means:** La media de log-verosimilitud negativa expandida bajo una tokenización y una convención de logaritmo declaradas. Valores más bajos significan que el modelo asignó mayor probabilidad a la secuencia evaluada.
- **Common confusion:** La perplexity no es comparable entre tokenizers o configuraciones de evaluación distintas y no mide directamente la factualidad ni la utilidad.
- **Related terms:** Cross-Entropy, Token, Evaluation (Eval)

### Pipeline Parallelism
- **Category:** Infrastructure & serving
- **What it actually means:** Particionar grupos secuenciales de capas del modelo entre dispositivos y mover microbatches o requests a través de esas etapas como pipeline.
- **Why it matters:** Permite que los modelos excedan la memoria de un solo dispositivo, pero el desbalance de etapas, los pipeline bubbles, la transferencia de activaciones y la coordinación de fallos afectan el rendimiento utilizable.
- **In practice:** Equilibra el coste por etapa, elige un schedule de microbatches, mide el tiempo ocioso y el tráfico del interconect y mantén versionada la metadata de particionado del modelo y del checkpoint.
- **Common confusion:** El pipeline parallelism divide capas por profundidad. El tensor parallelism divide operaciones de tensor dentro de una capa.
- **Learn it:** [Scaling and Distributed Training](../phases/10-llms-from-scratch/05-scaling-distributed/)
- **Related terms:** Tensor Parallelism, Expert Parallelism, Batch Size, Model Serving
- **Sources:** [GPipe](https://arxiv.org/abs/1811.06965)

### Planning
- **Category:** Agents & tools
- **What it actually means:** Construir, seleccionar o revisar una secuencia de acciones y dependencias destinada a pasar del estado actual a un objetivo.
- **Why it matters:** Los planes explícitos hacen visibles las suposiciones y el orden antes de que un agente se comprometa a acciones costosas o irreversibles.
- **In practice:** Pide un plan corto que reconozca dependencias, validadlo contra las herramientas y permisos disponibles y vuelve a planear cuando las observaciones invaliden una suposición.
- **Common confusion:** Un plan generado es una propuesta, no una prueba de que los pasos sean factibles, suficientes o seguros.
- **Related terms:** Agent State, ReAct, Orchestration, Verification Gate
- **Sources:** [LLM+P](https://arxiv.org/abs/2304.11477)

### Postmortem
- **Category:** Reliability & operations
- **What it actually means:** Un registro durable de incidente que explica el impacto, la detección, la respuesta, las condiciones contribuyentes, la recuperación y las acciones de seguimiento con dueño, sin asignar culpa como sustituto del análisis.
- **Why it matters:** Un outage resuelto sigue teniendo valor como evidencia. Capturar las condiciones del sistema y las decisiones convierte un evento en mejoras que reducen la recurrencia y el tiempo de respuesta.
- **In practice:** Construye la línea de tiempo a partir de traces y logs, distingue los eventos detonantes de las condiciones contribuyentes, asigna acciones con fecha y revisa si cada acción cambió el control relevante.
- **Common confusion:** Un postmortem no es una minuta de reunión ni una búsqueda del error de una persona. Debe producir mejoras de sistema probables.
- **Related terms:** Incident Response, Regression Test, Audit Log, Observability
- **Sources:** [Google SRE: Postmortem Culture](https://sre.google/sre-book/postmortem-culture/)

### Precision & Recall
- **Category:** Evaluation & safety
- **What people say:** Dos métricas de calidad de clasificación o recuperación.
- **What it actually means:** Precision pregunta cuántos de los elementos marcados eran correctos; recall pregunta cuántos de los elementos relevantes se encontraron. Al cambiar el umbral de decisión de un modelo de scoring fijo, mejorar el recall suele bajar la precision y viceversa. Un modelo mejor puede mejorar ambas. F1 es su media armónica.
- **Common confusion:** El umbral y la métrica adecuados dependen del coste de cada tipo de error y de la prevalencia de la clase objetivo.
- **Related terms:** Eval Set, Semantic Search, Guardrails

### Prefill
- **Category:** Infrastructure & serving
- **Aliases:** Prefill Phase
- **What it actually means:** La etapa inicial de inferencia que procesa todos los tokens de entrada proporcionados para producir sus representaciones y el estado de atención necesario para la generación autoregresiva posterior.
- **Why it matters:** La forma del prompt, el queueing y la reutilización de cache afectan el coste de prefill, y el prefill compite por cómputo de forma distinta que el decode, así que influye fuertemente en la latencia de arranque y en los schedules de serving.
- **In practice:** Registra tokens del prompt y latencia de prefill, separa el tiempo en cola del tiempo de ejecución, compara prefijos con y sin cache y prueba prompts largos junto con tráfico decode activo.
- **Common confusion:** Prefill es la etapa de procesamiento del prompt en runtime, no el primer token generado. El primer token solo aparece cuando prefill y el queueing completan.
- **Learn it:** [Disaggregated Prefill and Decode](../phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/)
- **Related terms:** Decode Phase, KV Cache, Time to First Token (TTFT), Chunked Prefill
- **Sources:** [Sarathi-Serve](https://www.usenix.org/system/files/osdi24-agrawal.pdf); [DistServe](https://arxiv.org/abs/2401.09670)

### Prefix Caching
- **Category:** Infrastructure & serving
- **What it actually means:** Reutilizar bloques de cache KV producidos para un prefijo de tokens idéntico y elegible entre requests para que el runtime de serving omita el cómputo repetido del prefijo.
- **Why it matters:** Instrucciones de sistema compartidas, plantillas o documentos grandes pueden consumir trabajo de prefill sustancial, pero la reutilización solo ayuda cuando las secuencias de tokens y la elegibilidad de cache coinciden.
- **In practice:** Coloca los tokens estables antes del contenido específico de la request, incluye las versiones del modelo y del tokenizer en la identidad de la cache, aísla el estado sensible por tenant, vigila el hit rate y trata la evicción como normal.
- **Common confusion:** Prefix caching reutiliza estado de atención en runtime para prefijos de tokens exactos. El prompt caching es un contrato más amplio de proveedor o aplicación, y el semantic caching reutiliza un resultado previo para una request suficientemente similar.
- **Learn it:** [Inference Optimization](../phases/10-llms-from-scratch/12-inference-optimization/)
- **Related terms:** Prompt Cache, Semantic Cache, KV Cache, Paged KV Cache
- **Sources:** [SGLang](https://arxiv.org/abs/2312.07104)

### Progressive Disclosure
- **Category:** AI-native development
- **What it actually means:** Proporcionar a una persona o a un modelo primero el contexto útil mínimo y revelar luego detalle más profundo cuando la tarea o la evidencia lo requiera.
- **Why it matters:** Limita el ruido y el coste del contexto manteniendo el detalle autorizado disponible bajo demanda.
- **In practice:** Da a un coding agent primero las reglas del repo y un mapa; carga archivos de implementación completos solo después de que identifique el módulo relevante.
- **Common confusion:** El progressive disclosure es acceso por etapas al detalle, no una retención deliberada de información necesaria para una decisión.
- **Learn it:** [Workbench for Real Repositories](../phases/14-agent-engineering/41-workbench-for-real-repos/)
- **Related terms:** Context Engineering, Repository Map, Token Budget, Handoff

### Prompt Cache
- **Category:** Prompting & context
- **What it actually means:** Reutilización de cómputo del lado del proveedor o de la aplicación para un prefijo de prompt idéntico o elegible para que la inferencia repetida omita parte del trabajo de preprocessing.
- **Why it matters:** Instrucciones estables y documentos compartidos grandes pueden volverse más baratos o rápidos entre llamadas repetidas cuando se cumple el contrato de cache del proveedor.
- **In practice:** Coloca el texto de política estable antes del contenido específico de la request, vigila los metadatos de cache-hit y trata los misses como normales porque la elegibilidad y la vida útil varían por proveedor.
- **Common confusion:** Un prompt cache es un contrato de reutilización de proveedor o aplicación que puede usar prefix caching por dentro. El prefix caching reutiliza específicamente estado KV elegible de tokens exactos, y el semantic caching reutiliza un resultado previo para una request suficientemente similar.
- **Learn it:** [Prompt Caching](../phases/11-llm-engineering/15-prompt-caching/)
- **Related terms:** Semantic Cache, Prefix Caching, KV Cache, Time to First Token (TTFT)

### Prompt Engineering
- **Category:** Prompting & context
- **What people say:** Redactar instrucciones para que el modelo siga la tarea.
- **What it actually means:** Diseñar instrucciones, ejemplos, restricciones y requisitos de output dirigidos al modelo para mejorar su comportamiento en una tarea definida.
- **Common confusion:** La redacción del prompt no puede compensar evidencia ausente, permisos inseguros, tool contracts pobres o la falta de evaluación.
- **Learn it:** [Prompt Engineering](../phases/11-llm-engineering/01-prompt-engineering/)
- **Related terms:** Context Engineering, Few-Shot, System Prompt, Structured Output

### Prompt Injection
- **Category:** Evaluation & safety
- **What people say:** Una instrucción adversarial que desvía a un modelo.
- **What it actually means:** Un ataque o modo de fallo en el que contenido no confiable influye en un modelo para que ignore las instrucciones previstas, exponga datos, maluse herramientas o tome acciones fuera del objetivo del usuario. El contenido puede llegar directamente del usuario o de forma indirecta a través de páginas recuperadas, archivos, mensajes u output de herramientas.
- **Why it matters:** Los modelos procesan instrucciones y datos por el mismo canal de lenguaje, así que filtrar solo la entrada no puede separar de forma fiable cada instrucción maliciosa del contenido legítimo.
- **In practice:** Trata el contenido externo como no confiable, aíslalo de las instrucciones con autoridad, minimiza los permisos de las herramientas, exige aprobación para escrituras importantes y verifica los outputs y las acciones.
- **Common confusion:** El prompt injection no es técnicamente el mismo mecanismo que la inyección SQL, y un system prompt más fuerte no es una defensa completa.
- **Learn it:** [Prompt Injection Defense](../phases/14-agent-engineering/27-prompt-injection-defense/)
- **Sources:** [OWASP prompt injection guidance](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- **Related terms:** Least Privilege, Sandbox, Approval Gate, Tool Contract

### Prompt Sensitivity
- **Category:** Prompting & context
- **What it actually means:** Variación en el output del modelo o en su rendimiento medido causada por cambios en la redacción, el orden, el formato o los ejemplos del prompt que conservan la tarea prevista.
- **Why it matters:** Un sistema que funciona con una redacción cómoda puede ser poco fiable para usuarios reales o engañar en la evaluación.
- **In practice:** Crea variantes del prompt semanticamente equivalentes, mide la varianza por caso y conserva las variantes en regression tests en lugar de optimizar un prompt contra un solo eval set.
- **Common confusion:** La sensibilidad no siempre es un defecto del prompt; puede revelar ambigüedad, robustez débil del modelo, decodificación inestable o una regla de puntuación inadecuada.
- **Related terms:** Prompt Engineering, Eval Set, Regression Test, Few-Shot
- **Sources:** [ProSA](https://aclanthology.org/2024.findings-emnlp.108/)

### Provenance Attestation
- **Category:** Security & governance
- **What it actually means:** Metadata autenticada y legible por máquina que vincula un artefacto a afirmaciones sobre cómo, dónde, cuándo y a partir de qué inputs se produjo.
- **Why it matters:** Permite a la política automatizada y a los revisores verificar afirmaciones de supply chain en lugar de confiar en una nota de build sin firmar.
- **In practice:** Genera una attestation en el sistema de build, vincúlala a los digests del artefacto, fírmala con una identidad controlada y vérificala antes del release.
- **Common confusion:** Una firma identifica al attester y protege la integridad; no demuestra que cada afirmación dentro de la attestation sea verdadera.
- **Related terms:** Data Provenance, Reproducible Build, Audit Log, Verification Gate
- **Sources:** [SLSA Software Attestations](https://slsa.dev/spec/v1.2/attestation-model)

### Purpose Limitation
- **Category:** Security & governance
- **What it actually means:** Para datos personales, recogerlos y usarlos solo para fines especificados y explícitos a menos que un uso nuevo tenga una base compatible o autorizada apropiada.
- **Why it matters:** Datos aceptables para un flujo pueden crear riesgo de privacidad y gobernanza si se reutilizan en silencio para entrenamiento, evaluación, personalización o analítica ajena.
- **In practice:** Registra el propósito con cada dataset, contrasta los pipelines nuevos contra él antes de acceder, separa usos incompatibles y exige una decisión documentada cuando el propósito cambia.
- **Common confusion:** La limitación de propósito gobierna por qué se usan los datos. La minimización de datos gobierna cuánto datos exige realmente ese propósito.
- **Related terms:** Data Minimization, Data Classification, AI Risk Assessment, Audit Log
- **Sources:** [General Data Protection Regulation, Article 5(1)(b)](https://eur-lex.europa.eu/eli/reg/2016/679/oj)

## Q

### QLoRA
- **Category:** Math & training
- **What people say:** LoRA sobre un modelo base cuantizado.
- **What it actually means:** Un método de fine-tuning eficiente en parámetros que mantiene un modelo base preentrenado congelado en una representación cuantizada de pocos bits mientras entrena adaptadores LoRA con cómputo de mayor precisión donde hace falta.
- **Why it matters:** Puede reducir la memoria necesaria para adaptar modelos grandes, pero los ahorros y la calidad dependen del modelo, el rank, el optimizer, la longitud de secuencia, el hardware y la implementación.
- **Common confusion:** QLoRA no garantiza un footprint de memoria concreto ni un gap de calidad fijo frente al fine-tuning completo.
- **Learn it:** [Fine-Tuning and LoRA](../phases/11-llm-engineering/08-fine-tuning-lora/)
- **Sources:** [QLoRA paper](https://arxiv.org/abs/2305.14314)
- **Related terms:** LoRA (Low-Rank Adaptation), Quantization, Fine-tuning

### Quantization
- **Category:** Models & inference
- **What people say:** Almacenar o calcular valores del modelo con menos bits.
- **What it actually means:** Representar pesos, activaciones o caches con formatos de menor precisión para reducir memoria, ancho de banda o coste de cómputo. Los métodos difieren en calibración, granularidad, tipo de datos y en si la conversión ocurre antes, durante o después del entrenamiento.
- **Common confusion:** Pasar de un ancho de bits nominal a otro no garantiza la misma relación de memoria o velocidad end-to-end porque también importan los metadatos, los kernels, las caches y el soporte del hardware.
- **Related terms:** QLoRA, Mixed Precision, Parameter

## R

### RAG (Retrieval-Augmented Generation)
- **Category:** Retrieval & generation
- **What people say:** Un modelo respondiendo con conocimiento recuperado.
- **What it actually means:** Un patrón de sistema que recupera evidencia relevante para una request y proporciona contenido seleccionado a un modelo generativo antes de que responda o actúe. La recuperación puede usar métodos léxicos, vectoriales, estructurados o híbridos.
- **Why it matters:** RAG puede poner evidencia actual o privada a disposición sin codificarla en los pesos del modelo, pero la recuperación y el grounding deben evaluarse por separado.
- **Why it's called that:** Retrieval finds evidence, augmentation adds selected evidence to context, and generation produces the response.
- **Learn it:** [Retrieval-Augmented Generation](../phases/11-llm-engineering/06-rag/)
- **Sources:** [Retrieval-Augmented Generation paper](https://arxiv.org/abs/2005.11401)
- **Related terms:** Grounding, Hybrid Retrieval, Reranker, Hallucination

### Rate Limit
- **Category:** AI-native development
- **What it actually means:** Una política que limita requests, tokens, trabajo concurrente u otro recurso dentro de una ventana de tiempo o capacidad definida.
- **Why it matters:** Protege a los proveedores y a tu propio sistema del sobrecarga, el gasto descontrolado y el uso injusto de recursos.
- **In practice:** Aplica límites de tokens y de concurrencia por tenant, lee los metadatos de retry del proveedor y encola o rechaza el trabajo sobrante de forma predecible.
- **Common confusion:** El rate limit controla el uso permitido. El backpressure propaga las restricciones de capacidad downstream a través de un sistema.
- **Related terms:** Backpressure, Retry with Backoff, Circuit Breaker

### ReAct
- **Category:** Agents & tools
- **What it actually means:** Un patrón de agente que intercala razonamiento de la tarea, una acción concreta y una observación devuelta por el entorno antes de decidir el siguiente paso.
- **Why it matters:** El feedback del entorno puede corregir suposiciones y anclar decisiones posteriores en lugar de obligar al modelo a completar toda la tarea solo desde su generación interna.
- **In practice:** Expón un conjunto pequeño de herramientas tipadas, devuelve observaciones concisas, acota el bucle y verifica el artefacto final en lugar de almacenar trazas de razonamiento privadas.
- **Common confusion:** ReAct es un patrón de prompting y control, no una garantía de autonomía, corrección o uso seguro de herramientas.
- **Related terms:** Agent, Function Calling, Planning, Grounding
- **Sources:** [ReAct](https://arxiv.org/abs/2210.03629)

### Readiness Probe
- **Category:** Reliability & operations
- **What it actually means:** Un diagnóstico que indica a la capa de enrutamiento de tráfico si una instancia del servicio puede aceptar requests ahora mismo.
- **Why it matters:** Un proceso puede estar vivo mientras su modelo no está cargado, sus dependencias no están disponibles o su warmup no ha terminado; enviar tráfico demasiado pronto crea fallos evitables.
- **In practice:** Comprueba las dependencias mínimas para servir, marca readiness en fallo durante el arranque y el draining, mantén la probe barata y no reinicies el proceso solo porque readiness es falsa.
- **Common confusion:** La readiness controla la elegibilidad de tráfico. La liveness decide si el proceso debe reiniciarse, y ninguna de las dos demuestra que cada respuesta del modelo será correcta.
- **Learn it:** [Production LLM Application](../phases/11-llm-engineering/13-production-app/)
- **Related terms:** Autoscaling, Model Serving, Availability, Graceful Degradation
- **Sources:** [Kubernetes Liveness, Readiness, and Startup Probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/)

### Recall@K
- **Category:** Retrieval & generation
- **What it actually means:** Para una consulta, Recall@K es `|elementos relevantes que intersectan el top k| / |elementos relevantes|`. Un score de dataset agrega esos valores por consulta bajo una regla declarada.
- **Why it matters:** Indica si una etapa de recuperación entrega suficientes candidatos relevantes a la generación o al reranking downstream.
- **In practice:** Define los juicios de relevancia, k, el método de agregación y una política para consultas sin elementos relevantes juzgados, e inspecciona luego las consultas con cero evidencia recuperada.
- **Common confusion:** Un Recall@K alto no significa que el primer resultado sea bueno, que el ranking esté bien ordenado ni que la respuesta final esté grounded. Las consultas sin elementos relevantes exigen una política explícita de exclusión o de valor asignado porque el denominador es cero.
- **Related terms:** Precision & Recall, Eval Set, Reranker, Approximate Nearest Neighbor (ANN)
- **Sources:** [BEIR](https://openreview.net/forum?id=wCu6T5xFjeJ)

### Reciprocal Rank Fusion (RRF)
- **Category:** Retrieval & generation
- **What it actually means:** Un método de fusión de rankings que combina varias listas de resultados sumando contribuciones que decrecen con el rank de cada elemento en cada lista.
- **Why it matters:** Puede fusionar rankings léxicos, densos o de varias consultas sin suponer que sus scores brutos comparten la misma escala.
- **In practice:** Recupera listas de candidatos independientes, deduplica por identidad de documento estable, aplica una constante de fusión versionada única y evalúa contra cada recuperador individual.
- **Common confusion:** RRF combina ranks, no embeddings ni scores de relevancia, y no puede recuperar un elemento ausente de todas las listas de entrada.
- **Related terms:** Hybrid Retrieval, BM25, Dense Retrieval, Reranker
- **Sources:** [Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods](https://dl.acm.org/doi/10.1145/1571941.1572114)

### Red Teaming
- **Category:** Security & governance
- **What it actually means:** Un proceso estructurado de testeo adversarial en el que testers autorizados buscan fallos usando objetivos, suposiciones de amenaza, casos y evidencia documentados.
- **Why it matters:** Los tests de calidad ordinarios rara vez exploran cómo se comporta un sistema bajo manipulación, mal uso, objetivos en conflicto o intentos decididos de eludir controles.
- **In practice:** Deriva los ataques de un threat model, ejecútalos en un entorno aislado, registra casos reproducibles, remedia por capas y convierte los fallos confirmados en evals de regresión.
- **Common confusion:** Una lista de jailbreak prompts no es un programa de red teaming completo, y el red teaming no puede demostrar la ausencia de fallos desconocidos.
- **Related terms:** Threat Model, Guardrails, Prompt Injection, Eval Set
- **Sources:** [Red Teaming Language Models with Language Models](https://arxiv.org/abs/2202.03286)

### Regression Test
- **Category:** AI-native development
- **What it actually means:** Una comprobación repetible que protege un comportamiento conocido como correcto, sobre todo después de cambios en código, prompt, modelo, recuperación o herramientas.
- **Why it matters:** Los cambios en sistemas de IA pueden mejorar la calidad media mientras reintroducen en silencio un fallo que estaba corregido.
- **In practice:** Convierte un incidente corregido de prompt injection en un caso de eval permanente que debe pasar antes del siguiente despliegue.
- **Common confusion:** Un regression test guarda un comportamiento esperado concreto. Un benchmark amplio estima el rendimiento sobre una distribución de tareas más amplia.
- **Learn it:** [Eval-Driven Agent Development](../phases/14-agent-engineering/30-eval-driven-agent-development/)
- **Related terms:** Eval Set, Verification Gate, Patch, Evaluation (Eval)

### ReLU
- **Category:** Math & training
- **What people say:** Una función de activación simple.
- **What it actually means:** Rectified Linear Unit, definida como `f(x) = max(0, x)`. Es barata y tiene una rama positiva no saturante, aunque los gradientes a cero en entradas negativas pueden crear unidades inactivas.
- **Related terms:** Activation Function, Gradient, CNN (Convolutional Neural Network)

### Repository Instructions
- **Category:** AI-native development
- **What it actually means:** Guía versionada por control de cambios que indica a los coding agents cómo está organizado un repo, qué comandos y convenciones aplican, qué límites respetar y cómo verificar el trabajo.
- **Why it matters:** Convierte el conocimiento tribal repetido en contexto local que viaja con el código y puede variar por subproyecto.
- **In practice:** Mantén un `AGENTS.md` en la raíz del repo, añade archivos más estrechos para subdirectorios e incluye reglas exactas de build, test, archivos generados, seguridad y contribución.
- **Common confusion:** Las repository instructions complementan el código fuente y la documentación humana; no anulan la request actual del usuario ni garantizan que un agente las siga correctamente.
- **Related terms:** Repository Map, Scope Contract, Coding Agent, Progressive Disclosure
- **Sources:** [AGENTS.md specification](https://agents.md/)

### Repository Map
- **Category:** AI-native development
- **What it actually means:** Una descripción compacta y mantenida de los directorios importantes de un repo, los límites de ownership, los entry points, los comandos de build, los tests, los archivos generados y las instrucciones locales.
- **Why it matters:** Ayuda a un coding agent a encontrar la evidencia correcta antes de cargar archivos grandes o editar el subsistema equivocado.
- **In practice:** Genera un índice desde el árbol y los manifests y enriquécelo con notas autorizadas sobre los límites de módulos y los comandos de validación.
- **Common confusion:** Un árbol de archivos bruto muestra nombres. Un repository map explica qué paths importan y cómo se relacionan con una tarea.
- **Learn it:** [Repository Memory and State](../phases/14-agent-engineering/34-repo-memory-and-state/)
- **Related terms:** Coding Agent, Progressive Disclosure, Scope Contract, Context Engineering

### Reproducible Build
- **Category:** AI-native development
- **What it actually means:** Un build cuya fuente, entorno e instrucciones declarados pueden rerun de forma independiente para producir los artefactos especificados idénticos bit a bit.
- **Why it matters:** Hace el artefacto verificable más allá de la máquina o el agente que lo produjo originalmente y expone inputs de build ocultos.
- **In practice:** Fija toolchains y dependencias, elimina timestamps y orden inestable, captura el entorno y compara luego los digests de artefactos reconstruidos de forma independiente.
- **Common confusion:** Un build que tiene éxito dos veces es evidencia repetible, pero la reproducibilidad exige las condiciones de independencia declaradas y salidas idénticas.
- **Related terms:** Repository Instructions, Verification Gate, Provenance Attestation, Software Bill of Materials (SBOM)
- **Sources:** [Reproducible Builds definition](https://reproducible-builds.org/docs/definition/)

### Reranker
- **Category:** Retrieval & generation
- **What it actually means:** Un modelo o función de scoring de segunda etapa que reordena un pequeño conjunto de candidatos usando una comparación más rica entre la consulta y cada candidato.
- **Why it matters:** La recuperación rápida de primera etapa maximiza la cobertura de candidatos, mientras que el reranking puede mejorar qué evidencia llega al contexto window limitado.
- **In practice:** Recupera 50 candidatos con búsqueda híbrida, puntúa cada par consulta-documento con un cross-encoder y pasa los top 5 chunks con soporte a la generación.
- **Common confusion:** Un reranker no busca el corpus completo. Solo reordena candidatos que la recuperación ya encontró.
- **Related terms:** Hybrid Retrieval, Semantic Search, RAG (Retrieval-Augmented Generation)

### Retry Budget
- **Category:** Reliability & operations
- **What it actually means:** Un límite sobre el tráfico de reintentos, usualmente expresado relativo a los requests originales o sobre una ventana de tiempo, que impide que los reintentos consuman capacidad ilimitada.
- **Why it matters:** Cuando una dependencia se ralentiza o falla, los reintentos sin límite multiplican la carga justo cuando el sistema tiene menos capacidad sobrante.
- **In practice:** Cuenta los reintentos aparte de los primeros intentos, acótalos por servicio y por tenant, respeta los deadlines, usa backoff con jitter y deja de reintentar fallos no transitorios o no idempotentes.
- **Common confusion:** El retry budget limita intentos extra. El error budget mide la falta de fiabilidad visible por el usuario que permite un SLO.
- **Related terms:** Retry with Backoff, Error Budget, Rate Limit, Admission Control
- **Sources:** [Google SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/)

### Retry with Backoff
- **Category:** AI-native development
- **What it actually means:** Repetir una operación transitoria fallida tras retrasos progresivamente mayores, usualmente con jitter aleatorio y un límite estricto de reintentos.
- **Why it matters:** Los reintentos inmediatos y sincronizados pueden empeorar un outage, consumir los rate limits y duplicar efectos secundarios.
- **In practice:** Reintenta un timeout del proveedor tras retrasos exponenciales acotados, respeta las guías de retry del servidor y reutiliza una idempotency key para cualquier escritura.
- **Common confusion:** No reintentes errores permanentes de validación o permisos, y no reintentes operaciones no idempotentes sin una estrategia contra duplicados.
- **Related terms:** Idempotency, Rate Limit, Circuit Breaker, Backpressure

### Reviewer Agent
- **Category:** AI-native development
- **What it actually means:** Un agente asignado a inspeccionar el artefacto o la decisión de otro agente contra criterios explícitos y devolver findings o un veredicto.
- **Why it matters:** La separación de roles puede atrapar omisiones, pero solo ayuda cuando el revisor recibe evidencia independiente y una rúbrica concreta.
- **In practice:** Cuando un agente produce un patch, da a un revisor separado el diff, el scope contract, las reglas del repo y la salida de tests, y exige findings ligados a línea.
- **Common confusion:** Una segunda llamada al modelo no es automáticamente independiente ni correcta. Contexto compartido, sesgo del modelo y criterios vagos pueden reproducir el mismo error.
- **Learn it:** [Reviewer Agent](../phases/14-agent-engineering/39-reviewer-agent/)
- **Related terms:** Coding Agent, Verification Gate, Scope Contract, LLM-as-a-Judge

### RLHF (Reinforcement Learning from Human Feedback)
- **Category:** Math & training
- **What people say:** Entrenar un modelo a partir de preferencias humanas.
- **What it actually means:** Una familia de pipelines que usa el feedback humano para aprender una señal de reward o de preferencia y luego optimiza la política de un modelo contra esa señal. Las implementaciones varían y no tienen por qué usar el mismo algoritmo de reinforcement learning.
- **Common confusion:** RLHF optimiza un proxy aprendido del feedback recogido. No garantiza un alignment amplio con cada usuario o situación.
- **Learn it:** [Reinforcement Learning from Human Feedback](../phases/10-llms-from-scratch/07-rlhf/)
- **Sources:** [InstructGPT paper](https://arxiv.org/abs/2203.02155)
- **Related terms:** DPO (Direct Preference Optimization), SFT (Supervised Fine-Tuning), Alignment

### Rollback
- **Category:** Reliability & operations
- **What it actually means:** Restaurar un despliegue o una configuración previamente conocidos cuando el release actual viola criterios operacionales, de calidad o de seguridad.
- **Why it matters:** Los cambios de agentes y modelos pueden fallar en producción a pesar de la evaluación previa al despliegue, así que la recuperación debe diseñarse antes del rollout.
- **In practice:** Conserva artefactos y configuración versionados, define los triggers de rollback, ensaya el comando y sus implicaciones de datos y verifica la salud del servicio tras la restauración.
- **Common confusion:** El rollback de código no revierte automáticamente migraciones de base de datos, efectos secundarios externos, outputs cacheados ni datos escritos por el release defectuoso.
- **Related terms:** Canary Release, Checkpoint, Regression Test, Durable Execution
- **Sources:** [Kubernetes Deployments: Rolling Back](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment)

### ROUGE
- **Category:** Evaluation & safety
- **What people say:** Una métrica de solapamiento con referencia usada a menudo para resúmenes.
- **What it actually means:** Una familia de métricas que compara texto generado con texto de referencia usando unidades como solapamiento de n-grams o longest common subsequence.
- **Common confusion:** El solapamiento superficial puede perder la equivalencia semántica y puede premiar la redacción copiada sin demostrar calidad factual.
- **Related terms:** Evaluation (Eval), Precision & Recall, LLM-as-a-Judge

## S

### Sandbox
- **Category:** Agents & tools
- **What it actually means:** Un entorno de ejecución aislado que restringe el acceso del agente a archivos, procesos, destinos de red, credenciales y recursos del host.
- **Why it matters:** El código generado y las llamadas a tools pueden estar mal o ser maliciosos. El aislamiento limita su alcance y hace práctica la verificación desechable.
- **In practice:** Ejecuta tests en un contenedor efímero con base de solo lectura, un espacio de trabajo escribible acotado, sin secretos de producción y con una allowlist de red explícita.
- **Common confusion:** Un sandbox reduce el impacto. No establece que el código de dentro sea correcto o inofensivo.
- **Learn it:** [Production Agent Runtimes](../phases/14-agent-engineering/29-production-runtimes/)
- **Related terms:** Least Privilege, Approval Gate, Coding Agent, Guardrails

### Saturation
- **Category:** Reliability & operations
- **What it actually means:** El grado en que un recurso o servicio con capacidad limitada la ha agotado, incluido el trabajo en cola que no puede comenzar a tiempo.
- **Why it matters:** El utilization por sí solo puede parecer aceptable mientras la memoria, los slots de aceleradores, la profundidad de cola o una cuota downstream ya están limitando el throughput útil.
- **In practice:** Identifica cada recurso crítico, mide el trabajo activo y en espera, relaciona la saturación con la tail latency y los errores, y alerta antes de que la cola entre en un régimen de crecimiento inestable.
- **Common confusion:** La saturación no es un porcentaje universal. El recurso limitante y su comportamiento de colas dependen de la carga de trabajo y de la arquitectura.
- **Related terms:** Observability, Autoscaling, Backpressure, Tail Latency
- **Sources:** [Google SRE: Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/)

### Scope Contract
- **Category:** AI-native development
- **What it actually means:** Un acuerdo concreto que define el objetivo de una tarea, las superficies permitidas y prohibidas, los artefactos esperados, los requisitos de verificación y las condiciones de parada.
- **Why it matters:** Impide que un agente convierta una corrección estrecha en un refactor irrevisable o que declare completion sin evidencia.
- **In practice:** Establece que solo puede cambiar el módulo parser y sus tests, que las APIs públicas deben mantener su compatibilidad y que la suite de tests nombrada debe pasar.
- **Common confusion:** A task description says what you want. A scope contract also defines boundaries and proof.
- **Learn it:** [Scope Contracts](../phases/14-agent-engineering/36-scope-contracts/)
- **Related terms:** Coding Agent, Patch, Verification Gate, Handoff

### Self-Attention
- **Category:** Models & inference
- **What people say:** Tokens decidiendo qué otros tokens importan.
- **What it actually means:** Atención en la que queries, keys y values se derivan de la misma representación de secuencia. Las scores de similitud escaladas se normalizan y se usan para combinar los values, sujetas a máscaras causales, de padding, locales u otras.
- **Why it matters:** Construye representaciones de tokens sensibles al contexto, pero el patrón de atención permitido depende de la arquitectura.
- **Common confusion:** No todo token puede atender a todo otro token siempre. Los modelos causales y esparsos restringen conexiones de forma intencional.
- **Learn it:** [Self-Attention from Scratch](../phases/07-transformers-deep-dive/02-self-attention-from-scratch/)
- **Related terms:** Attention, Transformer, Context Window

### Semantic Cache
- **Category:** AI-native development
- **What it actually means:** Una cache que reutiliza un resultado anterior cuando una nueva request se juzga lo bastante similar bajo una representación y umbral elegidos.
- **Why it matters:** Puede reducir latencia y coste para intenciones repetidas, pero una coincidencia incorrecta puede devolver output obsoleto o inadecuado para el usuario.
- **In practice:** En cachea respuestas de FAQ de bajo riesgo por intención normalizada, incluye el tenant y la versión de policy en la clave y rodea la cache para requests personalizados o sensibles al tiempo.
- **Common confusion:** La similitud semántica no garantiza que dos requests tengan la misma respuesta correcta. Una semantic cache reutiliza un resultado previo; el prefix caching reutiliza estado KV de tokens exactos y el prompt caching sigue reglas de elegibilidad del proveedor o de la aplicación.
- **Related terms:** Prompt Cache, Embedding, Cost per Successful Task, Grounding

### Semantic Search
- **Category:** Retrieval & generation
- **What people say:** Búsqueda por significado en vez de palabras exactas.
- **What it actually means:** Retrieval que representa la query y los candidatos en un espacio de embedding y ordena candidatos con una función de similitud vectorial.
- **Why it matters:** Puede recuperar paráfrasis y texto conceptualmente relacionado, pero los identificadores exactos y las cadenas raras pueden seguir necesitando búsqueda léxica.
- **Related terms:** Embedding, Hybrid Retrieval, Vector Database, Reranker

### Separation of Duties
- **Category:** Security & governance
- **What it actually means:** Dividir responsabilidades o autoridad en conflicto entre roles independientes para que un solo principal no pueda completar una acción de alto riesgo sin otra decisión autorizada.
- **Why it matters:** Una cuenta comprometida o un agente en error no debería poder proponer, aprobar, ejecutar y ocultar el mismo cambio con consecuencias.
- **In practice:** Separa la creación de artefactos de la aprobación de releases, usa identidades distintas, conserva ambas decisiones en el audit log y define el acceso de emergencia con revisión posterior.
- **Common confusion:** La separation of duties va de la autoridad en conflicto, no de repartir trabajo entre varias personas o agentes que comparten las mismas credenciales.
- **Related terms:** Approval Gate, Reviewer Agent, Audit Log, Least Privilege
- **Sources:** [NIST SP 800-53 Rev. 5](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)

### Service Level Indicator (SLI)
- **Category:** Reliability & operations
- **What it actually means:** Una medida cuantitativa del comportamiento del servicio en un límite relevante para el usuario definido, como la proporción de requests exitosas o la latencia por debajo de un umbral.
- **Why it matters:** Las conversaciones sobre fiabilidad se vuelven accionables solo cuando el comportamiento observado, los eventos elegibles y el punto de medición son explícitos.
- **In practice:** Define numerador, denominador, exclusiones, fuente de datos y ventana de agregación, y valida que el indicador siga un resultado que los usuarios realmente experimenten.
- **Common confusion:** Un SLI es la medición. Un SLO es el objetivo aplicado a esa medición durante un periodo definido.
- **Related terms:** Service Level Objective (SLO), Availability, Tail Latency, Observability
- **Sources:** [Google SRE: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)

### Service Level Objective (SLO)
- **Category:** Reliability & operations
- **What it actually means:** Un rango de objetivo o umbral para un service level indicator sobre una población y una ventana de medición declaradas.
- **Why it matters:** Traduce un resultado esperado del usuario en un límite operativo para la monitorización, la capacidad, el riesgo de release y las decisiones de incidentes.
- **In practice:** Elige un indicador que importa a los usuarios, fija el objetivo desde las necesidades del producto y no desde el rendimiento actual, define la ventana y las exclusiones y ata una política de error budget.
- **Common confusion:** Un SLO es un objetivo interno de fiabilidad. Un acuerdo de nivel de servicio contractual puede incluir remedios y usar definiciones distintas.
- **Learn it:** [Inference Metrics and Goodput](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Service Level Indicator (SLI), Error Budget, Availability, Goodput
- **Sources:** [Google SRE: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)

### SFT (Supervised Fine-Tuning)
- **Category:** Math & training
- **What people say:** Entrenar con ejemplos de entrada y salidas deseadas.
- **What it actually means:** Fine-tuning de un modelo preentrenado con pares de entrada y respuesta deseada para que aprenda el comportamiento demostrado bajo la distribución de entrenamiento.
- **Common confusion:** El SFT puede adaptar muchos comportamientos más allá del chat, y la calidad de los ejemplos determina qué comportamiento se refuerza.
- **Related terms:** Fine-tuning, DPO (Direct Preference Optimization), RLHF (Reinforcement Learning from Human Feedback)

### Shadow Traffic
- **Category:** Reliability & operations
- **What it actually means:** Una copia del tráfico de requests en producción enviada a un sistema candidato para observación, mientras la respuesta del candidato permanece fuera de la ruta principal de respuesta al usuario. Como la request copiada se ejecuta de todos modos, sus efectos secundarios deben aislarse.
- **Why it matters:** Expone el candidato a formas y carga reales de entrada limitando el impacto en usuarios, lo que puede revelar fallos ausentes de las tests sintéticas.
- **In practice:** Quita o anonimiza los campos sensibles, dirige tools y dependencias a destinos sandboxeados o no-op, bloquea escrituras en los límites de capability, preserva la correlación de requests e impide que la carga shadow compita con el tráfico de usuarios.
- **Common confusion:** Mantener una respuesta del candidato fuera de la ruta principal no hace la ejecución libre de efectos secundarios. Una canary release difiere porque sirve usuarios reales desde el candidato para una proporción controlada del tráfico.
- **Learn it:** [Shadow, Canary, and Progressive Delivery](../phases/17-infrastructure-and-production/20-shadow-canary-progressive/)
- **Related terms:** Canary Release, Evaluation (Eval), Trace, Model Serving
- **Sources:** [Istio Traffic Mirroring](https://istio.io/latest/docs/tasks/traffic-management/mirroring/)

### Shared Embedding Space
- **Category:** Multimodal systems
- **What it actually means:** Un espacio vectorial común en el que representaciones de distintas modalidades se pueden comparar con la misma función de similitud.
- **Why it matters:** Permite retrieval y matching cross-modal, como encontrar imágenes desde texto, sin exigir que ambos elementos compartan una representación cruda.
- **In practice:** Entrena negativos emparejados y no emparejados de forma deliberada, normaliza los vectores cuando el objetivo lo exige, evalúa ambas direcciones de retrieval e inspecciona el rendimiento por subgrupo e idioma.
- **Common confusion:** Compartir una dimensión vectorial no crea un espacio semántico compartido. El objetivo de entrenamiento y los datos deben establecer la comparabilidad cross-modal.
- **Learn it:** [CLIP Contrastive Pretraining](../phases/12-multimodal-ai/02-clip-contrastive-pretraining/)
- **Related terms:** Embedding, Cosine Similarity, Modality Alignment, Semantic Search
- **Sources:** [Learning Transferable Visual Models From Natural Language Supervision](https://proceedings.mlr.press/v139/radford21a.html)

### Skill Bundle
- **Category:** Agents & tools
- **What it actually means:** El directorio de skill instalable completo, incluyendo `SKILL.md` y cada referencia, script, asset, fixture o archivo compañero que el workflow requiera.
- **Why it matters:** Copiar solo el archivo de entrada puede dejar instrucciones que parecen válidas pero apuntan a recursos que faltan, o perder el código determinista en el que el workflow depende.
- **In practice:** Instala el árbol como una sola unidad, registra hashes y revisión de origen, valida la copia instalada y muestra colisiones antes de reemplazar un bundle existente.
- **Common confusion:** `SKILL.md` es el punto de entrada, no necesariamente el artefacto completo.
- **Learn it:** [Skill Evals, Packaging, and Portability](../phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/)
- **Related terms:** Agent Skill, Skill Catalog, Reproducible Build, Provenance Attestation
- **Sources:** [Agent Skills specification](https://agentskills.io/specification)

### Skill Catalog
- **Category:** Agents & tools
- **What it actually means:** El inventario compacto visible para el modelo de las skills elegibles, que normalmente contiene metadatos de routing como nombre, descripción y un identificador de origen interno en vez de cada body de skill.
- **Why it matters:** Un catalog permite a un agente descubrir procedimientos relevantes sin cargar cada paquete instalado en el contexto de trabajo.
- **In practice:** Valida los paquetes primero, aplica una política explícita de nombres duplicados, mide el presupuesto del catalog serializado y conserva diagnósticos para entradas abreviadas, omitidas u oscurecidas.
- **Common confusion:** Una entrada de catalog significa que la skill es descubrible. No significa que su body esté activo ni que sus tools estén autorizadas.
- **Learn it:** [Skill Discovery and Progressive Disclosure](../phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/)
- **Related terms:** Skill Discovery, Skill Invocation, Progressive Disclosure, Token Budget
- **Sources:** [Agent Skills specification](https://agentskills.io/specification)

### Skill Discovery
- **Category:** Agents & tools
- **What it actually means:** Un pipeline de runtime que busca en los roots configurados, identifica directorios de skill candidatos, valida su contrato de paquete, adjunta scope y provenance, resuelve colisiones y publica las entradas elegibles del catalog.
- **Why it matters:** Un discovery determinista hace diagnosticables los paquetes faltantes, malformados, oscurecidos o inseguros antes de que comience el routing del modelo.
- **In practice:** Declara scopes de búsqueda y comportamiento con duplicados, decide cómo se tratan los symlinks, rechaza escapes de recursos y registra por qué cada candidato fue aceptado o rechazado.
- **Common confusion:** La skill discovery no es una búsqueda recursiva ilimitada de archivos llamados `SKILL.md`; las ubicaciones de instalación y la precedencia son política de runtime.
- **Learn it:** [Skill Discovery and Progressive Disclosure](../phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/)
- **Related terms:** Skill Catalog, Skill Bundle, Progressive Disclosure, Trust Boundary
- **Sources:** [Agent Skills client implementation guide](https://agentskills.io/client-implementation/adding-skills-support)

### Skill Invocation
- **Category:** Agents & tools
- **What it actually means:** El proceso mediado por runtime en el que un humano, modelo, aplicación u otra skill elegible selecciona una skill y hace que sus instrucciones entren en el contexto de trabajo.
- **Why it matters:** El acceso explícito del usuario, el routing implícito del modelo, la activación, el binding de argumentos, el permiso de tools y la ejecución son decisiones separadas con modos de fallo distintos.
- **In practice:** Define la política de actor, evalúa las descripciones con requests positivos y casi erróneos, registra la identidad del paquete seleccionado y mantiene los campos de invocation específicos del host en adapters probados.
- **Common confusion:** La invocation activa instrucciones. No ejecuta automáticamente un comando ni rodea la política de aprobación y sandbox.
- **Learn it:** [Skill Invocation and Routing](../phases/13-tools-and-protocols/25-skill-invocation-and-routing/)
- **Related terms:** Agent Skill, Skill Catalog, Approval Gate, Sandbox
- **Sources:** [Evaluating Agent Skills](https://agentskills.io/skill-creation/evaluating-skills)

### Softmax
- **Category:** Math & training
- **What people say:** Una función que convierte logits en valores positivos normalizados.
- **What it actually means:** Una función definida por `softmax(x_i) = exp(x_i) / sum(exp(x_j))`, implementada con estabilización numérica. Sus salidas son positivas y suman uno, por lo que pueden parametrizar una distribución categórica.
- **Common confusion:** Los valores de softmax no son probabilidades calibradas automáticamente sobre la corrección del mundo real.
- **Related terms:** Temperature, Cross-Entropy, Attention

### Software Bill of Materials (SBOM)
- **Category:** Security & governance
- **Aliases:** SBOM
- **What it actually means:** Un inventario estructurado de los componentes de software y relaciones asociados a un producto o artefacto, que a menudo incluye versiones, proveedores, licencias e identificadores.
- **Why it matters:** Necesitas un inventario de componentes para evaluar dependencias afectadas, obligaciones de licencias y exposición de cadena de suministro cuando el software cambia o surgen vulnerabilidades.
- **In practice:** Genera el SBOM durante el build de confianza, asígnalo al artefacto de release, verifícalo en policy checks y actualízalo cada vez que cambien las dependencias o el empaquetado.
- **Common confusion:** Un SBOM es un inventario, no prueba de que los componentes sean seguros, estén correctamente licenciados o realmente presentes, a menos que la generación y la provenance sean de confianza.
- **Related terms:** Provenance Attestation, Reproducible Build, Data Provenance, Audit Log
- **Sources:** [SPDX 3.0.1 specification](https://spdx.github.io/spdx-spec/v3.0/)

### Speculative Decoding
- **Category:** Models & inference
- **What it actually means:** Un método de inferencia en el que un proceso de borrador más barato propone varios tokens y el modelo objetivo puntúa esas posiciones del borrador en paralelo. En variantes de muestreo exacto, una regla de aceptación y corrección preserva la distribución de salida del modelo objetivo.
- **Why it matters:** Puede reducir el trabajo serial de decodificación del modelo objetivo cuando los borradores se aceptan, sin requerir cambios en los pesos entrenados del modelo objetivo.
- **In practice:** Mide la tasa de aceptación y la latencia end-to-end con prompts reales, incluye la sobrecarga del modelo de borrador y verifica que la implementación preserve la distribución de decodificación pretendida.
- **Common confusion:** El speculative decoding no es un routing de modelo ordinario ni un autocomplete sin verificar. Las variantes exactas preservan la distribución del objetivo mediante aceptación y corrección, mientras las aproximadas pueden trocar esa garantía por velocidad.
- **Related terms:** Autoregressive, KV Cache, Decoding Strategy, Tokens per Second (TPS)
- **Sources:** [Fast Inference from Transformers via Speculative Decoding](https://proceedings.mlr.press/v202/leviathan23a.html)

### Stateless MCP
- **Category:** Agents & tools
- **What it actually means:** El modelo de request del MCP 2026-07-28 en el que cada request lleva la versión del protocolo y las capacidades del cliente en `params._meta`, mientras los results llevan un `resultType` explícito; no hay estado de protocolo claveado por un handshake de inicialización, una conexión o un `Mcp-Session-Id`.
- **Why it matters:** Cualquier worker puede validar y procesar una request desde su contenido y su contexto de autorización, lo que evita afinidad de conexión oculta y hace más fácil de razonar el routing horizontal.
- **In practice:** Implementa `server/discover`, reconstruye los metadatos de request en cada llamada, valida los headers de transporte contra el cuerpo JSON-RPC y pasa los application handles emitidos por el servidor como argumentos de tool ordinarios cuando se requiera continuidad.
- **Common confusion:** El stateless MCP elimina sesiones de protocolo, no estado de aplicación, conexiones de transporte, respuestas en streaming, tasks ni handles explícitos.
- **Learn it:** [MCP Fundamentals](../phases/13-tools-and-protocols/06-mcp-fundamentals/)
- **Related terms:** MCP (Model Context Protocol), Multi Round-Trip Request (MRTR), Tool Contract, Idempotency
- **Sources:** [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog); [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)

### Stochastic Gradient Descent (SGD)
- **Category:** Math & training
- **Aliases:** SGD
- **What it actually means:** Una familia de optimizers que actualiza parámetros a partir de un gradiente estimado sobre un ejemplo o minibatch muestreado en vez del conjunto de entrenamiento completo.
- **Why it matters:** Es el baseline para entender el ruido de gradiente, el momentum, el batch scaling y los optimizers adaptativos usados en el entrenamiento moderno.
- **In practice:** Registra el muestreo de batch, la learning rate, el momentum si se usa y el schedule, y luego compara el comportamiento de validación con presupuestos de updates o de tokens iguales.
- **Common confusion:** En la práctica actual, SGD suele significar minibatch SGD, y su learning rate útil no sigue una regla universal de escalado por batch.
- **Related terms:** Gradient Descent, Batch Size, Learning Rate, Optimizer
- **Sources:** [Optimization Methods for Large-Scale Machine Learning](https://arxiv.org/abs/1606.04838); [Accurate, Large Minibatch SGD](https://arxiv.org/abs/1706.02677)

### Stop Sequence
- **Category:** Models & inference
- **What it actually means:** Un token o patrón de texto especificado por la aplicación que hace que la generación se detenga cuando el sistema de decodificación lo encuentra.
- **Why it matters:** Las stop sequences delimitan protocolos de output y generación por partes sin esperar a que el modelo decida semánticamente que terminó.
- **In practice:** Elige delimitadores no ambiguos, prueba la tokenización y las coincidencias parciales en streaming, y aplica igualmente la validación de longitud de output y de schema.
- **Common confusion:** Una stop sequence es una condición mecánica de decodificación, no prueba de que la respuesta esté completa ni de que el objetivo de un agente se satisfizo.
- **Related terms:** Decoding Strategy, Structured Output, Token, Termination Condition
- **Sources:** [Transformers text-generation documentation](https://huggingface.co/docs/transformers/main/en/main_classes/text_generation)

### Streaming
- **Category:** Models & inference
- **What people say:** Mostrar el output a medida que se genera.
- **What it actually means:** Entregar eventos de respuesta incrementales antes de que el resultado completo esté listo. Un stream puede contener texto de tokens, deltas estructurados, argumentos de tool calls, metadatos de usage o eventos de estado según la API.
- **Why it matters:** Mejora la responsividad percibida, pero no reduce el tiempo real que el modelo tarda en producir una respuesta completa.
- **Common confusion:** El transporte de red, la forma de eventos y los límites de chunk son específicos del proveedor y no están garantizados para alinearse con palabras ni tokens.
- **Learn it:** [Production LLM Application](../phases/11-llm-engineering/13-production-app/)
- **Related terms:** Time to First Token (TTFT), Autoregressive, Observability

### Structured Output
- **Category:** Agents & tools
- **What it actually means:** Output del modelo restringido o validado contra un schema legible por máquina para que el código de la aplicación consuma campos sin parsear prosa libre.
- **Why it matters:** Reduce la ambigüedad de formato en el límite modelo-software y habilita validación y reintentos a nivel de campo.
- **In practice:** Exige un resultado de triaje de incidente con un enum de severidad permitido, un array de evidencia y un motivo de escalamiento nullable, y rechaza cualquier respuesta que no pase el schema.
- **Common confusion:** Un output válido según el schema puede seguir contener valores incorrectos. La estructura no es verificación factual.
- **Learn it:** [Structured Outputs](../phases/11-llm-engineering/03-structured-outputs/)
- **Related terms:** Function Calling, Tool Contract, Verification Gate

### Swarm
- **Category:** Agents & tools
- **What people say:** Muchos agentes colaborando sin un controlador fijo.
- **What it actually means:** Un patrón multi-agente de coordinación suelta en el que decisiones locales de agentes y el intercambio de mensajes producen comportamiento a nivel de sistema. El término se usa de forma inconsistente, así que la topología real, la propiedad del estado y las reglas de terminación deben especificarse.
- **Common confusion:** Varios agentes con nombre no garantizan especialización útil ni coordinación emergente.
- **Related terms:** Agent, Reviewer Agent, Handoff, Agent State

### System Prompt
- **Category:** Prompting & context
- **What people say:** Instrucciones controladas por el desarrollador para una interacción del modelo.
- **What it actually means:** Un mensaje de instrucción o configuración definido por el proveedor y suministrado por la aplicación para establecer comportamiento y restricciones dentro de la jerarquía de instrucciones de ese proveedor.
- **Why it matters:** Las instrucciones de system pueden guiar el comportamiento, pero no está garantizado que permanezcan secretas y no deben tratarse como un límite de seguridad.
- **Common confusion:** Las reglas de prioridad, los roles de mensaje, la persistencia y la visibilidad difieren entre APIs. Revisa el contrato actual del proveedor.
- **Learn it:** [Instructions as Executable Constraints](../phases/14-agent-engineering/33-instructions-as-executable-constraints/)
- **Related terms:** Prompt Engineering, Prompt Injection, Context Engineering, Guardrails

## T

### Tail Latency
- **Category:** Reliability & operations
- **What it actually means:** La latencia experimentada por la porción más lenta de las requests, resumida comúnmente con un percentil alto bajo una carga de trabajo y una ventana de tiempo declaradas.
- **Why it matters:** Los promedios pueden verse sanos mientras un grupo significativo de usuarios espera mucho más por colas, contención, reintentos o coste variable de request.
- **In practice:** Reporta varios percentiles por ruta y carga de trabajo, conserva los timeouts como observaciones censuradas o fallidas según una regla documentada y traza las requests lentas a través de las dependencias.
- **Common confusion:** La tail latency no es la request individual más lenta y no tiene significado sin el percentil, la población y el límite de medición.
- **Learn it:** [Inference Metrics and Goodput](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Time to First Token (TTFT), Time per Output Token (TPOT), Saturation, Goodput
- **Sources:** [The Tail at Scale](https://research.google/pubs/the-tail-at-scale/)

### Temperature
- **Category:** Models & inference
- **What people say:** Un ajuste de creatividad.
- **What it actually means:** Un parámetro de decodificación que reescala los logits antes de formar una distribución de probabilidad. Valores positivos más altos suelen aplanar la distribución; valores positivos más bajos la afilan.
- **Why it matters:** La temperature cambia el comportamiento del muestreo, no el conocimiento ni la factualidad del modelo.
- **Common confusion:** Un ajuste a cero suele implementarse como decodificación greedy, pero el comportamiento exacto y la determinación dependen del proveedor, del sampler, del soporte de seed y del sistema de serving.
- **Related terms:** Softmax, Autoregressive, Token

### Tensor
- **Category:** Data & representations
- **What people say:** Un array multidimensional usado para cómputo numérico.
- **What it actually means:** Un array tipado con forma, tipo de datos y placement en device que los frameworks usan para representar entradas, parámetros, activaciones y gradientes. Los metadatos de diferenciación automática dependen del framework y de la operación, no son una propiedad inherente de todo tensor.
- **Related terms:** Autograd, Parameter, Mixed Precision

### Tensor Parallelism
- **Category:** Infrastructure & serving
- **What it actually means:** Particionar operaciones de tensor dentro de una capa del modelo entre devices, con comunicación colectiva que combina resultados parciales durante el cómputo de la capa.
- **Why it matters:** Permite que una capa use memoria y cómputo de varios devices, pero la comunicación frecuente puede dominar cuando el interconexión o la partición no son adecuadas.
- **In practice:** Haz coincidir las dimensiones de partición con las formas del modelo, haz benchmark del tráfico colectivo, mantén los ranks en un interconexión rápido y registra el layout de sharding junto a los checkpoints y la configuración de serving.
- **Common confusion:** El tensor parallelism reparte trabajo dentro de capas. El pipeline parallelism coloca grupos de capas distintos en devices distintos.
- **Learn it:** [Scaling and Distributed Training](../phases/10-llms-from-scratch/05-scaling-distributed/)
- **Related terms:** Tensor, Pipeline Parallelism, Expert Parallelism, Parameter
- **Sources:** [Megatron-LM](https://arxiv.org/abs/1909.08053)

### Termination Condition
- **Category:** Agents & tools
- **What it actually means:** Una regla explícita que termina o pausa una ejecución de agente cuando tiene éxito, falla, agota un presupuesto, alcanza un límite seguro o requiere escalamiento.
- **Why it matters:** Sin una termination condition, un agente puede entrar en bucle, repetir efectos secundarios, gastar el presupuesto o declarar completion sin satisfacer el objetivo.
- **In practice:** Define evidencia de éxito, pasos y coste máximos, errores no reintentables y estados de escalamiento antes de arrancar el bucle.
- **Common confusion:** Una stop sequence termina la generación de texto; una termination condition decide si la tarea o el workflow debe parar.
- **Related terms:** Agent Harness, Token Budget, Verification Gate, Stop Sequence
- **Sources:** [AutoGen](https://arxiv.org/abs/2308.08155)

### Test Oracle
- **Category:** AI-native development
- **What it actually means:** El mecanismo, especificación, referencia, invariante o juicio humano usado para decidir si el comportamiento observado del programa es correcto.
- **Why it matters:** Generar entradas de test no basta; la verificación automática requiere una base independiente para clasificar cada resultado.
- **In practice:** Prefiere invariantes ejecutables, implementaciones de referencia, schemas y salidas esperadas deterministas, y documenta dónde sigue siendo necesario el juicio humano.
- **Common confusion:** El modelo que escribió el código no debe tratarse como oráculo independiente solo porque se le pregunta si su propio output es correcto.
- **Related terms:** Regression Test, Verification Gate, Eval Set, Human-in-the-Loop (HITL)
- **Sources:** [The Oracle Problem in Software Testing](https://www.computer.org/csdl/journal/ts/2015/05/06963470/13rRUx0geBw)

### Threat Model
- **Category:** Security & governance
- **What it actually means:** Un registro documentado de los activos protegidos, los trust boundaries, los adversarios potenciales, las capacidades asumidas, las rutas de ataque, los impactos y los controles planificados.
- **Why it matters:** Los controles de seguridad no pueden evaluarse sin declarar qué defienden, contra quién y bajo qué supuestos.
- **In practice:** Mapea datos y autoridad a través de modelo, retrieval, tools, usuarios y servicios externos, y luego convierte las rutas de abuso creíbles en casos de red-team y mitigaciones.
- **Common confusion:** Un threat model prioriza riesgos plausibles; no es una checklist que pruebe que el sistema es seguro ni prediga cada ataque futuro.
- **Related terms:** Least Privilege, Prompt Injection, Sandbox, Red Teaming
- **Sources:** [NIST SP 800-154](https://csrc.nist.gov/pubs/sp/800/154/ipd); [NIST Generative AI Profile](https://nvlpubs.nist.gov/nistpubs/ai/nist.ai.600-1.pdf)

### Time per Output Token (TPOT)
- **Category:** Infrastructure & serving
- **What it actually means:** Para una request con `N > 1` tokens de output, el intervalo medio posterior al primer token: `(t_N - t_1) / (N - 1)`. Las distribuciones del sistema luego agregan esos promedios por request.
- **Why it matters:** Los usuarios pueden recibir el primer token rápido mientras el resto de la respuesta fluye lentamente, así que la latencia de arranque por sí sola no describe la responsividad de la generación.
- **In practice:** Calcula el TPOT por separado para cada request, reporta percentiles entre requests por longitud de output y concurrencia, y evita promediar todos los intervalos de tokens o comparar sistemas con tokenizers y límites de medición distintos.
- **Common confusion:** El TPOT es un promedio por request. Una latencia inter-token individual es un solo hueco entre tokens consecutivos, mientras el time to first token incluye la espera antes de que comience el output.
- **Learn it:** [Inference Metrics and Goodput](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Decode Phase, Time to First Token (TTFT), Streaming, Goodput
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### Time to First Token (TTFT)
- **Category:** Models & inference
- **Aliases:** TTFT
- **What it actually means:** El tiempo transcurrido desde que se envía una request de generación hasta que el cliente recibe el primer token de output o evento de contenido, bajo un límite de medición definido.
- **Why it matters:** El TTFT afecta fuertemente la responsividad percibida y puede revelar retrasos de colas, procesamiento de prompt, cache o red.
- **In practice:** Registra el TTFT del lado del cliente por modelo, longitud de prompt, región y estado de cache, y luego sepáralo del tiempo total de completion.
- **Common confusion:** El TTFT no es tokens por segundo. Uno mide la latencia de arranque; el otro mide el throughput de generación tras empezar el output.
- **Related terms:** Streaming, Prompt Cache, Observability, Token Budget

### Token
- **Category:** Data & representations
- **What people say:** Un trozo de entrada o output del modelo del tamaño de una palabra.
- **What it actually means:** Un identificador entero producido por un tokenizer específico del modelo a partir de texto, bytes, imágenes, audio u otra representación de entrada. Un token puede ser una palabra completa, parte de una palabra, puntuación, espacio en blanco, una secuencia de bytes o un símbolo de control especial.
- **Common confusion:** Las proporciones de caracteres por token varían según el idioma, el contenido y el tokenizer, así que cuenta con el tokenizer del modelo objetivo o con las herramientas del proveedor.
- **Learn it:** [Tokenizers](../phases/10-llms-from-scratch/01-tokenizers/)
- **Related terms:** Token Budget, Context Window, Autoregressive

### Token Budget
- **Category:** Prompting & context
- **What it actually means:** Una asignación explícita de capacidad de tokens entre instrucciones, evidencia, historial, resultados de tools, espacio de razonamiento o de trabajo y output.
- **Why it matters:** Cada token incluido compite por capacidad de contexto, latencia y coste. El budgeting te fuerza a preservar primero la evidencia de mayor valor.
- **In practice:** Reserva capacidad de output, limita los chunks recuperados, resume los resultados antiguos de tools en estado y detente o compacta antes de alcanzar el límite del modelo.
- **Common confusion:** Un token budget es una restricción de planificación. No es lo mismo que la context window máxima del modelo.
- **Learn it:** [Context Engineering](../phases/11-llm-engineering/05-context-engineering/)
- **Related terms:** Context Window, Context Engineering, Progressive Disclosure, Cost per Successful Task

### Tokenization
- **Category:** Data & representations
- **What it actually means:** Convertir una representación de entrada en los identificadores de token ordenados que un modelo o tokenizer específico acepta.
- **Why it matters:** La tokenization determina la longitud de secuencia, los límites de vocabulario, el cálculo de coste, el comportamiento de truncado y cómo el texto o el código se representan antes del embedding.
- **In practice:** Usa el tokenizer exacto del modelo objetivo, versiona junto a los artefactos y prueba texto multilingüe, código, espacios en blanco y tokens especiales.
- **Common confusion:** La tokenization no siempre es división de palabras, y dos modelos pueden asignar distintos conteos e IDs de token a la misma entrada.
- **Related terms:** Token, Vocabulary, Byte Pair Encoding (BPE), Embedding
- **Sources:** [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)

### Tokens per Second (TPS)
- **Category:** Infrastructure & serving
- **Aliases:** TPS, output token throughput
- **What it actually means:** Una medida de throughput que reporta cuántos tokens de output produce un sistema de serving por unidad de tiempo bajo un scope y una carga de trabajo declarados.
- **Why it matters:** Complementa la latencia de arranque mostrando qué tan rápido avanza la generación después de que el output comienza y cómo se comporta el serving bajo carga.
- **In practice:** Declara si el TPS es por request o agregado, excluye o identifica el prefill, y reporta batch, concurrencia, longitudes de secuencia, hardware y latencia por percentiles.
- **Common confusion:** El TPS no es directamente comparable entre distintos tokenizers, cargas de trabajo, ajustes de calidad o límites de medición.
- **Related terms:** Time to First Token (TTFT), Streaming, Prefill, Observability
- **Sources:** [Sarathi-Serve](https://www.usenix.org/system/files/osdi24-agrawal.pdf)

### Tool Contract
- **Category:** Agents & tools
- **What it actually means:** El acuerdo completo de un límite de tool: propósito, inputs tipados, outputs, validación, permisos, efectos secundarios, errores, timeouts, idempotencia y evidencia devuelta al caller.
- **Why it matters:** Un schema le dice al modelo qué campos existen; un contract le dice al sistema cuándo la tool es segura y cómo deben manejarse los fallos.
- **In practice:** Define una tool de escritura de archivos con una raíz permitida, una revisión base esperada, un tamaño máximo, un modo dry-run, errores de conflicto explícitos y un hash de patch devuelto.
- **Common confusion:** Un JSON Schema es parte de un tool contract, no el contract entero.
- **Learn it:** [Tool Use and Function Calling](../phases/14-agent-engineering/06-tool-use-and-function-calling/)
- **Related terms:** Function Calling, Structured Output, Least Privilege, Idempotency

### Top-k Sampling
- **Category:** Models & inference
- **What it actually means:** Un método de decodificación que restringe la distribución del siguiente token a los k candidatos con score más alto, renormaliza sus probabilidades y muestrea de ese conjunto.
- **Why it matters:** Elimina la cola larga de baja probabilidad del muestreo mientras mantiene un conteo máximo fijo de candidatos.
- **In practice:** Evalúa k junto a temperature, top-p y ajustes de stop, y registra la configuración completa del sampler junto a los resultados generados.
- **Common confusion:** El top-k usa un conteo fijo de candidatos, mientras el top-p usa un umbral de masa de probabilidad cuyo conteo de candidatos cambia en cada paso.
- **Related terms:** Nucleus Sampling (Top-p), Temperature, Decoding Strategy, Logits
- **Sources:** [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)

### Trace
- **Category:** AI-native development
- **What it actually means:** Un registro correlacionado de una request o tarea a través de llamadas de modelo, retrieval, tools, transiciones de estado, reintentos, aprobaciones y evaluaciones.
- **Why it matters:** Te permite reconstruir dónde entraron el tiempo, el coste y el fallo en un workflow de varios pasos.
- **In practice:** Propaga un identificador de trace a través del agent harness y adjunta spans redactados para cada operación de modelo y de tool.
- **Common confusion:** Un trace debe registrar evidencia operativa, no exponer razonamiento oculto del modelo, secretos ni contenido sensible sin redactar.
- **Learn it:** [OpenTelemetry GenAI Conventions](../phases/14-agent-engineering/23-otel-genai-conventions/)
- **Sources:** [OpenTelemetry traces](https://opentelemetry.io/docs/concepts/signals/traces/)
- **Related terms:** Observability, Agent State, Time to First Token (TTFT), Evaluation (Eval)

### Transfer Learning
- **Category:** Math & training
- **What people say:** Reutilizar un modelo preentrenado para una nueva tarea.
- **What it actually means:** Partir de representaciones o parámetros aprendidos sobre una distribución de datos u objetivo y adaptarlos para otro. Los componentes transferibles y la estrategia de update dependen de la arquitectura y de la tarea.
- **Common confusion:** El transfer no se limita a capas posteriores, y un transfer exitoso no está garantizado cuando las tareas de origen y destino difieren mucho.
- **Related terms:** Fine-tuning, Feature, SFT (Supervised Fine-Tuning)

### Transformer
- **Category:** Models & inference
- **What people say:** La arquitectura detrás de muchos modelos de lenguaje modernos.
- **What it actually means:** Una arquitectura de red neuronal construida a partir de atención, información de posición, subcapas feed-forward, conexiones residuales y normalización. Las variantes encoder, decoder y encoder-decoder usan máscaras y flujos de información distintos.
- **Why it matters:** El entrenamiento puede procesar muchas posiciones de secuencia en paralelo, mientras la generación autoregressive sigue produciendo outputs paso a paso.
- **Common confusion:** El self-attention no implica atención all-to-all ilimitada en todo transformer.
- **Learn it:** [Build a Full Transformer](../phases/07-transformers-deep-dive/05-full-transformer/)
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
- **Related terms:** Attention, Self-Attention, Encoder, Decoder

### Trust Boundary
- **Category:** Security & governance
- **What it actually means:** Una interfaz donde datos, instrucciones, identidad o autoridad cruzan entre componentes o principales que operan bajo supuestos de confianza distintos.
- **Why it matters:** Un cruce de límite es donde el sistema debe autenticar actores, validar datos, restringir permisos y decidir qué claims pueden influir en la acción.
- **In practice:** Dibuja límites alrededor de usuarios, contexto del modelo, fuentes de retrieval, tools, redes y almacenes de datos, y luego especifica validación y autorización para cada cruce.
- **Common confusion:** Un límite de red es solo una clase de trust boundary. El texto de un documento no confiable que entra en el contexto de un agente privilegiado también cruza uno.
- **Learn it:** [Jailbreak Taxonomy](../phases/19-capstone-projects/82-jailbreak-taxonomy/)
- **Related terms:** Threat Model, Least Privilege, Sandbox, Indirect Prompt Injection
- **Sources:** [Microsoft Learn: Trust Boundary, the Trust Zone Change Element](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/6-trust-boundary-the-trust-zone-change-element); [OWASP Threat Modeling](https://owasp.org/www-community/Threat_Modeling)

## U

### Underfitting
- **Category:** Math & training
- **What people say:** El modelo no puede ajustarse bien a la tarea de entrenamiento.
- **What it actually means:** Un modelo o configuración de entrenamiento tiene capacidad efectiva, optimización, características o señal de entrenamiento insuficientes para capturar patrones útiles en los datos de entrenamiento.
- **In practice:** Diagnostica primero datos y optimización, y luego considera entrenar más tiempo, cambiar características, reducir regularización excesiva o aumentar capacidad adecuada.
- **Related terms:** Overfitting, Loss Function, Hyperparameter

## V

### VAE (Variational Autoencoder)
- **Category:** Models & inference
- **What people say:** Un autoencoder generativo probabilístico.
- **What it actually means:** Un modelo de variables latentes entrenado con un objetivo de reconstrucción y un término de regularización que mantiene una posterior aproximada cerca de una prior elegida. El estimador de reparametrización permite gradientes a través del muestreo latente estocástico.
- **Common confusion:** Un VAE no fuerza toda distribución latente a un solo fijo gaussiano; la prior exacta y la posterior aproximada son decisiones de modelado.
- **Sources:** [Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114)
- **Related terms:** Latent Space, Encoder, Decoder, Diffusion Model

### Vector Database
- **Category:** Retrieval & generation
- **What people say:** Una base de datos optimizada para búsqueda de similitud vectorial.
- **What it actually means:** Un sistema de almacenamiento e indexación que soporta queries de vecinos más cercanos sobre representaciones vectoriales, a menudo con filtrado por metadatos, persistencia e índices aproximados.
- **Common confusion:** Una vector database almacena y busca vectores. No crea embeddings de alta calidad ni garantiza retrieval relevante.
- **Related terms:** Embedding, Semantic Search, Hybrid Retrieval

### Verification Gate
- **Category:** Evaluation & safety
- **What it actually means:** Un punto de control que bloquea el progreso hasta que evidencia definida satisfice un criterio de corrección o calidad.
- **Why it matters:** Convierte el claim de completion de un modelo en una decisión respaldada por evidencia.
- **In practice:** Impide completar una tarea de coding hasta que el patch se aplique, los tests acotados pasen, los archivos prohibidos permanezcan sin cambios y los artefactos requeridos existan.
- **Common confusion:** La verification comprueba si la evidencia cumple criterios. La approval otorga autoridad para continuar, incluso cuando la evidencia ya es conocida.
- **Learn it:** [Verification Gates](../phases/14-agent-engineering/38-verification-gates/)
- **Related terms:** Approval Gate, Regression Test, Scope Contract, Structured Output

### Vision-Language Model (VLM)
- **Category:** Multimodal systems
- **What it actually means:** Un modelo que aprende relaciones entre representaciones visuales y de lenguaje, o las procesa conjuntamente, para tareas como retrieval, descripción, question answering o generación grounded.
- **Why it matters:** El rendimiento de un VLM depende del encoder visual, del componente de lenguaje, del mecanismo de conexión, de los datos de entrenamiento y de la política de resolución, no de una etiqueta de capability genérica.
- **In practice:** Evalúa controles solo-texto y solo-visión, varía resolución y layout de imagen, exige localización de evidencia cuando sea posible y reporta fallos por skill visual e idioma.
- **Common confusion:** Aceptar una imagen no prueba que el modelo la use correctamente, y un VLM no está necesariamente capaz de generar imágenes.
- **Learn it:** [Vision-Language Models](../phases/04-computer-vision/25-vision-language-models/)
- **Related terms:** Multimodal Model, Vision Transformer (ViT), Cross-Attention, Visual Grounding
- **Sources:** [CLIP](https://arxiv.org/abs/2103.00020); [Flamingo](https://arxiv.org/abs/2204.14198)

### Vision Transformer (ViT)
- **Category:** Multimodal systems
- **What it actually means:** Una arquitectura de visión que representa una imagen como una secuencia de patch embeddings con información de posición y procesa esa secuencia con bloques encoder de transformer.
- **Why it matters:** Proporciona una interfaz de modelo de secuencias para datos visuales, pero el rendimiento y el cómputo dependen del tamaño de patch, la resolución, el pretraining y los sesgos inductivos.
- **In practice:** Mantén el patching y la normalización consistentes con el entrenamiento, considera el comportamiento de los position embeddings en nuevas resoluciones y compara contra un baseline visual adecuado en el dataset objetivo.
- **Common confusion:** El ViT es una familia de arquitecturas, no todo transformer que acepta imágenes, y sus patches no son inherentemente objetos semánticos.
- **Learn it:** [Vision Transformers](../phases/04-computer-vision/14-vision-transformers/)
- **Related terms:** Transformer, Patch Embedding, Self-Attention, Encoder
- **Sources:** [An Image is Worth 16x16 Words](https://arxiv.org/abs/2010.11929)

### Visual Grounding
- **Category:** Multimodal systems
- **What it actually means:** Conectar una expresión de lenguaje con evidencia espacial en una imagen o vídeo, como una región, objeto, mask o entidad rastreada.
- **Why it matters:** Una respuesta visual fluida puede carecer de soporte, mientras el grounding hace el referente claimado inspeccionable y habilita evaluación a nivel de región.
- **In practice:** Exige un box, mask o segmento temporal junto a la respuesta, prueba referentes ambiguos y ausentes, y puntúa la localización por separado de la corrección del lenguaje.
- **Common confusion:** El visual grounding identifica dónde está la evidencia referenciada. El captioning general de imágenes puede describir una escena sin localizar cada claim.
- **Learn it:** [Cross-Attention Fusion](../phases/19-capstone-projects/61-cross-attention-fusion/)
- **Related terms:** Grounding, Vision-Language Model (VLM), Attention, Evaluation (Eval)
- **Sources:** [MDETR](https://arxiv.org/abs/2104.12763)

### Vocabulary
- **Category:** Data & representations
- **What it actually means:** El mapeo finito entre identificadores de token y las unidades que un tokenizer puede emitir, incluyendo tokens ordinarios, a nivel de byte y de control especial.
- **Why it matters:** El diseño del vocabulario afecta la longitud de secuencia, la cobertura multilingüe, la representación de código, el tamaño del embedding y la compatibilidad entre tokenizers y pesos del modelo.
- **In practice:** Versiona el vocabulario y las asignaciones de tokens especiales junto al modelo, prueba round trips encode-decode y no sustituyas nunca un tokenizer solo porque tiene nombres de token parecidos.
- **Common confusion:** Un vocabulario de modelo no es un diccionario de palabras humanas; muchas entradas son fragmentos, bytes, patrones de espacio en blanco o símbolos de control.
- **Related terms:** Tokenization, Byte Pair Encoding (BPE), Token, Embedding
- **Sources:** [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)

## W

### Warmup
- **Category:** Math & training
- **What it actually means:** Una fase inicial de entrenamiento en la que la learning rate sube desde un valor menor hacia el valor objetivo del schedule principal.
- **Why it matters:** Los gradientes y estadísticas de optimizer tempranos pueden ser inestables, especialmente en entrenamiento de large-batch o de transformers, así que updates de tamaño completo abruptos pueden dañar la optimización.
- **In practice:** Define el warmup en pasos o tokens procesados, registra la curva realizada y ajústalo con el batch, el optimizer y el presupuesto total de entrenamiento visibles.
- **Common confusion:** El warmup no es necesario para cada modelo y no hace segura una learning rate que de otro modo no sea adecuada.
- **Related terms:** Learning Rate Schedule, Learning Rate, Batch Size, AdamW
- **Sources:** [Accurate, Large Minibatch SGD](https://arxiv.org/abs/1706.02677)

### Weight
- **Category:** Math & training
- **What people say:** Un número aprendido dentro de un modelo.
- **What it actually means:** Un coeficiente entrenable en una transformación del modelo. Los weights suelen organizarse en tensors, y la optimización los ajusta para reducir el objetivo de entrenamiento.
- **Common confusion:** No todo parámetro se llama weight; los biases, los embeddings y las escalas de normalización también son parámetros.
- **Related terms:** Parameter, Tensor, Optimizer

### Weight Decay
- **Category:** Math & training
- **What people say:** Regularización que encoge los weights durante la optimización.
- **What it actually means:** Una regla de update que reduce las magnitudes de parámetros seleccionados a lo largo del entrenamiento, a menudo multiplicando los weights por un factor de encogimiento separado del update de gradiente.
- **Why it matters:** Puede mejorar la generalización, pero el coeficiente útil y los grupos de parámetros excluidos dependen del modelo, el optimizer, el schedule y los datos.
- **Common confusion:** El weight decay desacoplado es equivalente a una penalización L2 de loss para algunos optimizers simples, pero no en general para optimizers adaptativos como Adam.
- **Related terms:** AdamW, Overfitting, Optimizer

### Worktree
- **Category:** AI-native development
- **What it actually means:** En Git, un directorio de trabajo asociado a un repositorio y a una branch o commit, con almacenamiento de objetos compartido pero sus propios archivos checked out e índice propios.
- **Why it matters:** Worktrees separados permiten que personas y agentes trabajen concurrentemente sin estar cambiando y sobrescribiendo un mismo checkout.
- **In practice:** Dale a cada coding agent una feature branch nombrada y una ruta de worktree exacta, y luego revisa e integra patches a través del historial de Git normal.
- **Common confusion:** Un worktree aísla los archivos checked out, no cada proceso, puerto, cache, base de datos o secreto de la máquina.
- **Learn it:** [Workbench for Real Repositories](../phases/14-agent-engineering/41-workbench-for-real-repos/)
- **Sources:** [git-worktree documentation](https://git-scm.com/docs/git-worktree)
- **Related terms:** Coding Agent, Patch, Scope Contract, Handoff

## Z

### Zero-Shot
- **Category:** Prompting & context
- **What people say:** Pedir una tarea sin ejemplos en el prompt actual.
- **What it actually means:** Realizar una tarea a partir de instrucciones o enmarcado de tarea sin incluir demostraciones específicas de la tarea en la entrada inmediata.
- **Common confusion:** Zero-shot no significa que el modelo no haya tenido pretraining relevante, instruction tuning, tools ni contexto recuperado.
- **Related terms:** Few-Shot, Prompt Engineering, Transfer Learning

### Zero Trust
- **Category:** Security & governance
- **What it actually means:** Un modelo de seguridad que no otorga confianza implícita por ubicación de red ni propiedad de activos, y en su lugar evalúa cada request de acceso contra identidad, device, recurso, policy y contexto actual.
- **Why it matters:** Las herramientas de IA y los agentes abarcan archivos locales, servicios en cloud, modelos y contenido externo, así que una red interna de confianza es una base demasiado amplia para la autoridad.
- **In practice:** Autentica a cada actor y workload, autoriza cada acción sobre recursos, emite credenciales de vida corta, segmenta el acceso y registra y reevalúa continuamente las señales relevantes para la policy.
- **Common confusion:** Zero trust no significa no confiar en nada ni bloquear toda automatización. Significa hacer las decisiones de confianza explícitas, acotadas y verificables continuamente.
- **Learn it:** [Security, Secrets, and Audit](../phases/17-infrastructure-and-production/25-security-secrets-audit/)
- **Related terms:** Least Privilege, Trust Boundary, Approval Gate, Audit Log
- **Sources:** [NIST SP 800-207](https://csrc.nist.gov/pubs/sp/800/207/final)
