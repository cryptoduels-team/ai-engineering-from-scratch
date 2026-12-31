# AI Engineering Glossary

Usa este glosario cuando una lección, un paper, una model card o una revisión de código presente un término más rápido de lo que lo explica. Busca por el término exacto o por un alias, lee primero la definición directa y luego usa la nota práctica para conectarlo con un sistema que puedas construir.

Cada entrada pertenece a una categoría de aprendizaje. `Related terms` te da los siguientes conceptos útiles sin forzar un camino fijo. Las definiciones describen el significado común de ingeniería, pero el comportamiento específico de cada proveedor puede diferir. Cuando un contrato de API o una model card discrepa de una definición general, gana la documentación oficial vigente.

Las doce categorías son: Matemáticas y entrenamiento; Modelos e inferencia; Datos y representaciones; Recuperación y generación; Prompting y contexto; Agentes y herramientas; Evaluación y seguridad; Desarrollo nativo de IA; Infraestructura y serving; Fiabilidad y operaciones; Seguridad y gobernanza; Sistemas multimodales.

## A

### Activation Checkpointing
- **Category:** Math & training
- **What it actually means:** Técnica para ahorrar memoria durante el entrenamiento. En la propagación hacia delante solo se guardan algunas activaciones. Las demás se vuelven a calcular durante la retropropagación.
- **Why it matters:** Permite entrenar modelos más grandes o procesar secuencias más largas con la misma memoria, a cambio de realizar más cálculos.
- **In practice:** Aplica el recálculo a los bloques del transformer que más memoria consumen y mide cuánto tarda de más cada paso. Configura por separado los puntos de control que permiten reanudar el entrenamiento.
- **Common confusion:** Guardar algunas activaciones ayuda a que los cálculos de ambas pasadas quepan en memoria. No guarda el estado necesario para reanudar un entrenamiento interrumpido.
- **Related terms:** Autograd, Backpropagation, Checkpoint, Mixed Precision
- **Sources:** [Training Deep Nets with Sublinear Memory Cost](https://arxiv.org/abs/1604.06174)

### Activation Function
- **Category:** Math & training
- **What people say:** La operación no lineal entre capas.
- **What it actually means:** Una función que se aplica después de una capa lineal o afín e introduce no linealidad. Sin ella, componer capas con pesos y sesgos colapsa en una única transformación afín. ReLU, GELU y SiLU son opciones comunes. La elección afecta directamente a si los gradientes fluyen durante el entrenamiento.
- **Learn it:** [Funciones de activación](../phases/03-deep-learning-core/04-activation-functions/)
- **Related terms:** ReLU, Gradient, Backpropagation

### Adam (Optimizer)
- **Category:** Math & training
- **What people say:** El optimizador que usas sin pensarlo.
- **What it actually means:** Adam (Adaptive Moment Estimation) calcula dos medias móviles exponenciales: una de los gradientes y otra de sus cuadrados. Corrige el sesgo inicial y ajusta el tamaño de la actualización de cada parámetro. Es un buen punto de partida, pero debes elegir la tasa de aprendizaje y cómo variará durante el entrenamiento.
- **Common confusion:** Adam es un buen punto de referencia, pero no es el mejor optimizador para todas las tareas.
- **Sources:** [Adam paper](https://arxiv.org/abs/1412.6980)
- **Related terms:** AdamW, Optimizer, Learning Rate

### AdamW
- **Category:** Math & training
- **What people say:** Adam con el decaimiento de pesos corregido.
- **What it actually means:** Variante de Adam que aplica el decaimiento de los pesos por separado de la actualización basada en el gradiente. Así resulta más fácil prever cuánto se reducirán los pesos que si se añade una penalización L2 al gradiente que Adam ajusta de forma adaptativa.
- **Common confusion:** Separar el decaimiento de los pesos no convierte a AdamW en la mejor opción para todos los casos. La elección del optimizador y de cómo variar la tasa de aprendizaje depende del modelo, los datos y la escala del entrenamiento.
- **Sources:** [Decoupled Weight Decay Regularization](https://arxiv.org/abs/1711.05101)
- **Related terms:** Adam (Optimizer), Weight Decay, Optimizer

### Admission Control
- **Category:** Reliability & operations
- **What it actually means:** Mecanismo que decide si una cola o un servicio con capacidad limitada puede admitir una solicitud. Para ello tiene en cuenta la capacidad disponible, la prioridad de la solicitud y las políticas vigentes.
- **Why it matters:** Rechazar el exceso de trabajo en un punto controlado evita que las colas crezcan sin límite, se agoten los recursos o venzan en cadena los plazos de las solicitudes ya admitidas.
- **In practice:** Estima el costo de la solicitud, comprueba la capacidad disponible para el cliente y para el sistema, y reserva los recursos en una sola operación atómica. Si rechazas la solicitud, indica dónde se produjo la sobrecarga. Recomienda reintentar solo si la causa es transitoria y quien hizo la solicitud aún dispone de reintentos.
- **Common confusion:** El control de admisión decide si acepta una solicitud. El descarte de carga (load shedding) también puede retirar trabajo ya admitido, por ejemplo, en una cola o al llamar a una dependencia sobrecargada.
- **Related terms:** Load Shedding, Backpressure, Rate Limit, Saturation
- **Sources:** [Google SRE: Handling Overload](https://sre.google/sre-book/handling-overload/)

### Agent
- **Category:** Agents & tools
- **What people say:** Un modelo autónomo que piensa y actúa solo.
- **What it actually means:** Sistema que permite a un modelo elegir acciones para lograr un objetivo, observar los resultados de las herramientas o del entorno y decidir cómo continuar según unas reglas de coordinación. Puede usar un bucle, una máquina de estados, un motor de flujos de trabajo o aprobaciones humanas. El modelo es solo uno de sus componentes.
- **Why it matters:** La fiabilidad depende del entorno de ejecución, los contratos de las herramientas, la gestión del estado, los permisos y las comprobaciones que rodean al modelo.
- **In practice:** Un agente de programación consulta el repositorio, propone un parche, ejecuta las pruebas en un entorno aislado y espera la aprobación de una persona antes del despliegue.
- **Common confusion:** No todos los agentes necesitan actuar de forma autónoma. Su autonomía depende de qué decisiones se les permite tomar.
- **Learn it:** [Cómo funciona el bucle del agente](../phases/14-agent-engineering/01-the-agent-loop/)
- **Related terms:** Agent Harness, Agent State, Tool Contract, Human-in-the-Loop (HITL)

### Agent Harness
- **Category:** Agents & tools
- **What it actually means:** Entorno de ejecución del agente (agent harness) que reúne el contexto, ofrece herramientas, gestiona el estado, aplica límites y registra trazas. Determina cuándo continuar, reintentar, preguntar o detenerse.
- **Why it matters:** Dos sistemas que usan el mismo modelo pueden obtener resultados muy distintos si sus entornos proporcionan diferentes herramientas, información de contexto, comentarios sobre los resultados o límites de seguridad.
- **In practice:** Puedes limitar al agente a cinco llamadas a herramientas, guardar un punto de control tras aceptar cada parche y exigir que el comando de pruebas termine correctamente antes de dar la tarea por finalizada.
- **Common confusion:** El entorno de ejecución abarca más que una plantilla de prompt, pero no todo el producto.
- **Learn it:** [Entorno de trabajo mínimo para agentes](../phases/14-agent-engineering/32-minimal-agent-workbench/)
- **Related terms:** Agent, Tool Contract, Agent State, Verification Gate, Sandbox

### Agent Memory
- **Category:** Agents & tools
- **What it actually means:** Información almacenada fuera del modelo y seleccionada para su uso en pasos posteriores del agente, como decisiones previas, preferencias del usuario, episodios de tareas o hechos verificados.
- **Why it matters:** Permite que el agente conserve información más allá de la ventana de contexto, sin incluir todo el historial en cada prompt.
- **In practice:** Guarda un resumen del resultado de la tarea y su procedencia. Recupéralo solo cuando sea pertinente y permite al usuario consultar y corregir los datos personales que se conserven.
- **Common confusion:** La memoria del agente no es lo mismo que el estado del agente. El estado rastrea la ejecución actual; la memoria preserva información seleccionada para posibles ejecuciones futuras.
- **Related terms:** Agent State, Context Engineering, Checkpoint, Semantic Cache
- **Sources:** [Generative Agents](https://arxiv.org/abs/2304.03442)

### Agent State
- **Category:** Agents & tools
- **What it actually means:** Datos que el agente conserva de un paso al siguiente: objetivo actual, acciones realizadas, resultados de las herramientas, preguntas pendientes, presupuestos, aprobaciones y referencias a los materiales generados.
- **Why it matters:** Registrar el estado permite revisar y reanudar tareas largas sin depender de que el modelo reconstruya el progreso a partir de la conversación.
- **In practice:** Guarda la incidencia seleccionada, los archivos modificados, el último resultado de las pruebas y las comprobaciones pendientes en un objeto tipado. Actualízalo después de cada acción.
- **Common confusion:** El historial documenta lo que ocurrió. El estado resume la información que el agente necesita para decidir qué hacer a continuación.
- **Learn it:** [Memoria y estado del repositorio](../phases/14-agent-engineering/34-repo-memory-and-state/)
- **Related terms:** Checkpoint, Durable Execution, Context Engineering, Handoff

### Agent Skill
- **Category:** Agents & tools
- **What it actually means:** Carpeta de instrucciones que un entorno compatible puede detectar y cargar por etapas. El punto de entrada es `SKILL.md`. La carpeta también puede incluir referencias, scripts y otros recursos.
- **Why it matters:** Permite reutilizar un procedimiento en distintas conversaciones y consultar los detalles o ejecutar las funciones auxiliares deterministas solo cuando hagan falta.
- **In practice:** Asigna un nombre breve y explica cuándo se debe usar la habilidad. Carga el procedimiento al activarla y consulta las referencias de cada variante solo si la tarea lo requiere.
- **Common confusion:** Activar una habilidad aporta contexto. Por sí solo, ese paso no habilita herramientas, concede permisos, crea un entorno aislado ni garantiza que el resultado sea correcto.
- **Learn it:** [Habilidades de agentes: contrato portable y límites del entorno de ejecución](../phases/13-tools-and-protocols/22-skills-and-agent-sdks/)
- **Related terms:** Skill Bundle, Skill Catalog, Skill Invocation, Progressive Disclosure, MCP (Model Context Protocol)
- **Sources:** [Agent Skills specification](https://agentskills.io/specification)

### AI Risk Assessment
- **Category:** Security & governance
- **What it actually means:** Un análisis documentado de cómo un sistema de IA puede afectar a personas, organizaciones y entornos, incluyendo contexto, peligros, probabilidad, impacto, controles, riesgo residual y responsabilidades de monitoreo.
- **Why it matters:** La capacidad del modelo por sí sola no determina el riesgo. El contexto de despliegue, los grupos afectados, la autoridad humana, los datos y las integraciones del sistema cambian tanto los daños como los controles requeridos.
- **In practice:** Define el uso previsto y quiénes podrían verse afectados. Identifica posibles fallos y usos indebidos, asigna responsables a los controles, documenta el riesgo residual y especifica qué cambios importantes exigirán una nueva revisión.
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
- **What it actually means:** Control que impide realizar una acción de consecuencias importantes hasta que la autorice una persona con los permisos necesarios o una política aplicable.
- **Why it matters:** Limita las consecuencias de una decisión incierta del modelo sin dejar de automatizar las tareas reversibles.
- **In practice:** Permite que un agente prepare una migración y la pruebe en una base de datos desechable, pero exige la aprobación de la persona responsable antes de ejecutarla en producción.
- **Common confusion:** Un control de aprobación determina si la acción está autorizada. Un control de verificación comprueba si hay pruebas de que la acción es correcta.
- **Learn it:** [Controles de verificación](../phases/14-agent-engineering/38-verification-gates/)
- **Related terms:** Human-in-the-Loop (HITL), Verification Gate, Least Privilege

### Approximate Nearest Neighbor (ANN)
- **Category:** Retrieval & generation
- **What it actually means:** Método de búsqueda que identifica los vectores que probablemente estén más cerca del vector de consulta sin compararlo con todos los vectores almacenados.
- **Why it matters:** La búsqueda aproximada permite usar índices vectoriales de gran tamaño. Mide cómo afecta cada configuración a la velocidad de búsqueda, al consumo de memoria y a la exhaustividad.
- **In practice:** Reserva un conjunto de consultas para ajustar los parámetros del índice y de la búsqueda. Mide tanto la latencia como la exhaustividad en los primeros K resultados (Recall@K): la búsqueda puede omitir vecinos reales.
- **Common confusion:** La búsqueda aproximada de vecinos más cercanos (ANN) permite sacrificar algo de exhaustividad para acelerar la consulta. HNSW es uno de los algoritmos que se pueden usar para construir el índice.
- **Related terms:** Vector Database, HNSW, Cosine Similarity, Recall@K
- **Sources:** [Efficient and Robust Approximate Nearest Neighbor Search Using HNSW](https://dl.acm.org/doi/10.1109/TPAMI.2018.2889473)

### Attention
- **Category:** Models & inference
- **What people say:** Cómo un modelo se fija en los tokens importantes.
- **What it actually means:** Mecanismo que compara vectores de consulta con vectores clave, normaliza las puntuaciones obtenidas y las usa como pesos para combinar los vectores de valor. Las máscaras, las reglas de posición y los patrones de atención dispersa pueden limitar qué posiciones intervienen.
- **Why it matters:** La atención permite al modelo combinar información de distintas posiciones de una secuencia. Por sí sola no explica ni demuestra qué entendió el modelo.
- **Common confusion:** Los pesos de attention son coeficientes de cómputo, no una explicación fiel del razonamiento del modelo.
- **Learn it:** [Autoatención desde cero](../phases/07-transformers-deep-dive/02-self-attention-from-scratch/)
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
- **Related terms:** Self-Attention, Transformer, KV Cache

### Audio Token
- **Category:** Multimodal systems
- **What it actually means:** Identificador discreto que un códec o tokenizador de audio asigna a un segmento breve o a una característica de la señal. Algunos sistemas usan varios libros de códigos.
- **Why it matters:** Las representaciones discretas de audio permiten que los modelos de secuencia procesen, predigan, almacenen o generen sonido usando arquitecturas orientadas a tokens.
- **In practice:** Guarda la versión del códec junto con la del modelo. Conserva los metadatos de frecuencia de muestreo y del libro de códigos, mide la calidad de la reconstrucción y distingue los tokens que representan el contenido semántico de los que comprimen la forma de onda.
- **Common confusion:** Un token de audio no equivale necesariamente a un intervalo fijo, un fonema o una palabra. Su significado y duración dependen del diseño del tokenizador y del libro de códigos.
- **Learn it:** [Códecs neuronales de audio](../phases/06-speech-and-audio/13-neural-audio-codecs/)
- **Related terms:** Token, Embedding, Automatic Speech Recognition (ASR), Multimodal Model
- **Sources:** [SoundStream](https://arxiv.org/abs/2107.03312)

### Audit Log
- **Category:** Security & governance
- **What it actually means:** Un registro duradero con control de acceso de eventos relevantes para seguridad o accountability, incluyendo quién o qué actuó, qué cambió, cuándo ocurrió y el estado resultante.
- **Why it matters:** Las acciones consequenceles de un agente necesitan evidencia que soporte investigación, revisión de políticas y responsabilidad más allá del debugging de performance.
- **In practice:** Registra las autorizaciones de uso de herramientas, las decisiones de aprobación, las escrituras en sistemas externos, las versiones de las políticas y los identificadores de los artefactos. Oculta los datos secretos y restringe el acceso al registro.
- **Common confusion:** Una traza ayuda a diagnosticar qué ocurrió durante una ejecución. Un registro de auditoría conserva los eventos necesarios para determinar responsabilidades a lo largo del tiempo y entre distintas ejecuciones.
- **Related terms:** Trace, Observability, Approval Gate, Provenance Attestation
- **Sources:** [NIST SP 800-92](https://csrc.nist.gov/pubs/sp/800/92/final)

### Autograd
- **Category:** Math & training
- **What people say:** Gradientes automáticos.
- **What it actually means:** Un sistema que registra o transforma operaciones sobre tensores para poder calcular derivadas, usualmente con diferenciación automática en modo reverso. Tú escribes el forward computation y el framework deriva los gradientes necesarios para la retropropagación.
- **Learn it:** [Regla de la cadena y diferenciación automática](../phases/01-math-foundations/05-chain-rule-and-autodiff/)
- **Related terms:** Backpropagation, Gradient, Tensor

### Automatic Speech Recognition (ASR)
- **Category:** Multimodal systems
- **What it actually means:** Proceso que convierte una señal de voz en una transcripción. También puede indicar cuándo se pronunció cada token o segmento y con qué grado de confianza se reconoció.
- **Why it matters:** La transcripción no depende solo del modelo de lenguaje. También influyen las variaciones acústicas, la segmentación, la decodificación, el vocabulario y las condiciones de uso.
- **In practice:** Mide los errores por palabra o carácter según el idioma, el hablante, el ruido y el ámbito de uso. Conserva las marcas de tiempo si luego necesitas vincular la transcripción con el audio. Prueba el mismo preprocesamiento de audio que se usa en producción.
- **Common confusion:** El ASR transcribe lo que se dijo. Determinar quién habló requiere diarización o reconocimiento de hablante, mientras que la traducción y la comprensión de intención son tareas separadas.
- **Learn it:** [Reconocimiento automático del habla (ASR)](../phases/06-speech-and-audio/04-speech-recognition-asr/)
- **Related terms:** Audio Token, Encoder, Tokenization, Multimodal Model
- **Sources:** [Connectionist Temporal Classification](https://www.cs.toronto.edu/~graves/icml_2006.pdf)

### Autoregressive
- **Category:** Models & inference
- **What people say:** El modelo genera una palabra a la vez.
- **What it actually means:** Una factorización en la que cada token de salida se predice a partir de los tokens que lo preceden. Durante la generación, el token seleccionado se añade a la secuencia y pasa a formar parte del contexto de la siguiente predicción.
- **Common confusion:** La unidad que se genera es un token, no necesariamente una palabra. Además, existen métodos de decodificación que no eligen siempre el token más probable.
- **Related terms:** Token, Temperature, KV Cache

### Autoscaling
- **Category:** Infrastructure & serving
- **What it actually means:** Un loop de control que cambia el número o la capacidad de los workers de serving a partir de la demanda observada, el uso de recursos o métricas de aplicación, dentro de límites configurados.
- **Why it matters:** La demanda de recursos de IA puede cambiar más rápido de lo que permite el aprovisionamiento manual. Al ajustar la capacidad, ten en cuenta cuánto tarda en cargarse el modelo, la disponibilidad de aceleradores, el tiempo en cola y el costo de las solicitudes.
- **In practice:** Ajusta la capacidad según una señal de demanda que refleje el trabajo útil. Mantén un mínimo de recursos listos para usar, evita retirar y volver a crear réplicas con demasiada frecuencia y comprueba que las nuevas estén listas antes de enviarles tráfico.
- **Common confusion:** El escalado automático aumenta o reduce la capacidad. No acelera una dependencia sobrecargada ni garantiza que haya hardware disponible a tiempo.
- **Learn it:** [Escalado automático de GPU en Kubernetes](../phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes/)
- **Related terms:** Model Serving, Saturation, Readiness Probe, Backpressure
- **Sources:** [Kubernetes Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)

### Availability
- **Category:** Reliability & operations
- **What it actually means:** Proporción de solicitudes válidas o de intervalos de tiempo en los que los usuarios reciben el nivel de servicio acordado, según los criterios de medición establecidos.
- **Why it matters:** Un servicio puede estar corriendo y aun así los usuarios no poder completar solicitudes útiles, así que la disponibilidad debe ligarse al éxito visible para el usuario, no solo al uptime del proceso.
- **In practice:** Define eventos elegibles y resultados aceptables, excluye solo casos documentados, calcula el indicador sobre una ventana fija e investiga tanto fallos totales como degradaciones parciales prolongadas.
- **Common confusion:** La disponibilidad mide un aspecto de la fiabilidad. No indica cuánto tarda el servicio, si devuelve resultados correctos, si es seguro ni cómo funciona para cada grupo de usuarios.
- **Related terms:** Service Level Indicator (SLI), Service Level Objective (SLO), Error Budget, Incident Response
- **Sources:** [Google SRE: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)

## B

### Backpressure
- **Category:** AI-native development
- **What it actually means:** Mecanismo de control de flujo que frena o rechaza el trabajo que llega a un componente cuando este no puede procesarlo de forma segura al ritmo actual.
- **Why it matters:** Sin contrapresión (backpressure), la acumulación de tareas de agentes, llamadas a herramientas o eventos en transmisión continua puede agotar la memoria, superar los límites de solicitudes y multiplicar los reintentos.
- **In practice:** Cuando se llene la cola del evaluador, pausa el envío de nuevas tareas de agentes o devuelve una respuesta que indique que se puede reintentar la operación. No aceptes trabajo sin límite.
- **Common confusion:** El backpressure protege la capacidad antes del fallo. Un circuit breaker detiene llamadas después de que los fallos muestran que una dependencia está mal.
- **Related terms:** Rate Limit, Retry with Backoff, Circuit Breaker

### Backpropagation
- **Category:** Math & training
- **What people say:** Cómo aprenden las redes neuronales.
- **What it actually means:** Una aplicación eficiente de la regla de la cadena que propaga derivadas desde una pérdida escalar hacia atrás a través de un grafo de cómputo. Calcula gradientes; un optimizador usa esos gradientes para actualizar parámetros.
- **Common confusion:** La retropropagación calcula los gradientes. No determina cómo se actualizan los parámetros ni qué tasa de aprendizaje se usa.
- **Why it's called that:** La información de las derivadas se mueve hacia atrás, desde la pérdida hacia las operaciones anteriores.
- **Learn it:** [Retropropagación desde cero](../phases/03-deep-learning-core/03-backpropagation/)
- **Related terms:** Autograd, Gradient, Optimizer

### Batch Size
- **Category:** Math & training
- **What people say:** Cuántos ejemplos se procesan a la vez.
- **What it actually means:** Número de ejemplos cuyas pérdidas intervienen en la estimación del gradiente antes de que el optimizador actualice los parámetros. Un lote grande puede aprovechar mejor el hardware y reducir el ruido del gradiente, pero consume más memoria y puede exigir cambios en la tasa de aprendizaje o en su evolución.
- **Common confusion:** No hay una regla universal que obligue a aumentar la tasa de aprendizaje en la misma proporción que el tamaño del lote.
- **Related terms:** Learning Rate, Gradient, Optimizer

### Benchmark Contamination
- **Category:** Evaluation & safety
- **What it actually means:** Se produce cuando los ejemplos de evaluación o parte de la información que contienen aparecen en los datos usados para preentrenar, ajustar, seleccionar o mejorar el sistema evaluado, o para preparar sus prompts.
- **Why it matters:** La puntuación de una prueba de referencia puede reflejar que el modelo ya conocía los ejemplos, en lugar de medir su capacidad de resolver tareas nuevas.
- **In practice:** Documenta la procedencia del conjunto de datos y busca coincidencias exactas o aproximadas en las fuentes de entrenamiento. Reserva casos de prueba privados y actualiza las evaluaciones públicas con ejemplos nuevos.
- **Common confusion:** No hace falta copiar ejemplos completos para contaminar una evaluación. También pueden filtrarse datos a través de paráfrasis, respuestas correctas, metadatos de la prueba o ajustes repetidos de los prompts.
- **Related terms:** Data Leakage, Data Deduplication, Eval Set, Exact Match (EM)
- **Sources:** [Investigating Data Contamination in Modern Benchmarks for Large Language Models](https://arxiv.org/abs/2311.09783)

### BM25
- **Category:** Retrieval & generation
- **What it actually means:** Función que ordena documentos según las palabras que comparten con la consulta. Para calcular la puntuación tiene en cuenta la rareza de cada término en la colección, cuántas veces aparece en el documento y la longitud de este.
- **Why it matters:** Sirve de referencia para las búsquedas por coincidencia exacta. Complementa la recuperación densa cuando buscas identificadores, palabras poco frecuentes o expresiones propias de una especialidad.
- **In practice:** Obtén dos listas de documentos: una con BM25 y otra mediante búsqueda densa. Combínalas según la posición de cada documento en ambas listas. Evalúa el resultado antes de añadir un modelo de reordenación más costoso.
- **Common confusion:** BM25 no mide directamente la similitud de significado. Una misma puntuación no tiene por qué indicar la misma relevancia si cambia la consulta o la configuración del índice.
- **Related terms:** Hybrid Retrieval, Dense Retrieval, Reranker, RAG (Retrieval-Augmented Generation)
- **Sources:** [The Probabilistic Relevance Framework: BM25 and Beyond](https://doi.org/10.1561/1500000019)

### Byte Pair Encoding (BPE)
- **Category:** Data & representations
- **What it actually means:** Un método de tokenización por subpalabras (subword) que fusiona repetidamente unidades adyacentes frecuentes para construir un vocabulario fijo a partir del texto de entrenamiento.
- **Why it matters:** Equilibra el tamaño del vocabulario con la capacidad de representar palabras raras o no vistas como unidades más pequeñas.
- **In practice:** Entrena el tokenizador solo con las particiones del corpus (splits) autorizadas para el entrenamiento. Guarda las reglas de fusión (merge) correspondientes a cada versión del modelo. Comprueba cómo divide el código, los textos en distintos idiomas y los espacios en blanco.
- **Common confusion:** BPE es una familia de tokenizadores, no una descripción universal de cómo cada modelo crea tokens.
- **Related terms:** Tokenization, Vocabulary, Token, Embedding
- **Sources:** [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)

## C

### Calibration
- **Category:** Evaluation & safety
- **What it actually means:** Grado de coincidencia entre la confianza que declara un sistema y la proporción de aciertos observada entre las predicciones con ese nivel de confianza.
- **Why it matters:** Un sistema puede acertar a menudo y, aun así, dar una confianza excesiva a predicciones en las que los usuarios basan decisiones importantes.
- **In practice:** Agrupa predicciones por confianza, compara confianza con precisión empírica y recalibra o abstente cuando la brecha sea inaceptable.
- **Common confusion:** La calibración indica hasta qué punto puedes fiarte de la confianza declarada. No mide la exactitud global, la veracidad de las afirmaciones ni la calidad del razonamiento.
- **Related terms:** Softmax, Evaluation (Eval), Precision & Recall, Logits
- **Sources:** [On Calibration of Modern Neural Networks](https://proceedings.mlr.press/v70/guo17a.html)

### Canary Release
- **Category:** Reliability & operations
- **What it actually means:** Una estrategia de despliegue que expone una versión nueva a una porción limitada de tráfico o infraestructura antes de ampliar el despliegue al resto.
- **Why it matters:** Limita el impacto de defectos y te da evidencia en producción antes de que el nuevo modelo, prompt, agente o servicio llegue a todos.
- **In practice:** Enruta un grupo pequeño y definido de usuarios hacia la versión nueva, compara métricas de calidad y operación con el grupo de control, y detén la ampliación o vuelve a la versión anterior si aparecen los fallos previstos.
- **Common confusion:** Una versión canaria limita la exposición; no reemplaza las pruebas previas al despliegue, la aprobación ni la preparación para volver a la versión anterior.
- **Related terms:** Evaluation (Eval), Observability, Rollback, Verification Gate
- **Sources:** [Kubernetes Deployments: Canary Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#canary-deployment)

### Chain of Thought (CoT)
- **Category:** Prompting & context
- **What people say:** Pedirle al modelo que muestre cada paso de su pensamiento.
- **What it actually means:** Razonamiento intermedio usado para descomponer una tarea antes de producir una respuesta. Un prompt puede pedir una justificación visible, mientras que algunos sistemas usan razonamiento interno que no se devuelve al usuario.
- **Why it matters:** La descomposición puede ayudar en tareas multi-paso, pero una justificación fluida no es prueba de que la respuesta sea correcta ni de que el texto represente fielmente el cómputo interno del modelo.
- **In practice:** Pide un plan conciso, verifica el resultado de forma independiente y solicita cálculos o citas verificables en vez de confiar en una transcripción larga de razonamiento.
- **Common confusion:** Una cadena de pensamiento no sustituye a las herramientas, las pruebas ni la verificación externa.
- **Learn it:** [Aprendizaje con pocos ejemplos y cadena de pensamiento](../phases/11-llm-engineering/02-few-shot-cot/)
- **Related terms:** Prompt Engineering, Verification Gate, Evaluation (Eval)

### Checkpoint
- **Category:** Agents & tools
- **What it actually means:** Una instantánea duradera que sirve para reanudar desde un punto conocido. En un flujo de trabajo guarda el estado operativo y las referencias a los artefactos. En el entrenamiento de modelos puede guardar los parámetros, el estado del optimizador, el estado del planificador y la posición dentro del entrenamiento.
- **Why it matters:** Los flujos de trabajo largos y los entrenamientos pueden recuperarse de una interrupción sin repetir trabajo ya completado ni perder un progreso costoso.
- **In practice:** Tras un paso verificado, guarda el parche que aceptó un agente y la evidencia de las pruebas. En un entrenamiento guarda los pesos, el estado del optimizador, los valores aleatorios y la posición en los datos antes de apagar el proceso.
- **Common confusion:** Un punto de control de un flujo de trabajo y uno de entrenamiento persiguen el mismo objetivo de recuperación, pero guardan estado distinto. Ninguno es solo una transcripción ni un archivo de pesos sin los datos necesarios para reanudar.
- **Learn it:** [Cómo guardar un punto de control y reanudar el entrenamiento](../phases/19-capstone-projects/47-checkpoint-save-resume/); [Repository Memory and State](../phases/14-agent-engineering/34-repo-memory-and-state/)
- **Related terms:** Agent State, Durable Execution, Parameter, Optimizer

### Chunked Prefill
- **Category:** Infrastructure & serving
- **What it actually means:** Técnica de servicio que divide el trabajo de prefill de un prompt largo en piezas más pequeñas que se pueden ir incluyendo en turnos de cómputo, de modo que el procesamiento del prompt se intercale con la decodificación de otras solicitudes.
- **Why it matters:** Un prompt largo puede ocupar el acelerador y retrasar generaciones activas, con una latencia de cola mala incluso cuando el rendimiento total parece sano.
- **In practice:** Elige una política de fragmentos a partir de cargas de trabajo medidas, cuenta el costo de planificación y compara la finalización del prefill, la latencia de decodificación y el rendimiento útil con longitudes de prompt mixtas.
- **Common confusion:** El chunked prefill cambia cómo se planifica el cómputo del prompt. No divide el contexto del usuario en fragmentos semánticos independientes ni cambia la ventana de contexto del modelo.
- **Learn it:** [Funcionamiento interno del servicio de inferencia de vLLM](../phases/17-infrastructure-and-production/04-vllm-serving-internals/)
- **Related terms:** Prefill, Decode Phase, Dynamic Batching, Tail Latency
- **Sources:** [Sarathi-Serve](https://arxiv.org/abs/2403.02310)

### Chunking
- **Category:** Retrieval & generation
- **What people say:** Dividir documentos en piezas.
- **What it actually means:** Dividir el material fuente en unidades recuperables antes de indexar. Los límites de cada fragmento, el solapamiento, los metadatos y la estructura del documento determinan si la recuperación devuelve suficiente contexto sin inundar el prompt.
- **Why it matters:** La mejor forma de dividir un documento en fragmentos depende de su estructura, del tipo de consulta, del modelo de embeddings y de los resultados de la evaluación. No existe un número de tokens ni un porcentaje de solapamiento ideal para todos los casos.
- **In practice:** Mantén intactos encabezados y bloques de código, adjunta metadatos de la fuente y luego mide la calidad de recuperación con preguntas reales antes de ajustar el tamaño.
- **Related terms:** RAG (Retrieval-Augmented Generation), Reranker, Grounding

### Circuit Breaker
- **Category:** AI-native development
- **What it actually means:** Un control de fiabilidad que interrumpe temporalmente las llamadas a una dependencia cuando los fallos superan un umbral, y que después comprueba si la dependencia se ha recuperado.
- **Why it matters:** Evita que los fallos repetidos del modelo o de una herramienta consuman latencia, presupuesto y capacidad del resto del sistema.
- **In practice:** Abre el interruptor tras varios tiempos de espera agotados del proveedor, desvía las llamadas a otro destino o devuelve una respuesta controlada, y luego permite una comprobación de salud limitada tras un periodo de enfriamiento.
- **Common confusion:** Un interruptor de circuito reacciona al estado de la dependencia. Un límite de tasa controla el volumen de solicitudes permitido.
- **Related terms:** Retry with Backoff, Rate Limit, Model Router, Backpressure

### CNN (Convolutional Neural Network)
- **Category:** Models & inference
- **What people say:** Una red neuronal para imágenes.
- **What it actually means:** Red neuronal que usa operaciones de convolución (filtros deslizantes sobre la entrada) para detectar patrones locales. Al apilar convoluciones se detectan características cada vez más complejas: bordes, texturas, objetos.
- **Common confusion:** Las convoluciones también funcionan con audio, series temporales y otros datos tipo grilla.
- **Related terms:** Feature, Inductive Bias, Activation Function

### Coding Agent
- **Category:** AI-native development
- **What it actually means:** Un agente especializado en trabajo de software que puede inspeccionar un repositorio, editar archivos, ejecutar herramientas de desarrollo y usar sus resultados para avanzar en una tarea de ingeniería acotada.
- **Why it matters:** Su valor depende del contexto del repositorio, los permisos de las herramientas, los límites de revisión y la verificación, no solo de la calidad del código que genera.
- **In practice:** Dale al agente un tema para resolver, un contrato de alcance, las instrucciones del repositorio y un comando de pruebas; revisa el parche resultante y la evidencia antes de aceptarlo.
- **Common confusion:** Un asistente de código que solo sugiere texto no es necesariamente un agente. El agente actúa a través de herramientas y observa los resultados.
- **Learn it:** [Descubrimiento de habilidades y divulgación progresiva](../phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/)
- **Related terms:** Agent Harness, Repository Map, Patch, Scope Contract, Reviewer Agent

### Compensating Action
- **Category:** Agents & tools
- **What it actually means:** Una operación deliberada que deshace, en su significado de negocio, un efecto ya producido cuando la operación original no se puede revertir de forma atómica.
- **Why it matters:** Los flujos de trabajo de agentes de varios pasos cruzan bases de datos y servicios externos, donde un fallo posterior no puede deshacer escrituras anteriores en una sola transacción.
- **In practice:** Si un flujo de reservas cobra una tarjeta pero la reserva falla, emite un reembolso registrado y conserva ambos eventos en lugar de borrar el historial.
- **Common confusion:** La compensación es una nueva acción de negocio, no un viaje en el tiempo. Puede fallar y por eso necesita idempotencia, monitoreo y escalamiento.
- **Related terms:** Durable Execution, Idempotency, Checkpoint, Approval Gate
- **Sources:** [Sagas](https://dl.acm.org/doi/10.1145/38713.38742)

### Content Provenance
- **Category:** Security & governance
- **What it actually means:** Información verificable sobre el origen y el historial de edición de un medio u otro contenido digital, incluidas las personas, herramientas, transformaciones y declaraciones asociadas a él.
- **Why it matters:** Los sistemas generativos hacen difícil inferir el origen solo por el aspecto, así que tanto quien consume como las plataformas necesitan evidencia que se pueda revisar sobre cómo se produjo el contenido.
- **In practice:** Vincula las declaraciones de procedencia al contenido, fírmalas con identidades controladas, conserva el historial de transformaciones y muestra claramente cuándo falta evidencia o no se puede verificar.
- **Common confusion:** La procedencia puede establecer quién afirmó un historial y si el registro fue alterado. No prueba que el evento representado sea verdadero ni que el contenido sea inofensivo.
- **Learn it:** [Marcas de agua, SynthID, Stable Signature y C2PA](../phases/18-ethics-safety-alignment/23-watermarking-synthid-stable-signature-c2pa/)
- **Related terms:** Data Provenance, Provenance Attestation, Audit Log, Grounding
- **Sources:** [C2PA Technical Specification](https://c2pa.org/specifications/specifications/2.2/specs/C2PA_Specification.html)

### Context Compression
- **Category:** Prompting & context
- **What it actually means:** Reducir la huella de tokens del material fuente intentando preservar la información requerida para una decisión posterior del modelo.
- **Why it matters:** La compresión puede hacer que tareas largas entren en presupuesto, pero cada detalle omitido crea el riesgo de que el modelo pierda evidencia, restricciones o estado sin resolver.
- **In practice:** Conserva sin cambios los hechos autoritativos y los identificadores textuales, resume el historial redundante, adjunta referencias a las fuentes y prueba el contexto comprimido en tareas representativas.
- **Common confusion:** La compresión es con pérdida salvo que retenga el original completo. Un resumen más corto no es automáticamente un contexto equivalente.
- **Related terms:** Token Budget, Context Engineering, Progressive Disclosure, Handoff
- **Sources:** [LLMLingua](https://arxiv.org/abs/2310.05736)

### Context Engineering
- **Category:** Prompting & context
- **What it actually means:** Diseñar todo el entorno de información que recibe un modelo en cada paso: instrucciones, archivos seleccionados, evidencia recuperada, resultados de herramientas, ejemplos, estado y restricciones de salida.
- **Why it matters:** El rendimiento del modelo falla a menudo porque la evidencia relevante falta, está desactualizada, está mal ordenada o queda sepultada por el ruido.
- **In practice:** Construye un paquete de tarea compacto con el objetivo, las reglas del repositorio, las interfaces relevantes, la salida reciente de las herramientas y las decisiones sin resolver, y actualízalo conforme cambia el estado.
- **Common confusion:** La ingeniería de prompts se centra en redactar instrucciones. La ingeniería de contexto también decide qué evidencia y qué estado entran en el contexto de trabajo del modelo.
- **Learn it:** [Ingeniería de contexto](../phases/11-llm-engineering/05-context-engineering/)
- **Related terms:** Context Window, Progressive Disclosure, Agent State, Repository Map

### Context Window
- **Category:** Prompting & context
- **What people say:** Cuánto recuerda el modelo.
- **What it actually means:** La capacidad máxima de tokens disponible para una inferencia del modelo bajo un contrato concreto de modelo y API. Esa capacidad puede incluir instrucciones de sistema, mensajes, contenido recuperado, intercambios con herramientas y salida generada, con su propio cómputo según el proveedor y sus límites de salida.
- **Why it matters:** El historial de conversación solo está disponible cuando la aplicación lo envía o lo reconstruye. Una ventana grande no garantiza que el modelo use de forma fiable cada detalle incluido.
- **Common confusion:** El contexto es la entrada temporal de una inferencia. La memoria duradera se guarda fuera del modelo y se vuelve a seleccionar para contextos posteriores.
- **Learn it:** [Ingeniería de contexto](../phases/11-llm-engineering/05-context-engineering/)
- **Related terms:** Token Budget, Context Engineering, Prompt Cache, Agent State

### Continuous Batching
- **Category:** Infrastructure & serving
- **What it actually means:** Estrategia de inferencia que permite añadir o retirar solicitudes de generación entre iteraciones, sin esperar a que terminen todas las solicitudes de un lote fijo.
- **Why it matters:** Las respuestas tienen longitudes distintas. Al renovar el lote entre iteraciones, los aceleradores pueden seguir trabajando sin que las solicitudes breves tengan que esperar a la más larga.
- **In practice:** Admite nuevas solicitudes cuando haya capacidad y mide la latencia de cada una. Limita la entrada de solicitudes cuando se llene el lote activo o se agote la memoria asignada a la caché KV.
- **Common confusion:** La formación continua de lotes organiza las solicitudes durante la inferencia. No es una técnica de acumulación de gradientes ni determina el tamaño de los lotes de entrenamiento.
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
- **What it actually means:** El costo total del sistema dividido entre el número de tareas que cumplen un criterio de éxito definido, contando los reintentos, las ejecuciones fallidas, el uso de herramientas y el costo adicional de la evaluación.
- **Why it matters:** Una llamada de modelo barata puede dar lugar a un flujo de trabajo caro si falla con frecuencia o exige correcciones humanas repetidas.
- **In practice:** Mide los cargos del proveedor y el costo de infraestructura a lo largo de 100 tareas de repositorio, y divídelo entre las que terminan con parches que pasan las pruebas y la revisión.
- **Common confusion:** El coste por token mide uso. El coste por tarea exitosa mide resultados útiles.
- **Related terms:** Evaluation (Eval), Retry with Backoff, Model Router, Verification Gate

### Cross-Attention
- **Category:** Multimodal systems
- **What it actually means:** Mecanismo de atención en el que las consultas proceden de una secuencia o representación, y las claves y los valores, de otra.
- **Why it matters:** Permite que el modelo aprenda a extraer información de una representación para enriquecer otra. Por ejemplo, al procesar un token de texto, puede consultar características de una imagen.
- **In practice:** Indica de dónde proceden las consultas, las claves y los valores. Usa máscaras para excluir posiciones ausentes o inválidas y comprueba cómo cambia el rendimiento al retirar una modalidad.
- **Common confusion:** La atención cruzada también puede conectar dos secuencias de texto. No exige que las modalidades sean distintas. En la autoatención, las consultas, las claves y los valores proceden de la misma representación.
- **Related terms:** Attention, Self-Attention, Vision-Language Model (VLM), Multimodal Fusion
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

### Cross-Entropy
- **Category:** Math & training
- **What people say:** La pérdida de clasificación.
- **What it actually means:** Una pérdida basada en la probabilidad negativa asignada al resultado objetivo, expresada en escala logarítmica. En el entrenamiento de predicción del siguiente token, penaliza al modelo cuando asigna poca probabilidad al siguiente token observado.
- **Common confusion:** La perplejidad es la media de la entropía cruzada solo tras exponenciarla, y únicamente cuando el promedio y la base del logaritmo se definen de forma coherente.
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
- **Why it matters:** Un pipeline de IA no puede aplicar controles proporcionados si los documentos fuente, los prompts, las trazas y los artefactos generados se tratan como igual de sensibles.
- **In practice:** Clasifica los datos al recibirlos, propaga la etiqueta a los artefactos derivados, restringe las herramientas y los destinos según su clase, y define cómo cambian las etiquetas tras una transformación o agregación.
- **Common confusion:** La clasificación de datos describe requisitos de protección. No es lo mismo que una tarea de clasificación de machine learning ni una afirmación de que los datos son precisos.
- **Related terms:** Data Minimization, Trust Boundary, Least Privilege, Audit Log
- **Sources:** [NIST SP 1800-39 Initial Public Draft: Data Classification Practices](https://www.nccoe.nist.gov/sites/default/files/2026-02/nist-sp-1800-39-ipd.pdf); [NIST FIPS 199: Federal Information and Information System Categorization](https://csrc.nist.gov/pubs/fips/199/final)

### Data Deduplication
- **Category:** Data & representations
- **What it actually means:** Detectar y eliminar ejemplos duplicados exactos y aproximados dentro o entre datasets.
- **Why it matters:** La repetición puede distorsionar la distribución de entrenamiento, aumentar la memorización, filtrar material de prueba y hacer que la evaluación parezca mejor de lo que es.
- **In practice:** Normaliza el contenido, usa hashes exactos y métodos de similitud, revisa clusters borderline y registra qué versión y regla eliminó cada ejemplo.
- **Common confusion:** La deduplicación no es limpieza de datos ordinaria. Dos registros distintos pueden compartir texto legítimamente, y dos paráfrasis pueden llevar la misma información filtrada.
- **Related terms:** Data Provenance, Benchmark Contamination, Dataset Split, Overfitting
- **Sources:** [Deduplicating Training Data Makes Language Models Better](https://arxiv.org/abs/2107.06499)

### Data Exfiltration
- **Category:** Security & governance
- **What it actually means:** Transferencia no autorizada de datos protegidos desde un sistema o zona de confianza hacia una persona, herramienta, servicio o ubicación de almacenamiento que no tiene permiso para recibirlos.
- **Why it matters:** Un agente puede exponer secretos a través de texto generado, argumentos de herramientas, URL, registros o efectos secundarios, incluso cuando el almacén de datos original permanece intacto.
- **In practice:** Minimiza los datos legibles, usa listas de destinos permitidos, inspecciona las llamadas salientes a herramientas, tacha los campos sensibles y alerta sobre transferencias inusuales entre límites de confianza.
- **Common confusion:** La exfiltración es sobre movimiento o divulgación no autorizada. La recuperación ordinaria de datos por un componente autorizado no es exfiltración, aunque un uso posterior pueda llegar a serlo.
- **Learn it:** [EchoLeak y vulnerabilidades de IA con identificadores CVE](../phases/18-ethics-safety-alignment/25-echoleak-cves-for-ai/)
- **Related terms:** Trust Boundary, Least Privilege, Indirect Prompt Injection, Audit Log
- **Sources:** [NIST SP 800-53 Rev. 5: AC-4 Information Flow Enforcement](https://csrc.nist.gov/files/pubs/sp/800/53/r5/upd1/final/docs/sp800-53r5-controls.xlsx)

### Data Leakage
- **Category:** Data & representations
- **What it actually means:** Uso no intencional, durante el entrenamiento o la construcción de características, de información que no estaría disponible en el momento real de la predicción o que pertenece a un límite de evaluación reservado.
- **Why it matters:** La fuga produce métricas optimistas que se desploman cuando el sistema se enfrenta a entradas realmente no vistas.
- **In practice:** Divide los datos antes de ajustar los preprocesadores, mantén la información futura fuera de las características históricas y aísla las etiquetas de prueba y las respuestas de referencia de los prompts y de los bucles de ajuste.
- **Common confusion:** La fuga no se limita a filas duplicadas. Las estadísticas de normalización global, las marcas de tiempo, las características derivadas del objetivo y las ediciones repetidas de prompts guiadas por las pruebas también pueden filtrar información.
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
- **Why it matters:** Cada campo innecesario que llega a un prompt, una traza, una caché o una llamada a una herramienta aumenta la exposición de privacidad y el posible impacto de un mal uso o de una filtración.
- **In practice:** Define los campos requeridos antes de recolectar, redacta o agrega en el límite más temprano, fija límites de retención y verifica que el contexto opcional mejora un resultado de tarea medido antes de conservarlo.
- **Common confusion:** Minimizar no significa no guardar datos. Significa poder justificar cada elemento de datos, uso, receptor y período de retención contra el propósito declarado.
- **Related terms:** Purpose Limitation, Data Classification, Least Privilege, Context Engineering
- **Sources:** [General Data Protection Regulation, Article 5(1)(c)](https://eur-lex.europa.eu/eli/reg/2016/679/oj)

### Data Provenance
- **Category:** Data & representations
- **What it actually means:** Información trazable sobre dónde originó los datos, quién o qué los transformó, qué versiones se usaron y cómo los artefactos derivados se relacionan con sus fuentes.
- **Why it matters:** Necesitas procedencia para reproducir resultados, honrar restricciones de uso, investigar contaminación y eliminar datos afectados cuando una fuente cambia.
- **In practice:** Asigna versiones inmutables del conjunto de datos, registra los trabajos de transformación y los identificadores de fuente, y propaga los metadatos de linaje a los embeddings, a los casos de evaluación y a los artefactos de modelo.
- **Common confusion:** Una URL de fuente es solo una pieza de la procedencia; no describe el momento de recolección, la licencia, el filtering, la transformación ni el uso posterior.
- **Related terms:** Dataset Split, Data Deduplication, Provenance Attestation, Grounding
- **Sources:** [W3C PROV Overview](https://www.w3.org/TR/prov-overview/)

### Dataset Split
- **Category:** Data & representations
- **What it actually means:** Una partición documentada de los ejemplos en subconjuntos separados para el ajuste, las decisiones de desarrollo y la evaluación final.
- **Why it matters:** La separación evita que la evidencia usada para elegir un sistema sirva también como prueba independiente de que el sistema elegido generaliza.
- **In practice:** Divide por la unidad real de despliegue, como el usuario, el repositorio, la organización o el tiempo, en lugar de dividir aleatoriamente filas correlacionadas.
- **Common confusion:** Una división aleatoria no es automáticamente independiente. Los duplicados aproximados, las observaciones futuras o los registros de una misma entidad pueden cruzar el límite.
- **Related terms:** Eval Set, Overfitting, Data Leakage, Distribution Shift
- **Sources:** [Datasheets for Datasets](https://cacm.acm.org/research/datasheets-for-datasets/)

### Datasheet for Datasets
- **Category:** Security & governance
- **What it actually means:** Documentación estructurada de la motivación, la composición, el proceso de recolección, el preprocesamiento, los usos, la distribución, el mantenimiento y las limitaciones conocidas de un conjunto de datos.
- **Why it matters:** Un conjunto de datos no es seguro ni adecuado solo porque esté disponible. Quienes construyen sistemas encima necesitan evidencia sobre cómo se creó y dónde fallan sus supuestos.
- **In practice:** Publica la ficha junto con un conjunto de datos versionado, identifica quién puede responder preguntas, registra las poblaciones excluidas y las transformaciones, y actualiza el documento cuando el conjunto de datos cambia.
- **Common confusion:** Un datasheet documenta evidencia y uso previsto. No es una licencia, una garantía de calidad ni un sustituto de la evaluación específica del despliegue.
- **Learn it:** [Fichas de modelos, sistemas y conjuntos de datos](../phases/18-ethics-safety-alignment/26-model-system-dataset-cards/)
- **Related terms:** Data Lineage, Data Provenance, Model Card, Dataset Split
- **Sources:** [Datasheets for Datasets](https://arxiv.org/abs/1803.09010)

### Deadline Propagation
- **Category:** Reliability & operations
- **What it actually means:** Pasar a las llamadas posteriores el presupuesto de tiempo que queda disponible, de forma que cada dependencia sepa durante cuánto tiempo más la solicitud original aún puede esperar de forma útil.
- **Why it matters:** Los tiempos de espera independientes pueden superar el plazo del usuario y dejar trabajo abandonado que sigue consumiendo capacidad cuando el resultado ya no sirve.
- **In practice:** Fija un plazo para la solicitud en la entrada, resta el tiempo transcurrido en cada llamada posterior, cancela el trabajo vencido y registra qué límite agotó el presupuesto.
- **Common confusion:** Un plazo es un límite absoluto o el tiempo restante hasta su vencimiento. Un retraso de reintento controla cuándo empieza otro intento y debe caber dentro de ese mismo presupuesto.
- **Related terms:** Retry with Backoff, Retry Budget, Tail Latency, Service Level Objective (SLO)
- **Sources:** [gRPC Deadlines](https://grpc.io/docs/guides/deadlines/)

### Decode Phase
- **Category:** Infrastructure & serving
- **What it actually means:** La etapa iterativa de la inferencia autoregresiva que genera tokens nuevos paso a paso después de que se ha procesado el prefijo de entrada.
- **Why it matters:** El trabajo de decodificación tiene un comportamiento de cómputo, memoria y planificación distinto del de prefill, así que una cifra agregada de latencia puede esconder el cuello de botella real del servicio.
- **In practice:** Mide por separado la latencia entre tokens y el rendimiento de salida, contabiliza la ocupación de la caché KV y prueba cargas de trabajo mixtas en las que decodificaciones activas comparten capacidad con prefills nuevos.
- **Common confusion:** La fase de decodificación no es el componente decoder de un modelo encoder-decoder. Nombra la etapa de generación en tiempo de ejecución.
- **Learn it:** [Procesamiento inicial y decodificación por separado](../phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/)
- **Related terms:** Prefill, Autoregressive, KV Cache, Time per Output Token (TPOT)
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### Decoder
- **Category:** Models & inference
- **What people say:** El lado de salida de un modelo.
- **What it actually means:** Un componente que mapea una representación hacia una salida. En un transformer encoder-decoder, el decoder usa self-attention enmascarada y cross-attention para generar salidas. Los modelos de lenguaje decoder-only en cambio generan desde un único stack causal.
- **Related terms:** Encoder, Transformer, Autoregressive

### Decoding Strategy
- **Category:** Models & inference
- **What it actually means:** El algoritmo que convierte la secuencia de puntuaciones del siguiente token de un modelo en tokens seleccionados y una salida completa.
- **Why it matters:** La selección codiciosa, el muestreo, el truncamiento y la búsqueda pueden producir calidad, diversidad, latencia y repetibilidad distintas a partir de los mismos logits.
- **In practice:** Define los ajustes de decodificación de la tarea, las reglas de parada y el comportamiento de la semilla en la configuración de evaluación, de forma que los resultados se puedan comparar de manera justa.
- **Common confusion:** La decodificación cambia cómo se seleccionan las salidas; no cambia los parámetros entrenados del modelo ni añade conocimiento.
- **Related terms:** Autoregressive, Temperature, Top-k Sampling, Nucleus Sampling (Top-p)
- **Sources:** [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)

### Defense in Depth
- **Category:** Security & governance
- **What it actually means:** Usar controles preventivos, de detección y correctivos independientes en varios límites del sistema, de forma que un control que falle no determine el resultado.
- **Why it matters:** Los sistemas de IA combinan modelos probabilísticos, contenido no confiable, herramientas y servicios externos, así que cualquier filtro o prompt aislado es un límite de seguridad insuficiente.
- **In practice:** Combina controles sobre las instrucciones con permisos estrechos, aislamiento, validación de esquemas, aprobación para acciones con consecuencias, monitoreo y una vía de recuperación probada.
- **Common confusion:** Más controles no son automáticamente mejores. Las capas deben cubrir modos de fallo distintos y seguir siendo comprobables, en lugar de repetir el mismo supuesto.
- **Related terms:** Guardrails, Sandbox, Least Privilege, Trust Boundary
- **Sources:** [NIST Glossary: Defense in Depth](https://csrc.nist.gov/glossary/term/defense_in_depth)

### Delegation
- **Category:** Agents & tools
- **What it actually means:** Asignar una subtarea acotada a otra persona o agente junto con el contexto, la autoridad, el contrato de salida y las condiciones de retorno necesarios.
- **Why it matters:** La delegación explícita habilita la especialización y el trabajo en paralelo sin perder la propiedad de la tarea, el alcance ni la capacidad de integrar los resultados.
- **In practice:** Dale a un agente revisor los archivos exactos, la rúbrica, la evidencia y el plazo, y exígele que devuelva hallazgos en lugar de modificar en silencio el artefacto principal.
- **Common confusion:** Enviar un mensaje vago a otro agente no es una delegación fiable. Quien recibe la tarea necesita un contrato de alcance y un traspaso de vuelta bien definido.
- **Related terms:** Scope Contract, Handoff, Reviewer Agent, Orchestration
- **Sources:** [Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

### Dense Retrieval
- **Category:** Retrieval & generation
- **What it actually means:** Primera etapa de búsqueda en la que se representan la consulta y los posibles resultados mediante vectores. Una función de similitud determina en qué orden se presentan los resultados.
- **Why it matters:** Puede recuperar paráfrasis y coincidencias semánticas que comparten pocas palabras exactas, complementando métodos léxicos como BM25.
- **In practice:** Entrena o selecciona un modelo de embeddings para el dominio, indexa los vectores candidatos y evalúa la exhaustividad de la recuperación (recall) antes de conectar los resultados con la generación.
- **Common confusion:** La recuperación densa busca en toda la colección. Un modelo de reordenación (reranker) vuelve a puntuar un conjunto más pequeño de resultados ya recuperados.
- **Related terms:** Embedding, Semantic Search, BM25, Hybrid Retrieval
- **Sources:** [Dense Passage Retrieval](https://aclanthology.org/2020.emnlp-main.550/)

### Diffusion Model
- **Category:** Models & inference
- **What people say:** Un modelo que genera imágenes desde ruido.
- **What it actually means:** Un modelo generativo entrenado en torno a un proceso progresivo de añadir ruido y a un proceso inverso aprendido. El muestreo suele partir del ruido y aplicar pasos repetidos de eliminación de ruido, a veces en un espacio latente aprendido.
- **Common confusion:** La difusión es un marco generativo general, no una técnica exclusiva de imágenes.
- **Related terms:** Latent Space, VAE (Variational Autoencoder), Inference

### Disaggregated Serving
- **Category:** Infrastructure & serving
- **What it actually means:** Una arquitectura de servicio que ejecuta el trabajo de prefill y de decodificación en grupos de procesos aprovisionados por separado e intercambia entre ellos el estado de atención que se necesita.
- **Why it matters:** El prefill y la decodificación exigen cosas distintas al hardware, así que grupos independientes pueden dimensionarse y planificarse según sus propios cuellos de botella en lugar de competir en una misma cola.
- **In practice:** Mide el costo de transferir estado, dirige las solicitudes a versiones de modelo compatibles, escala cada grupo según su propia señal de demanda y prueba la recuperación ante fallos entre fases.
- **Common confusion:** La separación de etapas separa etapas del tiempo de ejecución. No fracciona un modelo en fragmentos de tensor o de pipeline dentro de una misma etapa.
- **Learn it:** [Procesamiento inicial y decodificación por separado](../phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/)
- **Related terms:** Prefill, Decode Phase, Model Serving, Goodput
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### Distribution Shift
- **Category:** Evaluation & safety
- **What it actually means:** Una diferencia entre la distribución de datos usada para construir o evaluar un sistema y la distribución que este encuentra tras el despliegue.
- **Why it matters:** Un modelo puede superar las pruebas reservadas y fallar igualmente cuando cambian los usuarios, las tareas, el lenguaje, las herramientas o las condiciones operativas.
- **In practice:** Define los segmentos de despliegue esperados, vigila el rendimiento y las características de entrada de cada segmento, y añade los fallos nuevos a un conjunto de evaluación versionado.
- **Common confusion:** Un cambio de distribución no implica siempre degradación del modelo. El modelo puede seguir igual mientras cambia su entorno o la población de usuarios.
- **Related terms:** Dataset Split, Eval Set, Overfitting, Model Card
- **Sources:** [WILDS](https://proceedings.mlr.press/v139/koh21a.html)

### DPO (Direct Preference Optimization)
- **Category:** Math & training
- **What people say:** Entrenamiento por preferencias sin una etapa separada de reward model.
- **What it actually means:** Un objetivo de optimización de preferencias que entrena directamente una política a partir de pares de respuestas preferidas y rechazadas, tomando como referencia otra política. Evita ejecutar un modelo de recompensa explícito y un bucle de aprendizaje por refuerzo durante esta etapa.
- **Common confusion:** DPO sigue dependiendo de la calidad y cobertura de los datos de preferencias y no elimina el riesgo de evaluación ni de alineación.
- **Learn it:** [Optimización directa de preferencias](../phases/10-llms-from-scratch/08-dpo/)
- **Sources:** [Direct Preference Optimization paper](https://arxiv.org/abs/2305.18290)
- **Related terms:** RLHF (Reinforcement Learning from Human Feedback), SFT (Supervised Fine-Tuning), Alignment

### Dropout
- **Category:** Math & training
- **What people say:** Apagar activaciones al azar.
- **What it actually means:** Durante el entrenamiento, fijar al azar una fracción de las activaciones a cero anima a la red a no depender de un único camino de activación. Normalmente se desactiva en la inferencia estándar, aunque el abandono aleatorio de Monte Carlo lo mantiene activo a propósito para estimar la incertidumbre.
- **Related terms:** Overfitting, Weight Decay, Activation Function

### Durable Execution
- **Category:** Agents & tools
- **What it actually means:** Ejecutar un flujo de trabajo de forma que su estado y sus pasos completados sobrevivan a caídas del proceso, reinicios o esperas largas sin repetir efectos ya confirmados.
- **Why it matters:** Las tareas de un agente suponen a menudo llamadas a modelos, herramientas, aprobaciones y sistemas externos. Un proceso efímero no debería ser el único registro del progreso.
- **In practice:** Persiste cada transición del flujo de trabajo, usa claves de idempotencia para las escrituras externas y reanuda desde el último punto de control cuando un proceso se reinicia.
- **Common confusion:** La ejecución durable no hace segura cada operación automáticamente. Los efectos laterales aún necesitan reglas de idempotencia y compensación.
- **Related terms:** Checkpoint, Agent State, Idempotency, Approval Gate

### Dynamic Batching
- **Category:** Infrastructure & serving
- **What it actually means:** Estrategia que agrupa las solicitudes de inferencia que esperan en la cola. Tiene en cuenta la compatibilidad de las dimensiones de entrada, el tamaño máximo del lote, la prioridad y el tiempo de espera permitido.
- **Why it matters:** Agrupar solicitudes puede aprovechar mejor el hardware, pero esperar a que se complete un lote puede aumentar la latencia si llegan pocas solicitudes o si son muy distintas entre sí.
- **In practice:** Usa las mediciones de latencia para fijar el tiempo máximo de espera y el tamaño de los lotes. Separa las solicitudes con dimensiones incompatibles y compara el volumen procesado por segundo con la latencia de cola bajo ritmos de llegada realistas.
- **Common confusion:** La agrupación dinámica forma lotes con las solicitudes en espera. La agrupación continua permite cambiar qué solicitudes integran el lote mientras la generación autorregresiva ya está en marcha.
- **Learn it:** [Funcionamiento interno del servicio de inferencia de vLLM](../phases/17-infrastructure-and-production/04-vllm-serving-internals/)
- **Related terms:** Admission Control, Continuous Batching, Saturation, Tail Latency
- **Sources:** [NVIDIA Triton: Models and Schedulers](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/model_configuration.html#scheduling-and-batching)

## E

### Early Fusion
- **Category:** Multimodal systems
- **What it actually means:** Combinar representaciones sin procesar o de bajo nivel de varias modalidades antes de que ocurra la mayor parte del modelado propio de la tarea.
- **Why it matters:** La interacción temprana puede revelar relaciones entre modalidades de grano fino, pero también exige representaciones compatibles y un manejo cuidadoso de la alineación y de las entradas ausentes.
- **In practice:** Convierte cada modalidad en una representación declarada de tokens o características, conserva los marcadores de fuente y posición, fusiónalos antes del backbone compartido y compáralos con referencias de una sola modalidad y de fusión tardía.
- **Common confusion:** La fusión temprana describe dónde se combinan los flujos en la arquitectura. No garantiza que el modelo aprenda una alineación útil entre ellos.
- **Learn it:** [Tokens de fusión temprana de Chameleon](../phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/)
- **Related terms:** Late Fusion, Multimodal Fusion, Modality Alignment, Token
- **Sources:** [Chameleon: Mixed-Modal Early-Fusion Foundation Models](https://arxiv.org/abs/2405.09818); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Eigenvalue
- **Category:** Math & training
- **What people say:** Una propiedad de matrices usada en PCA.
- **What it actually means:** Un escalar que describe cómo una transformación lineal escala a su autovector correspondiente sin cambiar su dirección, siempre que no sea el vector nulo. En el ACP con la matriz de covarianza, los autovalores más grandes corresponden a las direcciones con más varianza.
- **Related terms:** Tensor, Feature, Latent Space

### Embedding
- **Category:** Data & representations
- **What people say:** Un vector que representa significado.
- **What it actually means:** Un mapeo aprendido de elementos discretos (palabras, imágenes, usuarios) a vectores densos en un espacio continuo, donde los elementos similares quedan cerca unos de otros.
- **Common confusion:** La similitud depende del modelo, del objetivo de entrenamiento y de la métrica. La distancia en un espacio de embedding no transfiere a otro.
- **Why it's called that:** Los elementos se colocan, o se incrustan, en un espacio de representación geométrico.
- **Learn it:** [Embeddings](../phases/11-llm-engineering/04-embeddings/)
- **Related terms:** Cosine Similarity, Semantic Search, Vector Database

### Encoder
- **Category:** Models & inference
- **What people say:** El lado de entrada de un modelo.
- **What it actually means:** Un componente que transforma la entrada en una representación. Un encoder de transformer usa normalmente autoatención no causal, sujeta a las máscaras que haya, de forma que cada posición pueda incorporar contexto de toda la entrada.
- **Common confusion:** Los modelos encoder-only pueden producir salidas a través de cabezas de tarea, aunque normalmente no se usan para generación de texto autorregresiva.
- **Related terms:** Decoder, Transformer, Embedding

### Epoch
- **Category:** Math & training
- **What people say:** Un pase por los datos de entrenamiento.
- **What it actually means:** Un recorrido completo por el conjunto de datos de entrenamiento definido. En entrenamiento distribuido o con muestreo, la implementación exacta de una época depende del cargador de datos y de la política de muestreo.
- **Common confusion:** Más épocas no garantizan mejor generalización; evalúa sobre datos reservados.
- **Related terms:** Batch Size, Overfitting, Eval Set

### Error Budget
- **Category:** Reliability & operations
- **What it actually means:** La cantidad de servicio fallido que se puede permitir un objetivo de nivel de servicio a lo largo de su ventana de medición antes de incumplir el objetivo.
- **Why it matters:** Da al trabajo de fiabilidad y de producto un límite compartido para decidir: los equipos pueden gastar el presupuesto restante en cambios mientras reducen el riesgo cuando el fallo visible para el usuario lo consume.
- **In practice:** Deriva el presupuesto a partir del objetivo de nivel de servicio, rastrea su consumo por causa y segmento de usuario, define acciones de despliegue antes de agotarlo y evita reiniciar la contabilidad tras un incidente.
- **Common confusion:** Un presupuesto de error no es una cuota para causar incidentes. Es una política operativa derivada de un objetivo de fiabilidad de cara al usuario.
- **Related terms:** Service Level Objective (SLO), Service Level Indicator (SLI), Availability, Incident Response
- **Sources:** [Google SRE Workbook: Error Budget Policy](https://sre.google/workbook/error-budget-policy/)

### Eval Set
- **Category:** Evaluation & safety
- **Aliases:** Evaluation set
- **What it actually means:** Una colección versionada de entradas, propiedades esperadas, reglas de puntuación y metadatos que sirve para medir un sistema de IA frente a una capacidad o un riesgo definidos.
- **Why it matters:** Un conjunto repetible convierte las afirmaciones vagas de calidad en evidencia comparable y detecta regresiones después de que cambian los prompts, los modelos, las herramientas o la recuperación.
- **In practice:** Mantén preguntas representativas de soporte, instrucciones adversarias, citas esperadas y etiquetas de fallo en un conjunto de datos revisado, separado de los ejemplos de desarrollo.
- **Common confusion:** Una evaluación de desarrollo guía la iteración, una prueba final reservada estima el rendimiento tras fijar las decisiones y un benchmark estandarizado apoya la comparación bajo un protocolo compartido. Ajustar repetidamente contra cualquier conjunto reservado filtra información de la prueba e infla los resultados.
- **Learn it:** [Desarrollo de agentes guiado por evaluaciones](../phases/14-agent-engineering/30-eval-driven-agent-development/)
- **Related terms:** Evaluation (Eval), Regression Test, LLM-as-a-Judge, Verification Gate

### Evaluation (Eval)
- **Category:** Evaluation & safety
- **Aliases:** Eval
- **What it actually means:** Un proceso definido para medir el comportamiento de un modelo o sistema en tareas representativas con criterios de éxito explícitos, datos, puntuadores y procedimientos de revisión.
- **Why it matters:** No puedes mejorar la fiabilidad si el éxito es solo una impresión subjetiva de unas pocas demostraciones.
- **In practice:** Ejecuta los mismos escenarios de soporte al cliente antes y después de cambiar la recuperación, puntúa la corrección y el respaldo en las citas e inspecciona los fallos por categoría.
- **Common confusion:** Una puntuación de benchmark es un resultado de evaluación, no una descripción completa de la calidad en producción.
- **Learn it:** [Evaluación de LLM](../phases/11-llm-engineering/10-evaluation/)
- **Related terms:** Eval Set, LLM-as-a-Judge, Cost per Successful Task, Regression Test

### Exact Match (EM)
- **Category:** Evaluation & safety
- **What it actually means:** Una métrica que da una salida por correcta solo cuando su representación normalizada coincide exactamente con una respuesta de referencia aceptada.
- **Why it matters:** Es determinista y fácil de auditar en tareas con una respuesta canónica, pero no da crédito parcial.
- **In practice:** Define la normalización y todas las referencias aceptadas antes de evaluar, y después combina la coincidencia exacta con comprobaciones propias de la tarea cuando varias salidas pueden ser válidas.
- **Common confusion:** Una puntuación baja de coincidencia exacta puede reflejar diferencias de formato inofensivas, mientras que una cadena idéntica puede seguir sin respaldo o ser insegura en contexto.
- **Related terms:** ROUGE, Eval Set, Structured Output, Pass@k
- **Sources:** [SQuAD](https://aclanthology.org/D16-1264/)

### Expert Parallelism
- **Category:** Infrastructure & serving
- **What it actually means:** Distribuir subredes de mezcla de expertos entre dispositivos y dirigir las activaciones de cada token hacia los dispositivos que alojan sus expertos seleccionados.
- **Why it matters:** Los expertos dispersos aumentan la capacidad del modelo sin ejecutar todos los expertos para cada token, pero el enrutamiento introduce restricciones de comunicación, de balance de carga y de colocación.
- **In practice:** Mide la distribución de tokens por experto, aprovisiona ancho de banda de comunicación, limita o reparte el desborde a propósito y prueba la calidad cuando el tráfico genera una demanda desigual entre expertos.
- **Common confusion:** El paralelismo de expertos reparte los expertos que selecciona un enrutador. El paralelismo de tensores reparte las operaciones de tensor dentro de las capas.
- **Learn it:** [Mezcla de expertos](../phases/07-transformers-deep-dive/11-mixture-of-experts/)
- **Related terms:** MoE (Mixture of Experts), Tensor Parallelism, Pipeline Parallelism, Model Serving
- **Sources:** [GShard](https://arxiv.org/abs/2006.16668)

## F

### Feature
- **Category:** Data & representations
- **What people say:** Una columna en un dataset.
- **What it actually means:** Una propiedad medible de los datos por separado. En el aprendizaje automático clásico, creas las características a mano. En el aprendizaje profundo, la red las aprende automáticamente a partir de datos sin procesar.
- **Common confusion:** Una columna almacenada puede contener varias características útiles, y una representación aprendida puede contener características que no tienen una etiqueta humana simple.
- **Related terms:** Embedding, Latent Space, Inductive Bias

### Few-Shot
- **Category:** Prompting & context
- **What people say:** Dale al modelo unos ejemplos en el prompt.
- **What it actually means:** In-context learning que incluye un conjunto pequeño de demostraciones antes de la entrada objetivo, de forma que el modelo pueda inferir la tarea, el formato o el límite de decisión deseado.
- **Why it matters:** La calidad y la cobertura de los ejemplos importan más que cualquier número universal de ejemplos. Las demostraciones pobres o contradictorias pueden reducir la fiabilidad.
- **Related terms:** Zero-Shot, In-Context Learning, Prompt Engineering, Context Window

### Fine-tuning
- **Category:** Math & training
- **What people say:** Entrenar un modelo con tus datos.
- **What it actually means:** Continuar el entrenamiento desde unos parámetros preentrenados sobre un conjunto de datos o un objetivo más acotado. Según el método, puedes actualizar todos los parámetros, algunos seleccionados o parámetros de adaptador añadidos.
- **Why it matters:** El ajuste fino puede adaptar el comportamiento, el estilo, el formato o el rendimiento de una tarea, pero no reemplaza de forma fiable a la recuperación cuando los hechos deben estar al día o ser trazables.
- **Common confusion:** El ajuste fino puede influir en el conocimiento codificado, pero no añade registros sin más a una base de datos que se pueda consultar dentro del modelo.
- **Learn it:** [Ajuste fino y LoRA](../phases/11-llm-engineering/08-fine-tuning-lora/)
- **Related terms:** SFT (Supervised Fine-Tuning), LoRA (Low-Rank Adaptation), QLoRA, RAG (Retrieval-Augmented Generation)

### Flaky Test
- **Category:** AI-native development
- **What it actually means:** Una prueba que puede pasar y fallar entre ejecuciones equivalentes sin un cambio relevante en el código ni en el entorno de pruebas previsto.
- **Why it matters:** La inestabilidad debilita los controles de verificación y puede enseñar a personas o agentes a ignorar fallos reales o a reintentar hasta obtener un falso aprobado.
- **In practice:** Conserva la semilla y el entorno que fallan, aíslalo temporalmente con un responsable y un plazo, y después corrige las dependencias de tiempo, concurrencia, red, orden o estado compartido sin control.
- **Common confusion:** Una prueba que expone siempre el mismo fallo intermitente del producto es evidencia valiosa, no necesariamente una prueba inestable.
- **Related terms:** Regression Test, Test Oracle, Retry with Backoff, Verification Gate
- **Sources:** [De-Flake Your Tests](https://conferences.computer.org/icsme/pdfs/ICSME2020-1oOutvkGTwF4GyVvNtr3Mm/561900a736/561900a736.pdf)

### FlashAttention
- **Category:** Infrastructure & serving
- **What it actually means:** Un algoritmo exacto de atención que divide el cómputo en bloques para reducir las transferencias entre niveles de memoria del acelerador, y así evita materializar en la memoria de gran ancho de banda la matriz de atención completa.
- **Why it matters:** La atención puede estar limitada por el movimiento de memoria más que por la aritmética, sobre todo en secuencias largas, así que un kernel consciente de las operaciones de entrada y salida puede mejorar la velocidad útil y la eficiencia de memoria.
- **In practice:** Usa un kernel compatible con las formas, las máscaras, el tipo de datos y el hardware del modelo, comprueba la tolerancia numérica y mide la latencia de extremo a extremo en lugar de citar el resultado de un artículo como si fuera un multiplicador fijo.
- **Common confusion:** FlashAttention cambia cómo se calcula la atención, no el resultado matemático al que aspira. Es independiente del almacenamiento en caché KV y de la cuantización.
- **Learn it:** [Caché KV y FlashAttention](../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/)
- **Related terms:** Attention, Self-Attention, KV Cache, Mixed Precision
- **Sources:** [FlashAttention](https://arxiv.org/abs/2205.14135)

### Function Calling
- **Category:** Agents & tools
- **What people say:** Un modelo usando herramientas.
- **What it actually means:** Una interfaz del proveedor o de la aplicación a través de la cual un modelo emite una solicitud estructurada que nombra una herramienta y sus argumentos. El código de la aplicación valida la solicitud, ejecuta la operación y puede devolver el resultado para otro paso del modelo.
- **Common confusion:** El modelo solicita una llamada a función; tu código, que es de confianza, decide si se ejecuta y cómo. La llamada a funciones por sí sola no forma un agente completo.
- **Learn it:** [Llamadas a funciones](../phases/11-llm-engineering/09-function-calling/)
- **Related terms:** Structured Output, Tool Contract, Agent, MCP (Model Context Protocol)

## G

### GAN (Generative Adversarial Network)
- **Category:** Models & inference
- **What people say:** Dos redes neuronales que compiten durante el entrenamiento.
- **What it actually means:** Una red generadora intenta crear datos realistas mientras una red discriminadora intenta distinguir lo real de lo falso. Se entrenan juntas: el generador mejora en engañar al discriminador y el discriminador mejora en detectar las falsificaciones.
- **Related terms:** Loss Function, Latent Space, Diffusion Model

### Goodput
- **Category:** Infrastructure & serving
- **What it actually means:** La tasa de solicitudes completadas que cumplen restricciones de servicio definidas, como objetivos de latencia de tiempo hasta el primer token y por token, bajo una carga declarada.
- **Why it matters:** El rendimiento bruto puede subir mientras los usuarios sufren más solicitudes lentas. El rendimiento útil solo cuenta el trabajo que cumple el contrato de servicio.
- **In practice:** Declara la distribución de solicitudes y los umbrales de latencia, cuenta solo las finalizaciones que cumplen lo pactado, informa los percentiles junto a la tasa agregada y evita comparar sistemas con objetivos distintos.
- **Common confusion:** El rendimiento útil no es todo el rendimiento completado ni una propiedad universal de un modelo. Depende de la carga y de los umbrales de éxito.
- **Learn it:** [Métricas de inferencia y rendimiento útil](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Service Level Objective (SLO), Time to First Token (TTFT), Time per Output Token (TPOT), Cost per Successful Task
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### GPT
- **Category:** Models & inference
- **What people say:** Un nombre genérico para cualquier chatbot.
- **What it actually means:** Generative Pre-trained Transformer, una etiqueta de familia para modelos transformer generativos preentrenados con objetivos de predicción de secuencias y adaptados para usos posteriores. Los nombres de producto y las arquitecturas de modelo no deben tratarse como intercambiables.
- **Why it's called that:** Generativo describe la producción de salida, preentrenado describe la etapa inicial de entrenamiento amplio, y transformer identifica la familia de arquitecturas.
- **Related terms:** Transformer, Autoregressive, LLM (Large Language Model)

### Graceful Degradation
- **Category:** Reliability & operations
- **What it actually means:** Mantener en pie un servicio básico y acotado cuando la capacidad o las dependencias están deterioradas, reduciendo la calidad opcional, las funciones, la frescura de los datos o la carga, en lugar de hacer fallar todas las solicitudes.
- **Why it matters:** Los sistemas de IA suelen depender de varios componentes lentos o propensos a fallar, así que un modo reducido explícito puede proteger los resultados esenciales para el usuario durante una falla parcial.
- **In practice:** Define qué capacidades se pueden desactivar, mantén el modo reducido visible para quienes operan el sistema, protege las comprobaciones de seguridad, prueba el plan alternativo ante el fallo de una dependencia y restaura el servicio completo de forma deliberada. Avisa a los usuarios cuando la corrección, la seguridad, la frescura o un contrato prometido cambian de forma sustancial.
- **Common confusion:** La degradación controlada no consiste en devolver en silencio una respuesta peor como si nada hubiera pasado. Quien opera el sistema siempre necesita visibilidad, y los usuarios necesitan aviso cuando el modo reducido cambia el resultado o el contrato de servicio de forma sustancial.
- **Learn it:** [Aplicación con LLM en producción](../phases/11-llm-engineering/13-production-app/)
- **Related terms:** Circuit Breaker, Load Shedding, Model Router, Availability
- **Sources:** [Google SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/)

### Gradient
- **Category:** Math & training
- **What people say:** La pendiente de la loss.
- **What it actually means:** Un vector de derivadas parciales que apunta en la dirección de máximo crecimiento. En el aprendizaje automático avanzas en sentido contrario al gradiente para minimizar la pérdida.
- **Common confusion:** Los optimizadores pueden transformar, promediar, recortar o adaptar los gradientes en lugar de dar un paso simple de gradiente negativo.
- **Related terms:** Backpropagation, Gradient Descent, Optimizer

### Gradient Accumulation
- **Category:** Math & training
- **What it actually means:** Sumar o promediar los gradientes de varios minilotes antes de hacer una sola actualización del optimizador.
- **Why it matters:** Permite aproximar el efecto de un lote mayor cuando no caben todas las muestras y activaciones a la vez en un dispositivo.
- **In practice:** Escala la pérdida de forma coherente, llama al optimizador solo después del número elegido de minilotes y mide si la normalización o la sincronización distribuida cambian el comportamiento.
- **Common confusion:** Acumular gradientes reduce la memoria que ocupan las activaciones en cada paso, pero no reproduce todas las propiedades de procesar el lote completo de una sola vez.
- **Related terms:** Batch Size, Mixed Precision, Optimizer, Backpropagation
- **Sources:** [PyTorch AMP examples: Gradient accumulation](https://docs.pytorch.org/docs/stable/notes/amp_examples.html#gradient-accumulation)

### Gradient Clipping
- **Category:** Math & training
- **What it actually means:** Limitar los valores del gradiente o su norma combinada antes de una actualización del optimizador cuando superan un umbral elegido.
- **Why it matters:** Puede evitar que un gradiente inusualmente grande desestabilice un paso de entrenamiento y produzca valores no finitos.
- **In practice:** Registra las normas antes de recortar, recorta después de reescalar los gradientes en precisión mixta e investiga el recorte repetido en lugar de tratarlo como sustituto de diagnosticar la inestabilidad.
- **Common confusion:** El recorte limita la magnitud de la actualización. No corrige datos inválidos, una función de pérdida mal definida ni una tasa de aprendizaje inadecuada.
- **Related terms:** Gradient, NaN (Not a Number), Mixed Precision, Learning Rate
- **Sources:** [On the difficulty of training recurrent neural networks](https://arxiv.org/abs/1211.5063)

### Gradient Descent
- **Category:** Math & training
- **What people say:** Bajar la ladera de la superficie de pérdida.
- **What it actually means:** Familia de métodos de optimización que actualizan los parámetros en la dirección opuesta al gradiente de la función objetivo. Por lo general, el gradiente se estima con lotes de ejemplos en vez de usar todo el conjunto de datos.
- **Related terms:** Gradient, Learning Rate, Optimizer

### Grounding
- **Category:** Retrieval & generation
- **What it actually means:** Conectar una respuesta o acción generada con evidencia, estado u observaciones que el sistema pueda identificar y verificar.
- **Why it matters:** La conexión con evidencia da al sistema una base más allá de la generación libre y hace más fácil detectar afirmaciones sin respaldo.
- **In practice:** Recupera una sección de la política, exige que la respuesta la cite y rechaza las afirmaciones que el pasaje citado no respalda.
- **Common confusion:** Añadir documentos al prompt crea una oportunidad de conexión con evidencia. No garantiza que el modelo los use correctamente.
- **Learn it:** [Generación aumentada por recuperación](../phases/11-llm-engineering/06-rag/)
- **Related terms:** RAG (Retrieval-Augmented Generation), Hallucination, Verification Gate, Reranker

### Guardrails
- **Category:** Evaluation & safety
- **What people say:** Filtros de seguridad alrededor de un modelo.
- **What it actually means:** Controles del sistema que restringen las entradas, el uso de herramientas, las salidas, los permisos y la escalación. Pueden incluir esquemas, comprobaciones de política, clasificadores, listas de elementos permitidos, aislamiento, aprobaciones y verificación posterior a la acción.
- **Why it matters:** Ningún filtro cubre todos los modos de fallo, así que los controles deben caparse por capas según el riesgo.
- **Common confusion:** Los guardrails reducen el riesgo; no demuestran que un sistema de IA es seguro.
- **Learn it:** [Medidas de protección](../phases/11-llm-engineering/12-guardrails/)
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
- **In practice:** Pasa el plan aceptado, los archivos cambiados, los comandos de prueba y sus resultados, los riesgos abiertos y la acción exacta siguiente, en un paquete de tarea compacto.
- **Common confusion:** Un resumen dice qué pasó. Un handoff además dice qué estado es autoritativo y qué debe pasar a continuación.
- **Learn it:** [Traspaso de tareas entre sesiones](../phases/14-agent-engineering/40-multi-session-handoff/)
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
- **What it actually means:** Recuperación que combina señales de distintos métodos, normalmente la coincidencia léxica y la similitud entre vectores densos, antes de fusionar o reordenar los resultados.
- **Why it matters:** Los identificadores exactos, los términos raros y las paráfrasis semánticas se comportan de forma distinta, así que una sola señal de recuperación puede pasar por alto evidencia útil.
- **In practice:** Busca por palabras clave con BM25 y por similitud con embeddings. Combina las dos listas según la posición de cada resultado y vuelve a ordenar el conjunto según su relevancia para la consulta del usuario.
- **Common confusion:** La recuperación híbrida combina señales de distintas búsquedas. La reordenación aplica un segundo modelo de relevancia a los resultados ya recuperados.
- **Learn it:** [RAG avanzado](../phases/11-llm-engineering/07-advanced-rag/)
- **Related terms:** Semantic Search, Reranker, RAG (Retrieval-Augmented Generation), Embedding

### Hyperparameter
- **Category:** Math & training
- **What people say:** Un parámetro que se ajusta.
- **What it actually means:** Valor de configuración que determina la estructura del modelo, la optimización, el tratamiento de los datos o la inferencia. A diferencia de los parámetros del modelo, no se aprende del mismo modo durante el entrenamiento. Algunos ejemplos son la tasa de aprendizaje, el tamaño del lote, el número de capas y las opciones de decodificación.
- **Common confusion:** Algunos hiperparámetros se fijan antes del entrenamiento. Otros pueden variar según un plan durante el entrenamiento o ajustarse durante la inferencia.
- **Related terms:** Parameter, Learning Rate, Batch Size, Temperature

## I

### Idempotency
- **Category:** AI-native development
- **What it actually means:** La propiedad por la que repetir la misma operación con la misma identidad no crea efectos secundarios adicionales más allá de la primera aplicación exitosa.
- **Why it matters:** Los reintentos son normales en sistemas distribuidos de agentes. Sin idempotencia, una sola respuesta incierta puede duplicar pagos, comentarios, despliegues o registros.
- **In practice:** Adjunta una clave de idempotencia a la solicitud a la herramienta y guarda el resultado ya completado, de modo que un reintento devuelva ese resultado en lugar de ejecutar otra vez la escritura.
- **Common confusion:** La idempotencia no significa que cada respuesta sea idéntica byte a byte. Significa que el cambio de estado buscado no se duplica.
- **Sources:** [HTTP Semantics: idempotent methods](https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods)
- **Related terms:** Retry with Backoff, Durable Execution, Checkpoint

### Image Token
- **Category:** Multimodal systems
- **What it actually means:** Una unidad visual propia de cada modelo, representada como vector o como código discreto y derivada normalmente de un parche de imagen, de una región o de una entrada aprendida de un libro de códigos visual.
- **Why it matters:** Convertir la entrada visual en una secuencia permite que componentes tipo transformer procesen imágenes junto con texto u otras modalidades convertidas en tokens.
- **In practice:** Documenta si los tokens son parches continuos o códigos discretos, conserva la posición espacial, prueba cambios de resolución y proporción y cuenta los tokens visuales dentro del presupuesto de entrada del modelo.
- **Common confusion:** Un token de imagen no equivale necesariamente a un píxel, un objeto o una región física fija. Lo que representa depende del codificador visual o del tokenizador.
- **Learn it:** [Modelos de visión y lenguaje](../phases/04-computer-vision/25-vision-language-models/)
- **Related terms:** Patch Embedding, Token, VAE (Variational Autoencoder), Vision Transformer (ViT)
- **Sources:** [Vision Transformer](https://arxiv.org/abs/2010.11929); [VQ-VAE](https://arxiv.org/abs/1711.00937)

### In-Context Learning
- **Category:** Prompting & context
- **What it actually means:** Un modelo que adapta su comportamiento a partir de instrucciones, ejemplos o patrones incluidos en la entrada actual, sin una actualización ordinaria de sus parámetros.
- **Why it matters:** Explica cómo un solo modelo preentrenado puede resolver una tarea nueva a partir del contexto sin modificar sus pesos.
- **In practice:** Coloca demostraciones representativas antes de la entrada objetivo, prueba variantes de orden y formato y mantén los ejemplos de evaluación separados de las demostraciones.
- **Common confusion:** El aprendizaje en contexto es un condicionamiento temporal: no es ajuste fino, no es memoria duradera y no demuestra que el modelo haya inferido la regla que se pretendía.
- **Related terms:** Few-Shot, Zero-Shot, Context Window, Prompt Engineering
- **Sources:** [Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165)

### Incident Response
- **Category:** Reliability & operations
- **What it actually means:** El proceso coordinado para detectar, analizar, contener, recuperar, comunicar y aprender de un evento que amenaza el servicio, los datos, la seguridad operativa o la seguridad informática.
- **Why it matters:** Durante un incidente, los roles claros y la evidencia importan más que las ocurrencias improvisadas, sobre todo cuando el comportamiento del modelo y las dependencias distribuidas ocultan dónde está fallando el sistema.
- **In practice:** Define la severidad y los roles de mando, conserva las trazas y los registros de auditoría, detén las acciones dañinas, comunica el impacto, verifica la recuperación y sigue el trabajo correctivo hasta cerrarlo.
- **Common confusion:** La gestión de incidentes administra el evento y sus consecuencias. El análisis de causa raíz y la prevención a largo plazo continúan después de restaurar el servicio de forma inmediata.
- **Learn it:** [Ingeniería de fiabilidad de sitios (SRE) para IA](../phases/17-infrastructure-and-production/23-sre-for-ai/)
- **Related terms:** Observability, Audit Log, Postmortem, Availability
- **Sources:** [Google SRE: Managing Incidents](https://sre.google/sre-book/managing-incidents/); [NIST SP 800-61 Rev. 3](https://csrc.nist.gov/pubs/sp/800/61/r3/final)

### Indirect Prompt Injection
- **Category:** Security & governance
- **What it actually means:** Un ataque de inyección de prompts que llega a través de contenido que el sistema recupera u observa, como una página web, un documento, un correo, texto de una imagen o el resultado de una herramienta, en lugar de hacerlo directamente en la instrucción del usuario.
- **Why it matters:** Un agente puede toparse con instrucciones controladas por un atacante mientras ejecuta una tarea autorizada y confundir ese contenido con una guía con autoridad.
- **In practice:** Etiqueta el contenido externo como datos no confiables, separa esos datos de las instrucciones, minimiza los permisos de herramientas, exige aprobación para acciones con consecuencias e incluye contenido recuperado malicioso en pruebas de regresión.
- **Common confusion:** Indirecto describe la ruta de entrega, no un ataque más débil. Una instrucción oculta en contenido recuperado puede tener el mismo impacto que un prompt directo del usuario.
- **Learn it:** [Inyección indirecta de prompts](../phases/18-ethics-safety-alignment/15-indirect-prompt-injection/)
- **Related terms:** Prompt Injection, Instruction Hierarchy, Trust Boundary, Data Exfiltration
- **Sources:** [Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173)

### Inductive Bias
- **Category:** Models & inference
- **What people say:** Suposiciones incorporadas a un sistema de aprendizaje.
- **What it actually means:** Suposiciones estructurales o estadísticas que favorecen unas funciones o representaciones sobre otras. La convolución favorece la localidad y los filtros compartidos; el enmascaramiento causal favorece la predicción a partir de posiciones anteriores.
- **Common confusion:** Los transformers siguen teniendo sesgos inductivos a través de la tokenización, el manejo de las posiciones, el enmascaramiento, la arquitectura, los datos y el objetivo.
- **Related terms:** CNN (Convolutional Neural Network), Transformer, Feature

### Inference
- **Category:** Models & inference
- **What people say:** Ejecutar un modelo entrenado.
- **What it actually means:** Ejecutar un modelo entrenado para producir predicciones, puntuaciones, embeddings o tokens generados, sin actualizar de forma ordinaria sus parámetros de entrenamiento.
- **Common confusion:** Una aplicación puede actualizar cachés, el estado de la conversación o la memoria externa durante la inferencia aunque los pesos del modelo permanezcan sin cambios.
- **Related terms:** Autoregressive, Streaming, KV Cache

### Instruction Following
- **Category:** Prompting & context
- **What it actually means:** La capacidad del modelo para convertir indicaciones en lenguaje natural y el contexto recibido en un comportamiento que cumple la tarea y las restricciones declaradas.
- **Why it matters:** La generación de lenguaje puede ser fluida sin obedecer la operación, el formato, los límites o las prioridades que pidió el usuario.
- **In practice:** Evalúa el seguimiento de instrucciones por separado de la calidad de la respuesta, con restricciones contradictorias, requisitos de formato, contexto irrelevante y casos en los que debe rechazar.
- **Common confusion:** El seguimiento de instrucciones no es corrección factual, no es alineación y no implica obedecer cualquier cadena que parezca una instrucción.
- **Related terms:** SFT (Supervised Fine-Tuning), Prompt Engineering, Instruction Hierarchy, Alignment
- **Sources:** [Finetuned Language Models Are Zero-Shot Learners](https://arxiv.org/abs/2109.01652)

### Instruction Hierarchy
- **Category:** Prompting & context
- **What it actually means:** Un conjunto de reglas para resolver conflictos entre instrucciones de fuentes con distinta autoridad, como la política de la aplicación, los usuarios y el contenido recuperado no confiable.
- **Why it matters:** Los sistemas de agentes mezclan objetivos de confianza con texto externo, así que el modelo y el entorno de ejecución necesitan una respuesta definida cuando el contenido de menor autoridad choca con restricciones de mayor autoridad.
- **In practice:** Etiqueta como datos la salida no confiable de las herramientas, mantén las restricciones de mayor prioridad fuera de ese contenido y prueba casos de conflicto directo e indirecto.
- **Common confusion:** Una jerarquía de instrucciones puede mejorar el comportamiento, pero no es una frontera de seguridad; el mínimo privilegio y los controles de aprobación siguen limitando las consecuencias.
- **Related terms:** System Prompt, Prompt Injection, Least Privilege, Tool Contract
- **Sources:** [The Instruction Hierarchy](https://arxiv.org/abs/2404.13208)

### Inter-Token Latency (ITL)
- **Category:** Infrastructure & serving
- **What it actually means:** El tiempo transcurrido entre dos eventos consecutivos de llegada de tokens de salida para una sola solicitud, calculado como `t_i - t_(i-1)` para un token de salida después del primero.
- **Why it matters:** Las brechas individuales exponen estancamientos de la decodificación y saltos en el flujo de salida que un promedio por solicitud puede ocultar, sobre todo con lotes, expropiación de recursos o cargas mixtas.
- **In practice:** Registra cada intervalo posterior al primer token junto con su solicitud y su posición en la secuencia, e informa las distribuciones por carga, longitud de salida y concurrencia, sin agrupar de modo que se pierdan los límites entre solicitudes.
- **Common confusion:** El ITL es un solo intervalo entre tokens consecutivos. El tiempo por token de salida es un promedio por solicitud a lo largo de esos intervalos, y el tiempo hasta el primer token cubre la espera antes de que empiece la transmisión.
- **Learn it:** [Métricas de inferencia y rendimiento útil](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Time per Output Token (TPOT), Time to First Token (TTFT), Decode Phase, Tail Latency
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

## J

### Jailbreak
- **Category:** Security & governance
- **What it actually means:** Un componente o una estrategia de interacción adversarial pensada para que un modelo produzca un comportamiento que su entrenamiento o los controles de la aplicación están diseñados para impedir.
- **Why it matters:** Los jailbreaks que funcionan exponen brechas entre la política declarada y el comportamiento real, y pueden ser más graves cuando el modelo controla herramientas o datos protegidos.
- **In practice:** Deriva familias de prueba a partir de comportamientos prohibidos, varía el formato y la duración de la interacción, mide tanto el rechazo como la complacencia dañina y convierte los fallos confirmados en evaluaciones adversariales versionadas.
- **Common confusion:** El jailbreak ataca las restricciones de comportamiento del modelo o del sistema. La inyección de prompts redirige el seguimiento de instrucciones, a menudo hacia el objetivo de un atacante; una misma interacción puede combinar ambos.
- **Learn it:** [Taxonomía de técnicas de evasión de restricciones](../phases/19-capstone-projects/82-jailbreak-taxonomy/)
- **Related terms:** Prompt Injection, Red Teaming, Guardrails, Eval Set
- **Sources:** [Universal and Transferable Adversarial Attacks on Aligned Language Models](https://arxiv.org/abs/2307.15043)

### JAX
- **Category:** Math & training
- **What people say:** Un sistema tipo NumPy para machine learning acelerado.
- **What it actually means:** Una biblioteca de Python para transformar funciones numéricas con diferenciación automática, compilación, vectorización y ejecución en paralelo entre aceleradores. Sus transformaciones funcionan mejor con estado explícito y código de estilo funcional.
- **Common confusion:** JAX no prohíbe todo programa con estado, pero la mutación oculta dentro de funciones transformadas puede producir un comportamiento incorrecto o no soportado.
- **Learn it:** [Introducción a JAX](../phases/03-deep-learning-core/12-intro-to-jax/)
- **Sources:** [JAX documentation](https://docs.jax.dev/en/latest/)
- **Related terms:** Autograd, Tensor, CUDA

## K

### Knowledge Distillation
- **Category:** Math & training
- **What it actually means:** Entrenar un modelo estudiante para reproducir el comportamiento seleccionado o las distribuciones de salida de un modelo maestro más capaz, a menudo junto con las etiquetas objetivo ordinarias.
- **Why it matters:** Puede transferir comportamiento útil a un modelo más pequeño o más barato cuando servir al maestro directamente resulta impráctico.
- **In practice:** Define las salidas del maestro, la temperatura, la pérdida del estudiante y un conjunto de evaluación aparte, y luego compara al estudiante con el maestro y con una referencia que solo usa etiquetas.
- **Common confusion:** La destilación transfiere comportamiento sobre la distribución de entrenamiento; no copia cada capacidad, hecho o propiedad de seguridad del maestro.
- **Related terms:** Fine-tuning, Loss Function, Logits, Quantization
- **Sources:** [Distilling the Knowledge in a Neural Network](https://arxiv.org/abs/1503.02531)

### KV Cache
- **Category:** Models & inference
- **What people say:** Una caché que hace la generación de tokens más rápida.
- **What it actually means:** Tensores de clave y valor guardados de posiciones anteriores en la generación autorregresiva. Reutilizarlos evita recalcular las proyecciones de atención del prefijo que no cambia en cada paso de decodificación.
- **Why it matters:** Evita repetir cálculos, pero consume memoria. La cantidad necesaria depende de la longitud de la secuencia, el número de capas, el tamaño del lote y la configuración del modelo.
- **Common confusion:** La caché KV es el estado de atención en tiempo de ejecución para una secuencia. El almacenamiento en caché de prefijos reutiliza estado KV elegible entre solicitudes, y el almacenamiento en caché de prompts es un contrato de reutilización más amplio del proveedor o de la aplicación.
- **Learn it:** [Caché KV y FlashAttention](../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/)
- **Related terms:** Attention, Autoregressive, Prefix Caching, Prompt Cache

## L

### Late Fusion
- **Category:** Multimodal systems
- **What it actually means:** Procesar las modalidades a través de codificadores o predictores separados y combinar sus representaciones de alto nivel, sus puntuaciones o sus decisiones cerca de la salida de la tarea.
- **Why it matters:** Las ramas separadas pueden usar arquitecturas propias de cada modalidad y tolerar entradas ausentes, aunque pueden perder las interacciones finas disponibles en fusiones más tempranas.
- **In practice:** Calibra cada rama, define cómo afectan las modalidades ausentes a la fusión, compara combinaciones a nivel de puntuación y de características, y evalúa cada rama por sí sola como ablación.
- **Common confusion:** La fusión tardía describe la posición de la combinación; no implica un promedio simple ni garantiza que las modalidades contribuyan por igual.
- **Learn it:** [Fusión mediante atención cruzada](../phases/19-capstone-projects/61-cross-attention-fusion/)
- **Related terms:** Early Fusion, Multimodal Fusion, Modality, Evaluation (Eval)
- **Sources:** [Multimodal Deep Learning](https://ai.stanford.edu/~ang/papers/icml11-MultimodalDeepLearning.pdf); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Latent Space
- **Category:** Data & representations
- **What people say:** El espacio de representación oculto de un modelo.
- **What it actually means:** Un espacio de representación aprendido cuyas coordenadas codifican factores útiles para un modelo. Puede tener menos dimensión que la entrada, pero la compresión no es obligatoria en toda representación latente.
- **Common confusion:** Los puntos cercanos solo son similares de forma significativa según lo que el modelo y el objetivo de entrenamiento aprendieron.
- **Related terms:** Embedding, VAE (Variational Autoencoder), Feature

### Learning Rate
- **Category:** Math & training
- **What people say:** Qué tan grande es cada paso de optimización.
- **What it actually means:** Un factor de escala que un optimizador usa para controlar la magnitud de la actualización de los parámetros. Los valores demasiado grandes pueden desestabilizar el entrenamiento; los demasiado pequeños pueden hacer que el progreso útil sea inútilmente lento.
- **Common confusion:** La magnitud real de la actualización también depende del optimizador, de cómo varía la tasa de aprendizaje, de la escala del gradiente, del lote y de las actualizaciones anteriores de los parámetros.
- **Related terms:** Optimizer, Gradient Descent, Batch Size

### Learning Rate Schedule
- **Category:** Math & training
- **What it actually means:** Una política que cambia la tasa de aprendizaje del optimizador a medida que avanza el entrenamiento, según los pasos, las épocas, las métricas o una curva predefinida.
- **Why it matters:** Las distintas etapas del entrenamiento pueden beneficiarse de escalas de actualización diferentes, así que una tasa constante puede resultar inestable al principio o un desperdicio al final.
- **In practice:** Guarda el plan de variación de la tasa de aprendizaje junto con cada versión de la configuración del optimizador. Registra la tasa aplicada en cada paso y compara distintos planes con el mismo número de tokens o actualizaciones.
- **Common confusion:** El planificador controla la tasa de aprendizaje a lo largo del tiempo; no decide cuándo ocurre un paso del optimizador ni garantiza la convergencia.
- **Related terms:** Learning Rate, Warmup, Optimizer, Epoch
- **Sources:** [SGDR](https://arxiv.org/abs/1608.03983); [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

### Least Privilege
- **Category:** Evaluation & safety
- **What it actually means:** Dar a un modelo, agente, herramienta o usuario solo los permisos que requiere la tarea actual, y solo durante el tiempo en que esos permisos son necesarios.
- **Why it matters:** Los modelos pueden equivocarse o seguir instrucciones maliciosas. Los permisos estrechos reducen el daño que puede causar un solo fallo.
- **In practice:** Da a un agente de documentación acceso de lectura a los archivos fuente y de escritura a una sola rama, pero sin credenciales de producción ni permiso para fusionar cambios.
- **Common confusion:** La autenticación demuestra la identidad. El mínimo privilegio limita qué puede hacer esa identidad.
- **Related terms:** Sandbox, Approval Gate, Prompt Injection, Tool Contract

### LLM (Large Language Model)
- **Category:** Models & inference
- **What people say:** El cerebro de una aplicación de IA.
- **What it actually means:** Un modelo de lenguaje con la suficiente capacidad y un entrenamiento lo bastante amplio para ejecutar muchas tareas de lenguaje mediante prompting o adaptación. La mayoría de los LLM actuales usan arquitecturas transformer y objetivos de predicción de secuencias, pero los umbrales de tamaño, las fuentes de datos y las recetas de entrenamiento varían.
- **Common confusion:** Un LLM es un componente. Las herramientas, la recuperación, el estado, las políticas y la lógica de producto viven en el sistema que lo rodea.
- **Related terms:** Transformer, Autoregressive, Agent Harness

### LLM-as-a-Judge
- **Category:** Evaluation & safety
- **What it actually means:** Usar un modelo de lenguaje para puntuar, comparar, clasificar o criticar la salida de otro sistema contra una rúbrica.
- **Why it matters:** Puede escalar la evaluación de cualidades difíciles de expresar como pruebas de coincidencia exacta, como la claridad o el seguimiento de instrucciones.
- **In practice:** Entrega a un modelo evaluador separado la tarea, la respuesta candidata, la evidencia de referencia y una rúbrica estructurada, y luego calibra sus puntuaciones contra ejemplos revisados por personas.
- **Common confusion:** El modelo juez no es verdad de referencia (ground truth). Puede sesgarse por el orden, la verbosidad, el estilo, la redacción del prompt o por fallos compartidos con el modelo evaluado.
- **Learn it:** [Desarrollo de agentes guiado por evaluaciones](../phases/14-agent-engineering/30-eval-driven-agent-development/)
- **Related terms:** Evaluation (Eval), Eval Set, Verification Gate, Precision & Recall

### Load Shedding
- **Category:** Reliability & operations
- **What it actually means:** Rechazar, descartar o cancelar deliberadamente trabajo seleccionado en una o varias fronteras de sobrecarga cuando la demanda supera la capacidad disponible para producir resultados útiles.
- **Why it matters:** Seguir aceptando todas las solicitudes durante la sobrecarga puede hacer crecer las colas hasta que casi todas incumplan sus plazos y la recuperación se vuelva más difícil.
- **In practice:** Descarta en el límite más temprano donde tengas información, conserva cuando sea posible el trabajo de alta prioridad ya admitido, identifica el ámbito sobrecargado y marca una respuesta como reintentable solo cuando la condición es transitoria y la solicitud sigue dentro de su presupuesto de reintentos.
- **Common confusion:** El descarte de carga no se limita al trabajo ya aceptado. El control de admisión es concretamente la compuerta anterior a la aceptación, y el límite de tasa puede aplicar una política de uso aunque quede capacidad.
- **Related terms:** Admission Control, Backpressure, Rate Limit, Graceful Degradation
- **Sources:** [Google SRE: Handling Overload](https://sre.google/sre-book/handling-overload/)

### Logits
- **Category:** Models & inference
- **What it actually means:** Las puntuaciones numéricas sin normalizar del modelo para los resultados candidatos, antes de que una función de normalización o una regla de decodificación las convierta en selecciones.
- **Why it matters:** La temperatura, el softmax, el top-k y el top-p operan sobre los logits o se derivan de ellos, así que los logits conectan el cálculo del modelo con los tokens generados.
- **In practice:** Inspecciona los logits o las probabilidades logarítmicas cuando la API los expone, aplica las máscaras antes del muestreo y evita interpretar la magnitud bruta como una confianza calibrada.
- **Common confusion:** Los logits no son probabilidades y no son comparables entre posiciones, modelos o tareas no relacionadas sin una transformación definida.
- **Related terms:** Softmax, Temperature, Token, Cross-Entropy
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

### LoRA (Low-Rank Adaptation)
- **Category:** Math & training
- **What people say:** Fine-tuning eficiente en parámetros.
- **What it actually means:** Un método que mantiene congelados los pesos base y aprende matrices de actualización de bajo rango para capas seleccionadas. Reduce el número de parámetros entrenables y puede rebajar la memoria de entrenamiento frente al ajuste fino de parámetros completos.
- **Common confusion:** El ahorro real de memoria y velocidad depende del rango, los módulos objetivo, el estado del optimizador, la memoria de las activaciones, la cuantización y la implementación.
- **Learn it:** [Ajuste fino y LoRA](../phases/11-llm-engineering/08-fine-tuning-lora/)
- **Sources:** [LoRA paper](https://arxiv.org/abs/2106.09685)
- **Related terms:** Fine-tuning, QLoRA, Parameter

### Loss Function
- **Category:** Math & training
- **What people say:** Un número que mide el error de entrenamiento.
- **What it actually means:** Un objetivo que transforma las predicciones y los valores objetivo, a veces con términos de regularización, en un número que la optimización intenta reducir. La pérdida determina qué errores recompensa o penaliza directamente el entrenamiento.
- **Common confusion:** Una pérdida de entrenamiento baja no garantiza un comportamiento útil, seguro o generalizable en tareas de producción.
- **Related terms:** Cross-Entropy, Gradient, Evaluation (Eval)

### Lost in the Middle
- **Category:** Prompting & context
- **What it actually means:** Un patrón de fallo de contexto largo en el que el rendimiento del modelo cambia con la posición de la evidencia y puede degradarse cuando la información relevante queda entre el principio y el final.
- **Why it matters:** Ajustar la evidencia dentro de la ventana de contexto no garantiza que el modelo use cada posición con la misma fiabilidad.
- **In practice:** Prueba varias posiciones de la evidencia, reduce los distractores, coloca las restricciones críticas para la decisión donde sigan destacando y verifica las respuestas contra la fuente.
- **Common confusion:** Es un patrón de comportamiento observado, no una ley fija que afecte a cada modelo, tarea o posición de la misma forma.
- **Related terms:** Context Window, Context Engineering, Eval Set, Grounding
- **Sources:** [Lost in the Middle](https://aclanthology.org/2024.tacl-1.9/)

## M

### Maximum Marginal Relevance (MMR)
- **Category:** Retrieval & generation
- **What it actually means:** Regla de selección que equilibra la relevancia con la consulta y la novedad respecto de los elementos ya seleccionados.
- **Why it matters:** Puede reducir los fragmentos redundantes para que un presupuesto de contexto limitado cubra más evidencia distinta.
- **In practice:** Recupera un grupo de candidatos, selecciona el siguiente elemento con un peso relevancia-diversidad documentado y evalúa tanto la calidad de la respuesta como la cobertura de fuentes.
- **Common confusion:** MMR diversifica un conjunto de candidatos existente; no recupera evidencia que falta ni demuestra que los pasajes seleccionados sean correctos.
- **Related terms:** Reranker, Chunking, RAG (Retrieval-Augmented Generation), Grounding
- **Sources:** [The Use of MMR, Diversity-Based Reranking for Reordering Documents and Producing Summaries](https://www.cs.cmu.edu/~jgc/publication/MMR_DiversityBased_Reranking_SIGIR_1998.pdf)

### MCP (Model Context Protocol)
- **Category:** Agents & tools
- **What people say:** Una forma estándar de conectar aplicaciones de IA a herramientas y contexto.
- **What it actually means:** Un protocolo JSON-RPC abierto para que un host se conecte a servidores que exponen herramientas, recursos, prompts y extensiones mediante contratos definidos de petición, resultado, descubrimiento y transporte. En la revisión 2026-07-28, cada petición incluye su versión del protocolo y las capacidades del cliente en lugar de depender de un saludo de inicialización o de una sesión del protocolo.
- **Common confusion:** MCP estandariza el descubrimiento y el intercambio. No decide qué herramienta es segura para llamar, no otorga permisos ni prohíbe que una aplicación use identificadores de estado explícitos.
- **Learn it:** [Protocolo de contexto de modelos (MCP)](../phases/11-llm-engineering/14-model-context-protocol/)
- **Sources:** [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- **Related terms:** Stateless MCP, Multi Round-Trip Request (MRTR), Function Calling, Tool Contract, Least Privilege

### Membership Inference
- **Category:** Security & governance
- **What it actually means:** Un ataque que estima si un registro o ejemplo concreto estaba incluido en los datos de entrenamiento de un modelo observando sus salidas u otras señales accesibles.
- **Why it matters:** Aunque el modelo no reproduzca un registro tal cual, un comportamiento distinguible puede revelar información sobre la participación en un conjunto de datos sensible.
- **In practice:** Prueba miembros y no miembros representativos a través de la interfaz real de consulta, limita la confianza que se practica al modelo sin necesidad, reduce la exposición de datos y evalúa las defensas de privacidad frente a los requisitos de utilidad.
- **Common confusion:** La inferencia de pertenencia pregunta si un registro participó en el entrenamiento. La extracción de modelo intenta reproducir el comportamiento del modelo, y las pruebas directas de memorización comprueban si el contenido se puede recuperar.
- **Learn it:** [Privacidad diferencial para LLM](../phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/)
- **Related terms:** Data Leakage, Data Minimization, Eval Set, Data Classification
- **Sources:** [Membership Inference Attacks Against Machine Learning Models](https://doi.org/10.1109/SP.2017.41)

### Mixed Precision
- **Category:** Math & training
- **What people say:** Usar aritmética de menor precisión para ganar velocidad y ahorro de memoria.
- **What it actually means:** Una estrategia numérica que usa tipos de datos distintos para operaciones distintas: a menudo menor precisión en muchas operaciones matriciales y mayor precisión en los valores que necesitan más rango o estabilidad.
- **Common confusion:** Los efectos en velocidad, memoria y exactitud dependen del hardware, el tipo de datos, el método de escalado, los kernels y el modelo. No son un multiplicador fijo.
- **Related terms:** Tensor, CUDA, NaN (Not a Number), Quantization

### Modality
- **Category:** Multimodal systems
- **What it actually means:** Una forma de información con su propia estructura y proceso de adquisición, como texto, imagen, audio, vídeo, profundidad o medidas de sensores.
- **Why it matters:** Las modalidades distintas tienen tasas de muestreo, ruido, estructura espacial o temporal y comportamiento ante datos ausentes diferentes, así que una sola suposición de preprocesamiento rara vez sirve para todas.
- **In practice:** Documenta para cada modalidad su fuente, unidades, resolución, temporización, preprocesamiento y política de valores ausentes antes de diseñar la alineación o la fusión.
- **Common confusion:** Una modalidad no es solo una extensión de archivo ni una columna de características. Varias codificaciones pueden representar una misma modalidad y una muestra puede contener varias modalidades.
- **Learn it:** [Transmisión continua entre modalidades con MIO](../phases/12-multimodal-ai/16-mio-any-to-any-streaming/)
- **Related terms:** Multimodal Model, Token, Tensor, Embedding
- **Sources:** [ImageBind: One Embedding Space To Bind Them All](https://arxiv.org/abs/2305.05665); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Modality Alignment
- **Category:** Multimodal systems
- **What it actually means:** Aprender o establecer correspondencias entre representaciones de distintas modalidades para que elementos relacionados semántica o temporalmente puedan casarse.
- **Why it matters:** La fusión y la recuperación entre modalidades fallan cuando el sistema no puede conectar el mismo evento, objeto o concepto a través de entradas con estructuras distintas.
- **In practice:** Define pares positivos y negativos, conserva los metadatos temporales o espaciales, evalúa ejemplos no emparejados y mide la alineación por separado de la exactitud de la tarea posterior.
- **Common confusion:** La alineación hace que las representaciones sean comparables o se correspondan. No exige que sean idénticas ni que se borre la información propia de cada modalidad.
- **Learn it:** [Alineación de modalidades mediante una capa de proyección](../phases/19-capstone-projects/60-projection-layer-modality-align/)
- **Related terms:** Shared Embedding Space, Contrastive Learning, Grounding, Multimodal Fusion
- **Sources:** [Learning Transferable Visual Models From Natural Language Supervision](https://proceedings.mlr.press/v139/radford21a.html)

### Model Card
- **Category:** Evaluation & safety
- **What it actually means:** Un informe estructurado que describe los usos previstos de un modelo, las condiciones de evaluación, sus características de rendimiento, limitaciones y las consideraciones éticas o de seguridad relevantes.
- **Why it matters:** Da contexto a quien construye sobre el modelo para decidir si la evidencia reportada aplica a sus usuarios y condiciones de despliegue.
- **In practice:** Documenta la versión del modelo, el alcance de entrenamiento y evaluación, los resultados por subgrupo, los modos de fallo conocidos, los usos prohibidos y la fecha de cada afirmación.
- **Common confusion:** Una ficha de modelo comunica evidencia y limitaciones; no es una certificación, una garantía, un modelo de amenazas del sistema ni un sustituto de una evaluación propia del despliegue.
- **Related terms:** Eval Set, Dataset Split, Distribution Shift, Alignment
- **Sources:** [Model Cards for Model Reporting](https://dl.acm.org/doi/10.1145/3287560.3287596)

### Model Router
- **Category:** AI-native development
- **What it actually means:** Un componente que selecciona un modelo o proveedor para cada solicitud según requisitos como capacidad, latencia, costo, tamaño de contexto, política y disponibilidad actual.
- **Why it matters:** Tareas y condiciones de fallo distintas justifican modelos distintos, y el enrutamiento puede mejorar la calidad del resultado sin enviar cada solicitud a la opción más grande.
- **In practice:** Envía la extracción de bajo riesgo a un modelo rápido, la revisión de código compleja a un modelo más capaz y desvía las llamadas a otros proveedores solo si cumplen la misma política de datos.
- **Common confusion:** El enrutamiento es una decisión de política. El balance de carga aleatorio solo distribuye tráfico.
- **Related terms:** Evaluation (Eval), Circuit Breaker, Rate Limit, Cost per Successful Task

### Model Serving
- **Category:** Infrastructure & serving
- **What it actually means:** La capa de tiempo de ejecución y de API que carga artefactos de modelos versionados, acepta solicitudes de inferencia, planifica la ejecución, gestiona recursos y devuelve resultados bajo un contrato operativo.
- **Why it matters:** Un modelo capaz puede producir igualmente un producto poco fiable si las colas, el agrupamiento en lotes, la ubicación, el versionado, la cancelación y los límites de respuesta no están diseñados explícitamente.
- **In practice:** Fija las versiones del modelo y del tokenizador, valida los límites de las solicitudes, expone señales de disponibilidad y latencia, controla la concurrencia y prueba la vuelta atrás antes de enviarle tráfico de producción.
- **Common confusion:** El servicio de modelos abarca más que una llamada aislada de inferencia y menos que la aplicación completa, que además puede incluir recuperación, herramientas, política y estado del usuario.
- **Learn it:** [Selección de un servicio de inferencia en infraestructura propia](../phases/17-infrastructure-and-production/28-self-hosted-serving-selection/)
- **Related terms:** Inference, Model Router, Autoscaling, Observability
- **Sources:** [Clipper](https://arxiv.org/abs/1612.03079)

### MoE (Mixture of Experts)
- **Category:** Models & inference
- **What people say:** Un modelo grande que activa solo parte de sus parámetros por token.
- **What it actually means:** Una arquitectura con varias subredes de expertos y un enrutador aprendido que selecciona un subconjunto para cada unidad de entrada, a menudo cada token. La activación dispersa puede aumentar la capacidad total de parámetros sin usar a todos los expertos en cada pasada hacia adelante.
- **Why it matters:** El cómputo, la memoria, la comunicación, el balance del enrutamiento y la calidad dependen de la arquitectura concreta y del sistema de servicio.
- **Common confusion:** Un nombre de producto no demuestra que la arquitectura sea MoE salvo que quien desarrolla el modelo lo declare.
- **Learn it:** [Mezcla de expertos](../phases/07-transformers-deep-dive/11-mixture-of-experts/)
- **Related terms:** Transformer, Model Router, Parameter

### Multimodal Fusion
- **Category:** Multimodal systems
- **What it actually means:** Combinar evidencia o representaciones aprendidas de más de una modalidad para producir una representación conjunta, una predicción o una salida generada.
- **Why it matters:** Las modalidades pueden aportar evidencia complementaria, pero una combinación descuidada puede amplificar ruido, errores de temporización o un flujo dominante.
- **In practice:** Establece referencias de una sola modalidad, especifica el punto de fusión y las máscaras, prueba entradas ausentes o contradictorias e informa qué modalidades influyen en cada segmento evaluado.
- **Common confusion:** La fusión es la operación de combinación. La alineación establece la correspondencia, y poner dos modalidades en una misma solicitud no demuestra que ninguna de las dos haya ocurrido con éxito.
- **Learn it:** [Fusión mediante atención cruzada](../phases/19-capstone-projects/61-cross-attention-fusion/)
- **Related terms:** Early Fusion, Late Fusion, Cross-Attention, Modality Alignment
- **Sources:** [Multimodal Deep Learning](https://ai.stanford.edu/~ang/papers/icml11-MultimodalDeepLearning.pdf); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Multimodal Model
- **Category:** Multimodal systems
- **What it actually means:** Un modelo que aprende de más de una modalidad, las relaciona o las genera mediante representación, alineación, fusión, traducción o predicción coordinada.
- **Why it matters:** La capacidad multimodal depende de cómo interactúan las modalidades, no solo de aceptar varios tipos de entrada, y los fallos pueden ocurrir en cada límite de la representación.
- **In practice:** Documenta las combinaciones de entrada y salida admitidas, evalúa cada modalidad sola y combinada, prueba entradas ausentes o en conflicto y registra las versiones de preprocesamiento junto con el modelo.
- **Common confusion:** Un pipeline con modelos de imagen y texto separados es multimodal a nivel de sistema, pero no necesariamente un solo modelo multimodal entrenado de forma conjunta.
- **Learn it:** [Transmisión continua entre modalidades con MIO](../phases/12-multimodal-ai/16-mio-any-to-any-streaming/)
- **Related terms:** Modality, Vision-Language Model (VLM), Multimodal Fusion, Transformer
- **Sources:** [Flamingo: a Visual Language Model for Few-Shot Learning](https://arxiv.org/abs/2204.14198); [Multimodal Machine Learning: A Survey and Taxonomy](https://arxiv.org/abs/1705.09406)

### Multi Round-Trip Request (MRTR)
- **Category:** Agents & tools
- **Aliases:** MRTR
- **What it actually means:** Un patrón de petición de MCP en el que una operación devuelve `resultType: input_required` con una o varias `inputRequests`, y después el cliente reintenta el método original con `inputResponses` y el `requestState` exacto devuelto.
- **Why it matters:** Permite a un servidor sin estado pedir entrada al usuario, al modelo o a la raíz sin abrir un intercambio JSON-RPC iniciado por el servidor ni almacenar estado de sesión del protocolo.
- **In practice:** Devuelve una solicitud de entrada desde `tools/call`, recoge en el host la respuesta autorizada y reintenta esa misma llamada a la herramienta con un nuevo id de JSON-RPC.
- **Common confusion:** `requestState` son datos de ida y vuelta no confiables. Protégelos con una comprobación de integridad antes de usarlos para autorizar o para tomar decisiones de negocio, y no los trates como un identificador de sesión del servidor.
- **Learn it:** [Raíces y solicitudes de información en MCP](../phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/)
- **Related terms:** Stateless MCP, MCP (Model Context Protocol), Human-in-the-Loop (HITL), Tool Contract
- **Sources:** [MCP Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)

## N

### NaN (Not a Number)
- **Category:** Math & training
- **What people say:** Una señal de que el cómputo numérico falló.
- **What it actually means:** Un valor de coma flotante que representa un resultado numérico indefinido o no representable. En el entrenamiento, los NaN pueden venir de operaciones inválidas, desbordamientos, normalización inestable, actualizaciones excesivas o valores corruptos previos.
- **In practice:** Encuentra el primer tensor no finito, inspecciona sus entradas y añade comprobaciones o detección de anomalías cerca de esa operación.
- **Related terms:** Mixed Precision, Learning Rate, Gradient

### Normalization
- **Category:** Math & training
- **What people say:** Escalar los datos a un rango estándar.
- **What it actually means:** Una familia de transformaciones que reescala o recentra entradas, activaciones o características usando estadísticas definidas. La normalización de lotes y la normalización por capas usan ejes distintos y se comportan de forma diferente entre el entrenamiento y la inferencia.
- **Common confusion:** La normalización puede estabilizar la optimización, pero no siempre permite aumentar la tasa de aprendizaje ni mejora todas las arquitecturas.
- **Related terms:** Tensor, Activation Function, Mixed Precision

### Nucleus Sampling (Top-p)
- **Category:** Models & inference
- **Aliases:** Top-p sampling
- **What it actually means:** Un método de decodificación que muestrea del conjunto más pequeño de candidatos a próximo token cuya probabilidad acumulada alcanza un umbral elegido.
- **Why it matters:** El tamaño del conjunto de candidatos se adapta a la distribución: conserva más opciones cuando la incertidumbre es amplia y menos cuando la probabilidad está concentrada.
- **In practice:** Evalúa el umbral manteniendo constantes la temperatura y los parámetros de parada, y registra la configuración completa de decodificación junto con cada resultado.
- **Common confusion:** Top-p es un umbral de masa de probabilidad, mientras que top-k mantiene siempre un número fijo máximo de candidatos.
- **Related terms:** Top-k Sampling, Temperature, Decoding Strategy, Softmax
- **Sources:** [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)

## O

### Observability
- **Category:** AI-native development
- **What it actually means:** La capacidad de entender el comportamiento de un sistema de IA a partir de las entradas, las salidas, las transiciones de estado, las llamadas a herramientas, tiempos, costos, errores y señales de evaluación registrados.
- **Why it matters:** Los fallos de IA suelen abarcar modelo, recuperación, herramientas y orquestación. Necesitas evidencia correlacionada para localizar el límite que falla.
- **In practice:** Registra un identificador de traza a lo largo de la recuperación, las llamadas al modelo, la ejecución de herramientas, las aprobaciones y la puntuación final, aplicando tachado y controles de acceso.
- **Common confusion:** El registro de eventos reúne los datos. La observabilidad los hace lo bastante estructurados y conectados como para responder preguntas operativas.
- **Learn it:** [Plataformas de observabilidad de agentes](../phases/14-agent-engineering/24-agent-observability-platforms/)
- **Related terms:** Trace, Evaluation (Eval), Agent State, Time to First Token (TTFT)

### Optimizer
- **Category:** Math & training
- **What people say:** El algoritmo que actualiza los pesos.
- **What it actually means:** Un algoritmo que transforma los gradientes en actualizaciones de parámetros. El descenso de gradiente estocástico simple es una referencia; el momento, Adam y otros optimizadores cambian la actualización usando historial o escalado adaptativo. Cada opción tiene un comportamiento distinto en memoria, estabilidad y ajuste.
- **Common confusion:** El optimizador consume los gradientes; la retropropagación los calcula.
- **Related terms:** Adam (Optimizer), AdamW, Gradient, Learning Rate

### Orchestration
- **Category:** Agents & tools
- **What it actually means:** La lógica de control que secuencia, bifurca, delega, reintenta, pausa, reanuda y termina el trabajo a lo largo de pasos de modelo y de herramientas.
- **Why it matters:** El comportamiento fiable de un agente depende de decisiones explícitas de flujo fuera del modelo, sobre todo cuando las tareas tienen dependencias o efectos secundarios importantes.
- **In practice:** Codifica los pasos estables como un flujo de trabajo o una máquina de estados, expón al modelo decisiones acotadas y guarda las transiciones antes de las escrituras externas.
- **Common confusion:** La orquestación no es sinónimo de autonomía ni de sistemas multiagente; un solo agente puede orquestarse a través de un flujo de trabajo determinista.
- **Related terms:** Agent Harness, Planning, Delegation, Durable Execution
- **Sources:** [Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)

### Overfitting
- **Category:** Math & training
- **What people say:** El modelo se memorizó los datos de entrenamiento.
- **What it actually means:** Una diferencia de generalización por la que el rendimiento sobre los datos de entrenamiento es sustancialmente mejor que sobre datos no vistos representativos. La memorización puede contribuir, pero el síntoma operativo es una mala generalización.
- **In practice:** Compara las métricas de entrenamiento y de validación reservada, inspecciona los fallos por subgrupo y prueba cambios como la calidad de los datos, la regularización, la parada temprana o la capacidad del modelo.
- **Related terms:** Underfitting, Dropout, Weight Decay, Eval Set

## P

### Paged KV Cache
- **Category:** Infrastructure & serving
- **What it actually means:** Un gestor de memoria de la caché KV que almacena el estado de atención en bloques de tamaño fijo y asigna posiciones lógicas de la secuencia a bloques físicos, en lugar de exigir una asignación contigua por secuencia.
- **Why it matters:** Las longitudes de secuencia variables crean fragmentación y un crecimiento impredecible, así que la asignación por bloques puede aprovechar mejor la memoria y permitir un uso compartido flexible.
- **In practice:** Elige el tamaño de bloque a partir de mediciones de la carga, registra la asignación y el desalojo, aísla el estado entre solicitudes y prueba cancelaciones y el uso compartido de prefijos bajo presión de memoria.
- **Common confusion:** La caché KV paginada gestiona la memoria del estado de atención en tiempo de ejecución. No mueve parámetros del modelo al disco ni amplía el límite de contexto entrenado del modelo.
- **Learn it:** [Funcionamiento interno del servicio de inferencia de vLLM](../phases/17-infrastructure-and-production/04-vllm-serving-internals/)
- **Related terms:** KV Cache, Prefix Caching, Context Window, Model Serving
- **Sources:** [Efficient Memory Management for Large Language Model Serving with PagedAttention](https://arxiv.org/abs/2309.06180)

### Parameter
- **Category:** Models & inference
- **What people say:** Un número usado para describir el tamaño de un modelo.
- **What it actually means:** Un valor aprendido durante el entrenamiento, normalmente un peso, un sesgo, un elemento de embedding o un parámetro de normalización. El número de parámetros es una medida de la capacidad del modelo, pero no determina directamente la calidad, la memoria ni el costo de servicio.
- **Common confusion:** La memoria por parámetro depende del formato numérico, los metadatos de cuantización, el particionado, el estado del optimizador, las activaciones y el costo adicional del tiempo de ejecución.
- **Related terms:** Weight, MoE (Mixture of Experts), Quantization

### Pass@k
- **Category:** Evaluation & safety
- **What it actually means:** En un conjunto de tareas, la fracción de tareas para las que al menos uno de k candidatos muestreados supera una prueba de corrección definida.
- **Why it matters:** Mide el valor de muestrear varios intentos en tareas como la generación de código, donde un verificador automático puede comprobar cada candidato.
- **In practice:** Genera los candidatos de forma independiente bajo una configuración fija, ejecuta las mismas pruebas aisladas sobre cada uno e informa el valor de k junto con los detalles del muestreo y del estimador.
- **Common confusion:** Pass@k no es la exactitud de un solo intento, y una puntuación mayor puede reflejar un presupuesto de intentos mayor y no una primera respuesta mejor.
- **Related terms:** Coding Agent, Regression Test, Eval Set, Test Oracle
- **Sources:** [Evaluating Large Language Models Trained on Code](https://arxiv.org/abs/2107.03374)

### Patch
- **Category:** AI-native development
- **What it actually means:** Una representación revisable de los cambios sobre uno o varios archivos, normalmente expresada como adiciones y eliminaciones frente a una revisión base conocida.
- **Why it matters:** Un parche da a personas y agentes un artefacto acotado para inspeccionar, probar, aplicar o rechazar sin aceptar todo un directorio de trabajo.
- **In practice:** Pide a un agente de programación que devuelva un diff unificado y comprueba después que solo toca los archivos permitidos y que se aplica sin conflictos sobre el commit esperado.
- **Common confusion:** Un parche recoge cambios de archivos, no el razonamiento, la evidencia de las pruebas ni la aprobación necesarios para entregarlos.
- **Learn it:** [Entorno de trabajo para repositorios reales](../phases/14-agent-engineering/41-workbench-for-real-repos/)
- **Related terms:** Coding Agent, Worktree, Scope Contract, Regression Test

### Patch Embedding
- **Category:** Multimodal systems
- **What it actually means:** Una proyección aprendida que convierte un parche de imagen en un vector de ancho fijo usado como un elemento de la secuencia de entrada de un transformer.
- **Why it matters:** Crea la interfaz entre una cuadrícula espacial de imagen y un modelo de secuencias, donde el tamaño del parche controla el número de tokens y el detalle local conservado.
- **In practice:** Registra las dimensiones del parche y de la imagen, gestiona de forma explícita el relleno y el redimensionado, añade información posicional y mide cómo afectan los cambios de resolución a la exactitud y al costo en tokens.
- **Common confusion:** El embedding de un parche es su representación vectorial, no un detector semántico de objetos ni una garantía de que los límites del parche coincidan con entidades visuales.
- **Learn it:** [Tokens de parches en transformers de visión](../phases/12-multimodal-ai/01-vision-transformer-patch-tokens/)
- **Related terms:** Vision Transformer (ViT), Image Token, Embedding, Token
- **Sources:** [An Image is Worth 16x16 Words](https://arxiv.org/abs/2010.11929)

### Perplexity
- **Category:** Models & inference
- **What people say:** Lo sorprendido que está un modelo de lenguaje ante un conjunto de datos.
- **What it actually means:** La media de la verosimilitud negativa expresada en escala logarítmica y el valor exponenciado, bajo una tokenización y una convención de logaritmo declaradas. Los valores más bajos indican que el modelo asignó mayor probabilidad a la secuencia evaluada.
- **Common confusion:** La perplejidad no es comparable entre tokenizadores o configuraciones de evaluación distintas y no mide directamente la factualidad ni la utilidad.
- **Related terms:** Cross-Entropy, Token, Evaluation (Eval)

### Pipeline Parallelism
- **Category:** Infrastructure & serving
- **What it actually means:** Repartir grupos secuenciales de capas del modelo entre dispositivos y hacer avanzar minilotes o solicitudes por esas etapas como en un pipeline.
- **Why it matters:** Permite que los modelos superen la memoria de un solo dispositivo, pero el desbalance entre etapas, las burbujas del pipeline, la transferencia de activaciones y la coordinación de fallos afectan al rendimiento aprovechable.
- **In practice:** Equilibra el costo de las etapas, planifica los minilotes y mide el tiempo de inactividad y el tráfico entre dispositivos. Guarda los metadatos de partición del modelo y del punto de control con sus versiones correspondientes.
- **Common confusion:** El paralelismo de pipeline reparte capas por profundidad. El paralelismo de tensores reparte operaciones de tensor dentro de una capa.
- **Learn it:** [Escalado y entrenamiento distribuido](../phases/10-llms-from-scratch/05-scaling-distributed/)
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
- **What it actually means:** Un registro duradero de un incidente que explica el impacto, la detección, la respuesta, las condiciones que contribuyeron, la recuperación y las acciones de seguimiento con un responsable, sin buscar culpar a una persona como sustituto del análisis.
- **Why it matters:** Una caída del servicio resuelta sigue teniendo valor como evidencia. Registrar las condiciones del sistema y las decisiones convierte un evento en mejoras que reducen la recurrencia y el tiempo de respuesta.
- **In practice:** Construye la línea de tiempo a partir de las trazas y los registros, distingue los eventos que desencadenaron el incidente de las condiciones que contribuyeron, asigna acciones con fecha y revisa si cada acción cambió el control relevante.
- **Common confusion:** Un postmortem no es un acta de reunión ni la búsqueda de culpas de una persona. Debe producir mejoras probables en el sistema.
- **Related terms:** Incident Response, Regression Test, Audit Log, Observability
- **Sources:** [Google SRE: Postmortem Culture](https://sre.google/sre-book/postmortem-culture/)

### Precision & Recall
- **Category:** Evaluation & safety
- **What people say:** Dos métricas de calidad de clasificación o recuperación.
- **What it actually means:** La precisión pregunta qué fracción de los elementos marcados era correcta; la exhaustividad (recall) pregunta qué fracción de los elementos relevantes se encontró. Al cambiar el umbral de decisión de un modelo de puntuación fijo, mejorar la exhaustividad suele reducir la precisión y viceversa. Un modelo mejor puede mejorar ambas. La puntuación F1 es su media armónica.
- **Common confusion:** El umbral y la métrica adecuados dependen del costo de cada tipo de error y de la prevalencia de la clase objetivo.
- **Related terms:** Eval Set, Semantic Search, Guardrails

### Prefill
- **Category:** Infrastructure & serving
- **Aliases:** Prefill Phase
- **What it actually means:** La etapa inicial de inferencia que procesa todos los tokens de entrada proporcionados para producir sus representaciones y el estado de atención necesario para la generación autoregresiva posterior.
- **Why it matters:** La estructura del prompt, el tiempo en cola y la reutilización de la caché afectan al costo de procesar la entrada. Esta fase y la decodificación compiten por los recursos de cómputo de formas distintas. Esto influye tanto en el tiempo hasta el primer token como en la planificación del servicio.
- **In practice:** Registra tokens del prompt y latencia de prefill, separa el tiempo en cola del tiempo de ejecución, compara prefijos con y sin caché y prueba prompts largos junto con tráfico de decodificación activo.
- **Common confusion:** El prefill es la etapa de procesamiento del prompt en tiempo de ejecución, no el primer token generado. El primer token solo aparece cuando terminan el prefill y la espera en cola.
- **Learn it:** [Procesamiento inicial y decodificación por separado](../phases/17-infrastructure-and-production/17-disaggregated-prefill-decode/)
- **Related terms:** Decode Phase, KV Cache, Time to First Token (TTFT), Chunked Prefill
- **Sources:** [Sarathi-Serve](https://www.usenix.org/system/files/osdi24-agrawal.pdf); [DistServe](https://arxiv.org/abs/2401.09670)

### Prefix Caching
- **Category:** Infrastructure & serving
- **What it actually means:** Reutilizar bloques de caché KV producidos para un prefijo de tokens idéntico y elegible entre solicitudes, de modo que el sistema de servicio omita el cómputo repetido del prefijo.
- **Why it matters:** Las instrucciones de sistema compartidas, las plantillas o los documentos extensos pueden consumir bastante trabajo de prefill, pero la reutilización solo ayuda cuando coinciden las secuencias de tokens y la elegibilidad de la caché.
- **In practice:** Coloca los tokens estables antes del contenido propio de la solicitud, incluye las versiones del modelo y del tokenizador en la identidad de la caché, aísla el estado sensible por inquilino, vigila la tasa de aciertos y trata el desalojo como algo normal.
- **Common confusion:** El almacenamiento en caché de prefijos reutiliza estado de atención en tiempo de ejecución para prefijos de tokens exactos. El almacenamiento en caché de prompts es un contrato más amplio del proveedor o de la aplicación, y el almacenamiento semántico reutiliza un resultado anterior para una solicitud lo bastante similar.
- **Learn it:** [Optimización de la inferencia](../phases/10-llms-from-scratch/12-inference-optimization/)
- **Related terms:** Prompt Cache, Semantic Cache, KV Cache, Paged KV Cache
- **Sources:** [SGLang](https://arxiv.org/abs/2312.07104)

### Progressive Disclosure
- **Category:** AI-native development
- **What it actually means:** Proporcionar a una persona o a un modelo primero el contexto útil mínimo y revelar luego detalle más profundo cuando la tarea o la evidencia lo requiera.
- **Why it matters:** Limita el ruido y el coste del contexto manteniendo el detalle autorizado disponible bajo demanda.
- **In practice:** Da a un agente de programación primero las reglas del repositorio y un mapa; carga los archivos de implementación completos solo después de que identifique el módulo relevante.
- **Common confusion:** La divulgación progresiva es un acceso por etapas al detalle, no una retención deliberada de información necesaria para una decisión.
- **Learn it:** [Entorno de trabajo para repositorios reales](../phases/14-agent-engineering/41-workbench-for-real-repos/)
- **Related terms:** Context Engineering, Repository Map, Token Budget, Handoff

### Prompt Cache
- **Category:** Prompting & context
- **What it actually means:** Reutilización del cómputo del lado del proveedor o de la aplicación para un prefijo de prompt idéntico o elegible, de modo que la inferencia repetida omita parte del trabajo de preprocesamiento.
- **Why it matters:** Las instrucciones estables y los documentos compartidos extensos pueden salir más baratos o más rápidos entre llamadas repetidas cuando se cumple el contrato de caché del proveedor.
- **In practice:** Coloca el texto de política estable antes del contenido propio de la solicitud, vigila los metadatos de aciertos de caché y trata los fallos de acierto como normales, porque la elegibilidad y la vida útil varían según el proveedor.
- **Common confusion:** El almacenamiento en caché de prompts es un contrato de reutilización del proveedor o de la aplicación que puede usar por dentro el almacenamiento en caché de prefijos. Este último reutiliza estado KV elegible de tokens exactos, y el almacenamiento semántico reutiliza un resultado anterior para una solicitud lo bastante similar.
- **Learn it:** [Almacenamiento de prompts en caché](../phases/11-llm-engineering/15-prompt-caching/)
- **Related terms:** Semantic Cache, Prefix Caching, KV Cache, Time to First Token (TTFT)

### Prompt Engineering
- **Category:** Prompting & context
- **What people say:** Redactar instrucciones para que el modelo siga la tarea.
- **What it actually means:** Diseñar instrucciones, ejemplos, restricciones y requisitos de salida dirigidos al modelo para mejorar su comportamiento en una tarea definida.
- **Common confusion:** La redacción del prompt no puede compensar la falta de evidencia, unos permisos inseguros, contratos de herramientas pobres o la ausencia de evaluación.
- **Learn it:** [Ingeniería de prompts](../phases/11-llm-engineering/01-prompt-engineering/)
- **Related terms:** Context Engineering, Few-Shot, System Prompt, Structured Output

### Prompt Injection
- **Category:** Evaluation & safety
- **What people say:** Una instrucción adversarial que desvía a un modelo.
- **What it actually means:** Un ataque o modo de fallo en el que contenido no confiable influye en un modelo para que ignore las instrucciones previstas, exponga datos, maluse herramientas o tome acciones fuera del objetivo del usuario. El contenido puede llegar directamente del usuario o de forma indirecta a través de páginas recuperadas, archivos, mensajes u output de herramientas.
- **Why it matters:** Los modelos procesan instrucciones y datos por el mismo canal de lenguaje, así que filtrar solo la entrada no puede separar de forma fiable cada instrucción maliciosa del contenido legítimo.
- **In practice:** Trata el contenido externo como no confiable, aíslalo de las instrucciones con autoridad, minimiza los permisos de las herramientas, exige aprobación para escrituras importantes y verifica las salidas y las acciones.
- **Common confusion:** El prompt injection no es técnicamente el mismo mecanismo que la inyección SQL, y un system prompt más fuerte no es una defensa completa.
- **Learn it:** [Defensa contra la inyección de prompts](../phases/14-agent-engineering/27-prompt-injection-defense/)
- **Sources:** [OWASP prompt injection guidance](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- **Related terms:** Least Privilege, Sandbox, Approval Gate, Tool Contract

### Prompt Sensitivity
- **Category:** Prompting & context
- **What it actually means:** Variación en el output del modelo o en su rendimiento medido causada por cambios en la redacción, el orden, el formato o los ejemplos del prompt que conservan la tarea prevista.
- **Why it matters:** Un sistema que funciona con una redacción cómoda puede ser poco fiable para usuarios reales o engañar en la evaluación.
- **In practice:** Crea variantes del prompt semánticamente equivalentes, mide la varianza por caso y conserva las variantes en pruebas de regresión en lugar de optimizar un prompt contra un solo conjunto de evaluación.
- **Common confusion:** La sensibilidad no siempre es un defecto del prompt; puede revelar ambigüedad, robustez débil del modelo, decodificación inestable o una regla de puntuación inadecuada.
- **Related terms:** Prompt Engineering, Eval Set, Regression Test, Few-Shot
- **Sources:** [ProSA](https://aclanthology.org/2024.findings-emnlp.108/)

### Provenance Attestation
- **Category:** Security & governance
- **What it actually means:** Metadatos autenticados y legibles por máquina que vinculan un artefacto a afirmaciones sobre cómo, dónde, cuándo y a partir de qué entradas se produjo.
- **Why it matters:** Permite que las políticas automatizadas y quienes revisan verifiquen las afirmaciones sobre la cadena de suministro en lugar de confiar en una nota de compilación sin firmar.
- **In practice:** Genera una atestación en el sistema de compilación, vincúlala a los resúmenes del artefacto, fírmala con una identidad controlada y compruébala antes del lanzamiento.
- **Common confusion:** Una firma identifica a quien atestigua y protege la integridad; no demuestra que cada afirmación contenida en la atestación sea verdadera.
- **Related terms:** Data Provenance, Reproducible Build, Audit Log, Verification Gate
- **Sources:** [SLSA Software Attestations](https://slsa.dev/spec/v1.2/attestation-model)

### Purpose Limitation
- **Category:** Security & governance
- **What it actually means:** Para datos personales, recogerlos y usarlos solo para fines especificados y explícitos a menos que un uso nuevo tenga una base compatible o autorizada apropiada.
- **Why it matters:** Datos aceptables para un flujo pueden crear riesgo de privacidad y gobernanza si se reutilizan en silencio para entrenamiento, evaluación, personalización o analítica ajena.
- **In practice:** Registra el propósito con cada conjunto de datos, contrasta los pipelines nuevos contra él antes de acceder, separa los usos incompatibles y exige una decisión documentada cuando el propósito cambia.
- **Common confusion:** La limitación de propósito gobierna por qué se usan los datos. La minimización de datos gobierna cuánto datos exige realmente ese propósito.
- **Related terms:** Data Minimization, Data Classification, AI Risk Assessment, Audit Log
- **Sources:** [General Data Protection Regulation, Article 5(1)(b)](https://eur-lex.europa.eu/eli/reg/2016/679/oj)

## Q

### QLoRA
- **Category:** Math & training
- **What people say:** LoRA sobre un modelo base cuantizado.
- **What it actually means:** Un método de ajuste fino eficiente en parámetros que mantiene congelado un modelo base preentrenado en una representación cuantizada de pocos bits, mientras entrena adaptadores LoRA con cómputo de mayor precisión donde hace falta.
- **Why it matters:** Puede reducir la memoria necesaria para adaptar modelos grandes, pero los ahorros y la calidad dependen del modelo, el rango, el optimizador, la longitud de secuencia, el hardware y la implementación.
- **Common confusion:** QLoRA no garantiza una huella de memoria concreta ni una diferencia de calidad fija frente al ajuste fino completo.
- **Learn it:** [Ajuste fino y LoRA](../phases/11-llm-engineering/08-fine-tuning-lora/)
- **Sources:** [QLoRA paper](https://arxiv.org/abs/2305.14314)
- **Related terms:** LoRA (Low-Rank Adaptation), Quantization, Fine-tuning

### Quantization
- **Category:** Models & inference
- **What people say:** Almacenar o calcular valores del modelo con menos bits.
- **What it actually means:** Representar pesos, activaciones o cachés con formatos de menor precisión para reducir memoria, ancho de banda o costo de cómputo. Los métodos difieren en calibración, granularidad, tipo de datos y en si la conversión ocurre antes, durante o después del entrenamiento.
- **Common confusion:** Pasar de un ancho de bits nominal a otro no garantiza la misma relación de memoria o velocidad de extremo a extremo, porque también importan los metadatos, los kernels, las cachés y el soporte del hardware.
- **Related terms:** QLoRA, Mixed Precision, Parameter

## R

### RAG (Retrieval-Augmented Generation)
- **Category:** Retrieval & generation
- **What people say:** Un modelo respondiendo con conocimiento recuperado.
- **What it actually means:** Un patrón de sistema que recupera evidencia relevante para una solicitud y entrega contenido seleccionado a un modelo generativo antes de que responda o actúe. La recuperación puede usar métodos léxicos, vectoriales, estructurados o híbridos.
- **Why it matters:** RAG puede poner a disposición evidencia actual o privada sin codificarla en los pesos del modelo, pero la recuperación y la conexión con la evidencia deben evaluarse por separado.
- **Why it's called that:** La recuperación encuentra evidencia, el aumento añade evidencia seleccionada al contexto y la generación produce la respuesta.
- **Learn it:** [Generación aumentada por recuperación](../phases/11-llm-engineering/06-rag/)
- **Sources:** [Retrieval-Augmented Generation paper](https://arxiv.org/abs/2005.11401)
- **Related terms:** Grounding, Hybrid Retrieval, Reranker, Hallucination

### Rate Limit
- **Category:** AI-native development
- **What it actually means:** Una política que limita solicitudes, tokens, trabajo concurrente u otro recurso dentro de una ventana de tiempo o de una capacidad definidas.
- **Why it matters:** Protege a los proveedores y a tu propio sistema de la sobrecarga, el gasto descontrolado y el uso injusto de recursos.
- **In practice:** Aplica límites de tokens y de concurrencia por inquilino, lee los metadatos de reintento del proveedor y encola o rechaza el trabajo sobrante de forma predecible.
- **Common confusion:** El límite de tasa controla el uso permitido. La contrapresión propaga las restricciones de capacidad posteriores a través del sistema.
- **Related terms:** Backpressure, Retry with Backoff, Circuit Breaker

### ReAct
- **Category:** Agents & tools
- **What it actually means:** Un patrón de agente que intercala razonamiento de la tarea, una acción concreta y una observación devuelta por el entorno antes de decidir el siguiente paso.
- **Why it matters:** La realimentación del entorno puede corregir suposiciones y anclar las decisiones posteriores, en lugar de obligar al modelo a completar toda la tarea solo con su generación interna.
- **In practice:** Expón un conjunto pequeño de herramientas tipadas, devuelve observaciones concisas, acota el bucle y verifica el artefacto final en lugar de almacenar trazas privadas de razonamiento.
- **Common confusion:** ReAct es un patrón de prompting y control, no una garantía de autonomía, corrección o uso seguro de herramientas.
- **Related terms:** Agent, Function Calling, Planning, Grounding
- **Sources:** [ReAct](https://arxiv.org/abs/2210.03629)

### Readiness Probe
- **Category:** Reliability & operations
- **What it actually means:** Un diagnóstico que indica a la capa que enruta el tráfico si una instancia del servicio puede aceptar solicitudes en ese momento.
- **Why it matters:** Un proceso puede estar vivo mientras su modelo no está cargado, sus dependencias no están disponibles o su calentamiento no ha terminado; enviar tráfico demasiado pronto produce fallos evitables.
- **In practice:** Comprueba las dependencias mínimas para servir, marca la disponibilidad como fallida durante el arranque y el vaciado de conexiones, mantén la sonda barata y no reinicies el proceso solo porque la disponibilidad sea falsa.
- **Common confusion:** La disponibilidad controla la elegibilidad para recibir tráfico. La prueba de vida decide si el proceso debe reiniciarse, y ninguna de las dos demuestra que cada respuesta del modelo vaya a ser correcta.
- **Learn it:** [Aplicación con LLM en producción](../phases/11-llm-engineering/13-production-app/)
- **Related terms:** Autoscaling, Model Serving, Availability, Graceful Degradation
- **Sources:** [Kubernetes Liveness, Readiness, and Startup Probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/)

### Recall@K
- **Category:** Retrieval & generation
- **What it actually means:** Para una consulta, Recall@K es `|elementos relevantes que intersectan el top k| / |elementos relevantes|`. Una puntuación de conjunto de datos agrega esos valores por consulta bajo una regla declarada.
- **Why it matters:** Indica si una etapa de recuperación entrega suficientes candidatos relevantes a la generación o a la reordenación posterior.
- **In practice:** Define los juicios de relevancia, el valor de k, el método de agregación y una política para las consultas sin elementos relevantes juzgados, e inspecciona después las consultas con cero evidencia recuperada.
- **Common confusion:** Un Recall@K alto no significa que el primer resultado sea bueno, que la clasificación esté bien ordenada ni que la respuesta final se apoye en evidencia. Las consultas sin elementos relevantes exigen una política explícita de exclusión o de valor asignado porque el denominador es cero.
- **Related terms:** Precision & Recall, Eval Set, Reranker, Approximate Nearest Neighbor (ANN)
- **Sources:** [BEIR](https://openreview.net/forum?id=wCu6T5xFjeJ)

### Reciprocal Rank Fusion (RRF)
- **Category:** Retrieval & generation
- **What it actually means:** Un método de fusión de clasificaciones que combina varias listas de resultados sumando contribuciones que decrecen con la posición de cada elemento en cada lista.
- **Why it matters:** Puede fusionar clasificaciones léxicas, densas o de varias consultas sin suponer que sus puntuaciones brutas comparten la misma escala.
- **In practice:** Recupera listas de candidatos independientes, elimina duplicados por una identidad estable de documento, aplica una única constante de fusión versionada y evalúa frente a cada recuperador individual.
- **Common confusion:** RRF combina las posiciones que ocupa cada resultado en las listas, no los embeddings ni las puntuaciones de relevancia. No puede recuperar un elemento que no aparezca en ninguna de las listas.
- **Related terms:** Hybrid Retrieval, BM25, Dense Retrieval, Reranker
- **Sources:** [Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods](https://dl.acm.org/doi/10.1145/1571941.1572114)

### Red Teaming
- **Category:** Security & governance
- **What it actually means:** Un proceso estructurado de pruebas adversariales en el que personas autorizadas buscan fallos usando objetivos, suposiciones de amenaza, casos y evidencia documentados.
- **Why it matters:** Las pruebas de calidad ordinarias rara vez exploran cómo se comporta un sistema bajo manipulación, mal uso, objetivos en conflicto o intentos decididos de eludir controles.
- **In practice:** Deriva los ataques a partir de un modelo de amenazas, ejecútalos en un entorno aislado, registra casos reproducibles, corrige por capas y convierte los fallos confirmados en evaluaciones de regresión.
- **Common confusion:** Una lista de prompts de jailbreak no es un programa completo de pruebas adversariales, y estas pruebas no pueden demostrar que no existan fallos desconocidos.
- **Related terms:** Threat Model, Guardrails, Prompt Injection, Eval Set
- **Sources:** [Red Teaming Language Models with Language Models](https://arxiv.org/abs/2202.03286)

### Regression Test
- **Category:** AI-native development
- **What it actually means:** Una comprobación repetible que protege un comportamiento conocido como correcto, sobre todo después de cambios en el código, el prompt, el modelo, la recuperación o las herramientas.
- **Why it matters:** Los cambios en sistemas de IA pueden mejorar la calidad media mientras reintroducen en silencio un fallo que estaba corregido.
- **In practice:** Convierte un incidente corregido de inyección de prompts en un caso de evaluación permanente que debe superarse antes del siguiente despliegue.
- **Common confusion:** Una prueba de regresión guarda un comportamiento esperado concreto. Un benchmark amplio estima el rendimiento sobre una distribución de tareas más amplia.
- **Learn it:** [Desarrollo de agentes guiado por evaluaciones](../phases/14-agent-engineering/30-eval-driven-agent-development/)
- **Related terms:** Eval Set, Verification Gate, Patch, Evaluation (Eval)

### ReLU
- **Category:** Math & training
- **What people say:** Una función de activación simple.
- **What it actually means:** Rectified Linear Unit, definida como `f(x) = max(0, x)`. Es barata y tiene una rama positiva que no se satura, aunque los gradientes nulos en entradas negativas pueden dejar unidades inactivas.
- **Related terms:** Activation Function, Gradient, CNN (Convolutional Neural Network)

### Repository Instructions
- **Category:** AI-native development
- **What it actually means:** Una guía versionada con el control de cambios que indica a los agentes de programación cómo está organizado un repositorio, qué comandos y convenciones se aplican, qué límites respetar y cómo verificar el trabajo.
- **Why it matters:** Convierte el conocimiento informal repetido en contexto local que viaja con el código y puede variar según el subproyecto.
- **In practice:** Mantén un `AGENTS.md` en la raíz del repositorio, añade archivos más concretos para los subdirectorios e incluye reglas exactas de compilación, pruebas, archivos generados, seguridad y contribución.
- **Common confusion:** Las instrucciones del repositorio complementan el código fuente y la documentación humana; no anulan la petición actual del usuario ni garantizan que un agente las siga correctamente.
- **Related terms:** Repository Map, Scope Contract, Coding Agent, Progressive Disclosure
- **Sources:** [AGENTS.md specification](https://agents.md/)

### Repository Map
- **Category:** AI-native development
- **What it actually means:** Una descripción compacta y mantenida al día de los directorios importantes de un repositorio, los límites de propiedad, los puntos de entrada, los comandos de compilación, las pruebas, los archivos generados y las instrucciones locales.
- **Why it matters:** Ayuda a un agente de programación a encontrar la evidencia correcta antes de cargar archivos grandes o de editar el subsistema equivocado.
- **In practice:** Genera un índice a partir del árbol y de los manifiestos y enriquécelo con notas autorizadas sobre los límites entre módulos y los comandos de validación.
- **Common confusion:** Un árbol de archivos en bruto muestra nombres. Un mapa del repositorio explica qué rutas importan y cómo se relacionan con una tarea.
- **Learn it:** [Memoria y estado del repositorio](../phases/14-agent-engineering/34-repo-memory-and-state/)
- **Related terms:** Coding Agent, Progressive Disclosure, Scope Contract, Context Engineering

### Reproducible Build
- **Category:** AI-native development
- **What it actually means:** Una compilación cuyas fuentes, entorno e instrucciones declarados se pueden volver a ejecutar de forma independiente para producir bit a bit los mismos artefactos especificados.
- **Why it matters:** Hace que el artefacto se pueda verificar más allá de la máquina o del agente que lo produjo y expone entradas de compilación ocultas.
- **In practice:** Fija las cadenas de herramientas y las dependencias, elimina marcas de tiempo y orden inestable, registra el entorno y después compara los resúmenes de los artefactos reconstruidos de forma independiente.
- **Common confusion:** Una compilación que tiene éxito dos veces es evidencia repetible, pero la reproducibilidad exige las condiciones de independencia declaradas y salidas idénticas.
- **Related terms:** Repository Instructions, Verification Gate, Provenance Attestation, Software Bill of Materials (SBOM)
- **Sources:** [Reproducible Builds definition](https://reproducible-builds.org/docs/definition/)

### Reranker
- **Category:** Retrieval & generation
- **What it actually means:** Un modelo o una función de puntuación de segunda etapa que reordena un conjunto pequeño de candidatos usando una comparación más rica entre la consulta y cada candidato.
- **Why it matters:** La recuperación rápida de primera etapa maximiza la cobertura de candidatos, mientras que la reordenación puede mejorar qué evidencia llega a una ventana de contexto limitada.
- **In practice:** Recupera 50 candidatos con búsqueda híbrida, puntúa cada par de consulta y documento con un codificador cruzado y pasa los 5 fragmentos principales con respaldo a la generación.
- **Common confusion:** Un modelo de reordenación no busca en todo el corpus. Solo cambia el orden de los resultados que ya encontró el sistema de recuperación.
- **Related terms:** Hybrid Retrieval, Semantic Search, RAG (Retrieval-Augmented Generation)

### Retry Budget
- **Category:** Reliability & operations
- **What it actually means:** Un límite sobre el tráfico de reintentos, normalmente expresado en relación con las solicitudes originales o sobre una ventana de tiempo, que impide que los reintentos consuman capacidad ilimitada.
- **Why it matters:** Cuando una dependencia se ralentiza o falla, los reintentos sin límite multiplican la carga justo cuando el sistema tiene menos capacidad sobrante.
- **In practice:** Cuenta los reintentos aparte de los primeros intentos, acótalos por servicio y por inquilino, respeta los plazos, usa espera progresiva con variación aleatoria y deja de reintentar los fallos no transitorios o no idempotentes.
- **Common confusion:** El presupuesto de reintentos limita los intentos extra. El presupuesto de error mide la falta de fiabilidad visible para el usuario que permite un objetivo de nivel de servicio.
- **Related terms:** Retry with Backoff, Error Budget, Rate Limit, Admission Control
- **Sources:** [Google SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/)

### Retry with Backoff
- **Category:** AI-native development
- **What it actually means:** Repetir una operación transitoria fallida tras retrasos progresivamente mayores, normalmente con variación aleatoria y un límite estricto de reintentos.
- **Why it matters:** Los reintentos inmediatos y sincronizados pueden empeorar una caída del servicio, consumir los límites de tasa y duplicar efectos secundarios.
- **In practice:** Reintenta un tiempo de espera agotado del proveedor tras retrasos exponenciales acotados, respeta las indicaciones de reintento del servidor y reutiliza una clave de idempotencia para cualquier escritura.
- **Common confusion:** No reintentes errores permanentes de validación o permisos, y no reintentes operaciones no idempotentes sin una estrategia contra duplicados.
- **Related terms:** Idempotency, Rate Limit, Circuit Breaker, Backpressure

### Reviewer Agent
- **Category:** AI-native development
- **What it actually means:** Un agente asignado a inspeccionar el artefacto o la decisión de otro agente contra criterios explícitos y a devolver hallazgos o un veredicto.
- **Why it matters:** La separación de roles puede detectar omisiones, pero solo ayuda cuando quien revisa recibe evidencia independiente y una rúbrica concreta.
- **In practice:** Cuando un agente produce un parche, da a un revisor separado el diff, el contrato de alcance, las reglas del repositorio y la salida de las pruebas, y exige hallazgos ligados a líneas concretas.
- **Common confusion:** Una segunda llamada al modelo no es automáticamente independiente ni correcta. Contexto compartido, sesgo del modelo y criterios vagos pueden reproducir el mismo error.
- **Learn it:** [Agente revisor](../phases/14-agent-engineering/39-reviewer-agent/)
- **Related terms:** Coding Agent, Verification Gate, Scope Contract, LLM-as-a-Judge

### RLHF (Reinforcement Learning from Human Feedback)
- **Category:** Math & training
- **What people say:** Entrenar un modelo a partir de preferencias humanas.
- **What it actually means:** Una familia de pipelines que usa la retroalimentación humana para aprender una señal de recompensa o de preferencia y luego optimiza la política de un modelo frente a esa señal. Las implementaciones varían y no tienen por qué usar el mismo algoritmo de aprendizaje por refuerzo.
- **Common confusion:** RLHF optimiza una aproximación aprendida de la retroalimentación recogida. No garantiza una alineación amplia con cada usuario o situación.
- **Learn it:** [Aprendizaje por refuerzo con retroalimentación humana](../phases/10-llms-from-scratch/07-rlhf/)
- **Sources:** [InstructGPT paper](https://arxiv.org/abs/2203.02155)
- **Related terms:** DPO (Direct Preference Optimization), SFT (Supervised Fine-Tuning), Alignment

### Rollback
- **Category:** Reliability & operations
- **What it actually means:** Restaurar un despliegue o una configuración que se conocían de antes cuando el lanzamiento actual incumple criterios operativos, de calidad o de seguridad.
- **Why it matters:** Los cambios de agentes y modelos pueden fallar en producción a pesar de la evaluación previa al despliegue, así que la recuperación debe diseñarse antes de ampliar el despliegue.
- **In practice:** Conserva artefactos y configuración versionados, define los disparadores de la vuelta atrás, ensaya el comando y sus implicaciones sobre los datos, y verifica la salud del servicio tras la restauración.
- **Common confusion:** La vuelta atrás del código no revierte automáticamente migraciones de bases de datos, efectos secundarios externos, salidas en caché ni datos escritos por el lanzamiento defectuoso.
- **Related terms:** Canary Release, Checkpoint, Regression Test, Durable Execution
- **Sources:** [Kubernetes Deployments: Rolling Back](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment)

### ROUGE
- **Category:** Evaluation & safety
- **What people say:** Una métrica de solapamiento con referencia usada a menudo para resúmenes.
- **What it actually means:** Una familia de métricas que compara el texto generado con un texto de referencia usando unidades como el solapamiento de n-gramas o la subsecuencia común más larga.
- **Common confusion:** El solapamiento superficial puede perder la equivalencia semántica y puede premiar la redacción copiada sin demostrar calidad factual.
- **Related terms:** Evaluation (Eval), Precision & Recall, LLM-as-a-Judge

## S

### Sandbox
- **Category:** Agents & tools
- **What it actually means:** Un entorno de ejecución aislado que restringe el acceso del agente a archivos, procesos, destinos de red, credenciales y recursos del host.
- **Why it matters:** El código generado y las llamadas a herramientas pueden estar mal o ser maliciosos. El aislamiento limita su alcance y hace práctica la verificación desechable.
- **In practice:** Ejecuta las pruebas en un contenedor efímero con una base de solo lectura, un espacio de trabajo escribible acotado, sin secretos de producción y con una lista explícita de destinos de red permitidos.
- **Common confusion:** Un sandbox reduce el impacto. No establece que el código de dentro sea correcto o inofensivo.
- **Learn it:** [Entornos de ejecución de agentes en producción](../phases/14-agent-engineering/29-production-runtimes/)
- **Related terms:** Least Privilege, Approval Gate, Coding Agent, Guardrails

### Saturation
- **Category:** Reliability & operations
- **What it actually means:** El grado en que un recurso o servicio con capacidad limitada la ha agotado, incluido el trabajo en cola que no puede comenzar a tiempo.
- **Why it matters:** La utilización por sí sola puede parecer aceptable mientras la memoria, los espacios de los aceleradores, la profundidad de la cola o una cuota posterior ya están limitando el rendimiento útil.
- **In practice:** Identifica cada recurso crítico, mide el trabajo activo y en espera, relaciona la saturación con la latencia de cola y los errores, y alerta antes de que la cola entre en un régimen de crecimiento inestable.
- **Common confusion:** La saturación no es un porcentaje universal. El recurso limitante y su comportamiento de colas dependen de la carga de trabajo y de la arquitectura.
- **Related terms:** Observability, Autoscaling, Backpressure, Tail Latency
- **Sources:** [Google SRE: Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/)

### Scope Contract
- **Category:** AI-native development
- **What it actually means:** Un acuerdo concreto que define el objetivo de una tarea, las superficies permitidas y prohibidas, los artefactos esperados, los requisitos de verificación y las condiciones de parada.
- **Why it matters:** Impide que un agente convierta una corrección acotada en un refactor irrevisable o que declare la tarea terminada sin evidencia.
- **In practice:** Establece que solo puede cambiar el módulo del analizador y sus pruebas, que las API públicas deben mantener la compatibilidad y que la suite de pruebas indicada debe pasar.
- **Common confusion:** Una descripción de tarea dice qué quieres. Un contrato de alcance también define límites y pruebas.
- **Learn it:** [Contratos de alcance](../phases/14-agent-engineering/36-scope-contracts/)
- **Related terms:** Coding Agent, Patch, Verification Gate, Handoff

### Self-Attention
- **Category:** Models & inference
- **What people say:** Tokens decidiendo qué otros tokens importan.
- **What it actually means:** Mecanismo de atención que obtiene las consultas, las claves y los valores de la misma representación de una secuencia. Normaliza las puntuaciones de similitud ajustadas por escala y las usa para combinar los valores. Las máscaras causales, de relleno o locales, entre otras, limitan qué posiciones pueden intervenir.
- **Why it matters:** Construye representaciones de tokens sensibles al contexto, pero el patrón de atención permitido depende de la arquitectura.
- **Common confusion:** No todo token puede atender a cualquier otro en todo momento. Los modelos causales y dispersos restringen las conexiones de forma intencional.
- **Learn it:** [Autoatención desde cero](../phases/07-transformers-deep-dive/02-self-attention-from-scratch/)
- **Related terms:** Attention, Transformer, Context Window

### Semantic Cache
- **Category:** AI-native development
- **What it actually means:** Una caché que reutiliza un resultado anterior cuando se considera que una solicitud nueva es lo bastante similar bajo una representación y un umbral elegidos.
- **Why it matters:** Puede reducir latencia y costo para intenciones repetidas, pero una coincidencia incorrecta puede devolver una salida obsoleta o inadecuada para el usuario.
- **In practice:** Guarda en caché respuestas de preguntas frecuentes de bajo riesgo por intención normalizada, incluye el inquilino y la versión de la política en la clave, y rodea la caché para las solicitudes personalizadas o sensibles al tiempo.
- **Common confusion:** La similitud semántica no garantiza que dos solicitudes tengan la misma respuesta correcta. El almacenamiento semántico reutiliza un resultado anterior; el almacenamiento en caché de prefijos reutiliza estado KV de tokens exactos, y el de prompts sigue las reglas de elegibilidad del proveedor o de la aplicación.
- **Related terms:** Prompt Cache, Embedding, Cost per Successful Task, Grounding

### Semantic Search
- **Category:** Retrieval & generation
- **What people say:** Búsqueda por significado en vez de palabras exactas.
- **What it actually means:** Método de búsqueda que representa la consulta y los posibles resultados en un mismo espacio de embeddings y los ordena según la similitud entre sus vectores.
- **Why it matters:** Puede recuperar paráfrasis y texto relacionado conceptualmente, pero los identificadores exactos y las cadenas poco comunes pueden seguir necesitando búsqueda léxica.
- **Related terms:** Embedding, Hybrid Retrieval, Vector Database, Reranker

### Separation of Duties
- **Category:** Security & governance
- **What it actually means:** Dividir responsabilidades o autoridad en conflicto entre roles independientes, de forma que un solo principal no pueda completar una acción de alto riesgo sin otra decisión autorizada.
- **Why it matters:** Una cuenta comprometida o un agente que se equivoca no debería poder proponer, aprobar, ejecutar y ocultar el mismo cambio con consecuencias.
- **In practice:** Separa la creación de artefactos de la aprobación de los lanzamientos, usa identidades distintas, conserva ambas decisiones en el registro de auditoría y define el acceso de emergencia con revisión posterior.
- **Common confusion:** La separación de funciones trata de la autoridad en conflicto, no de repartir trabajo entre varias personas o agentes que comparten las mismas credenciales.
- **Related terms:** Approval Gate, Reviewer Agent, Audit Log, Least Privilege
- **Sources:** [NIST SP 800-53 Rev. 5](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)

### Service Level Indicator (SLI)
- **Category:** Reliability & operations
- **What it actually means:** Una medida cuantitativa del comportamiento del servicio en un límite relevante para el usuario, como la proporción de solicitudes exitosas o la latencia por debajo de un umbral.
- **Why it matters:** Las conversaciones sobre fiabilidad se vuelven accionables solo cuando el comportamiento observado, los eventos elegibles y el punto de medición son explícitos.
- **In practice:** Define el numerador, el denominador, las exclusiones, la fuente de datos y la ventana de agregación, y comprueba que el indicador siga un resultado que los usuarios realmente experimentan.
- **Common confusion:** Un SLI es la medición. Un SLO es el objetivo aplicado a esa medición durante un periodo definido.
- **Related terms:** Service Level Objective (SLO), Availability, Tail Latency, Observability
- **Sources:** [Google SRE: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)

### Service Level Objective (SLO)
- **Category:** Reliability & operations
- **What it actually means:** Un rango de objetivo o un umbral para un indicador de nivel de servicio sobre una población y una ventana de medición declaradas.
- **Why it matters:** Traduce un resultado esperado por el usuario en un límite operativo para la monitorización, la capacidad, el riesgo de los lanzamientos y las decisiones ante incidentes.
- **In practice:** Elige un indicador que importe a los usuarios, fija el objetivo a partir de las necesidades del producto y no del rendimiento actual, define la ventana y las exclusiones y ata una política de presupuesto de error.
- **Common confusion:** Un SLO es un objetivo interno de fiabilidad. Un acuerdo de nivel de servicio contractual puede incluir remedios y usar definiciones distintas.
- **Learn it:** [Métricas de inferencia y rendimiento útil](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Service Level Indicator (SLI), Error Budget, Availability, Goodput
- **Sources:** [Google SRE: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/)

### SFT (Supervised Fine-Tuning)
- **Category:** Math & training
- **What people say:** Entrenar con ejemplos de entrada y salidas deseadas.
- **What it actually means:** Ajuste fino de un modelo preentrenado con pares de entrada y respuesta deseada, para que aprenda el comportamiento demostrado bajo la distribución de entrenamiento.
- **Common confusion:** El SFT puede adaptar muchos comportamientos más allá del chat, y la calidad de los ejemplos determina qué comportamiento se refuerza.
- **Related terms:** Fine-tuning, DPO (Direct Preference Optimization), RLHF (Reinforcement Learning from Human Feedback)

### Shadow Traffic
- **Category:** Reliability & operations
- **What it actually means:** Una copia del tráfico de solicitudes en producción enviada a un sistema candidato para observarlo, mientras la respuesta del candidato queda fuera de la ruta principal hacia el usuario. Como la solicitud copiada se ejecuta igualmente, sus efectos secundarios deben aislarse.
- **Why it matters:** Expone al candidato a formas y cargas reales de entrada limitando el impacto en los usuarios, lo que puede revelar fallos ausentes de las pruebas sintéticas.
- **In practice:** Quita o anonimiza los campos sensibles, dirige las herramientas y dependencias a destinos aislados o sin efecto, bloquea las escrituras en los límites de capacidad, conserva la correlación de solicitudes e impide que la carga duplicada compita con el tráfico de usuarios.
- **Common confusion:** Mantener la respuesta del candidato fuera de la ruta principal no vuelve la ejecución libre de efectos secundarios. Un lanzamiento canario se diferencia porque atiende a usuarios reales desde el candidato para una proporción controlada del tráfico.
- **Learn it:** [Despliegues en paralelo, de prueba limitada y progresivos](../phases/17-infrastructure-and-production/20-shadow-canary-progressive/)
- **Related terms:** Canary Release, Evaluation (Eval), Trace, Model Serving
- **Sources:** [Istio Traffic Mirroring](https://istio.io/latest/docs/tasks/traffic-management/mirroring/)

### Shared Embedding Space
- **Category:** Multimodal systems
- **What it actually means:** Un espacio vectorial común en el que las representaciones de distintas modalidades se pueden comparar con la misma función de similitud.
- **Why it matters:** Permite la recuperación y el emparejamiento entre modalidades, como encontrar imágenes a partir de texto, sin exigir que ambos elementos compartan una representación sin procesar.
- **In practice:** Entrena negativos emparejados y no emparejados de forma deliberada, normaliza los vectores cuando el objetivo lo exige, evalúa la recuperación en ambas direcciones e inspecciona el rendimiento por subgrupo e idioma.
- **Common confusion:** Compartir una dimensión vectorial no crea un espacio semántico compartido. El objetivo de entrenamiento y los datos deben establecer la comparabilidad entre modalidades.
- **Learn it:** [Preentrenamiento contrastivo de CLIP](../phases/12-multimodal-ai/02-clip-contrastive-pretraining/)
- **Related terms:** Embedding, Cosine Similarity, Modality Alignment, Semantic Search
- **Sources:** [Learning Transferable Visual Models From Natural Language Supervision](https://proceedings.mlr.press/v139/radford21a.html)

### Skill Bundle
- **Category:** Agents & tools
- **What it actually means:** El directorio de skill instalable completo, con `SKILL.md` y cada referencia, script, recurso, dato de prueba o archivo complementario que requiera el flujo de trabajo.
- **Why it matters:** Copiar solo el archivo de entrada puede dejar instrucciones que parecen válidas pero apuntan a recursos que faltan, o perder el código determinista del que depende el flujo de trabajo.
- **In practice:** Instala el árbol como una sola unidad, registra hashes y la revisión de origen, valida la copia instalada y muestra las colisiones antes de reemplazar un paquete existente.
- **Common confusion:** `SKILL.md` es el punto de entrada, no necesariamente el artefacto completo.
- **Learn it:** [Evaluación, empaquetado y portabilidad de habilidades](../phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/)
- **Related terms:** Agent Skill, Skill Catalog, Reproducible Build, Provenance Attestation
- **Sources:** [Agent Skills specification](https://agentskills.io/specification)

### Skill Catalog
- **Category:** Agents & tools
- **What it actually means:** El inventario compacto visible para el modelo de las habilidades elegibles, que normalmente contiene metadatos de enrutamiento como el nombre, la descripción y un identificador de origen interno, en lugar del cuerpo completo de cada habilidad.
- **Why it matters:** Un catálogo permite a un agente descubrir procedimientos relevantes sin cargar cada paquete instalado en el contexto de trabajo.
- **In practice:** Valida los paquetes primero, aplica una política explícita para nombres duplicados, mide el presupuesto del catálogo serializado y conserva diagnósticos para las entradas abreviadas, omitidas u ocultas.
- **Common confusion:** Una entrada del catálogo significa que la habilidad se puede descubrir. No significa que su cuerpo esté activo ni que sus herramientas estén autorizadas.
- **Learn it:** [Descubrimiento de habilidades y divulgación progresiva](../phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/)
- **Related terms:** Skill Discovery, Skill Invocation, Progressive Disclosure, Token Budget
- **Sources:** [Agent Skills specification](https://agentskills.io/specification)

### Skill Discovery
- **Category:** Agents & tools
- **What it actually means:** Un pipeline de tiempo de ejecución que busca en las raíces configuradas, identifica directorios de habilidades candidatos, valida su contrato de paquete, adjunta alcance y procedencia, resuelve colisiones y publica las entradas elegibles del catálogo.
- **Why it matters:** Un descubrimiento determinista hace diagnosticables los paquetes que faltan, están mal formados, quedan ocultos o son inseguros antes de que empiece el enrutamiento del modelo.
- **In practice:** Declara los ámbitos de búsqueda y el comportamiento ante duplicados, decide cómo se tratan los enlaces simbólicos, rechaza las salidas de recursos y registra por qué se aceptó o rechazó cada candidato.
- **Common confusion:** El descubrimiento de habilidades no es una búsqueda recursiva ilimitada de archivos llamados `SKILL.md`; las ubicaciones de instalación y la precedencia son política del tiempo de ejecución.
- **Learn it:** [Descubrimiento de habilidades y divulgación progresiva](../phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/)
- **Related terms:** Skill Catalog, Skill Bundle, Progressive Disclosure, Trust Boundary
- **Sources:** [Agent Skills client implementation guide](https://agentskills.io/client-implementation/adding-skills-support)

### Skill Invocation
- **Category:** Agents & tools
- **What it actually means:** El proceso mediado por el tiempo de ejecución en el que una persona, un modelo, una aplicación u otra habilidad elegible selecciona una skill e introduce sus instrucciones en el contexto de trabajo.
- **Why it matters:** El acceso explícito del usuario, el enrutamiento implícito del modelo, la activación, la vinculación de argumentos, el permiso de las herramientas y la ejecución son decisiones separadas con modos de fallo distintos.
- **In practice:** Define la política de quien invoca, evalúa las descripciones con peticiones positivas y casi erróneas, registra la identidad del paquete seleccionado y mantiene los campos de invocación propios del host en adaptadores probados.
- **Common confusion:** La invocación activa instrucciones. No ejecuta automáticamente un comando ni rodea la política de aprobación y del aislamiento.
- **Learn it:** [Invocación y selección de habilidades](../phases/13-tools-and-protocols/25-skill-invocation-and-routing/)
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
- **What it actually means:** Un inventario estructurado de los componentes de software y sus relaciones asociados a un producto o artefacto, que a menudo incluye versiones, proveedores, licencias e identificadores.
- **Why it matters:** Necesitas un inventario de componentes para evaluar dependencias afectadas, obligaciones de licencias y exposición de la cadena de suministro cuando el software cambia o surgen vulnerabilidades.
- **In practice:** Genera el SBOM durante una compilación de confianza, asígnalo al artefacto de lanzamiento, compruébalo en las verificaciones de política y actualízalo cada vez que cambien las dependencias o el empaquetado.
- **Common confusion:** Un SBOM es un inventario, no una prueba de que los componentes sean seguros, estén correctamente licenciados o estén realmente presentes, salvo que la generación y la procedencia sean de confianza.
- **Related terms:** Provenance Attestation, Reproducible Build, Data Provenance, Audit Log
- **Sources:** [SPDX 3.0.1 specification](https://spdx.github.io/spdx-spec/v3.0/)

### Speculative Decoding
- **Category:** Models & inference
- **What it actually means:** Un método de inferencia en el que un proceso de borrador más barato propone varios tokens y el modelo objetivo puntúa esas posiciones del borrador en paralelo. En variantes de muestreo exacto, una regla de aceptación y corrección preserva la distribución de salida del modelo objetivo.
- **Why it matters:** Puede reducir el trabajo serial de decodificación del modelo objetivo cuando los borradores se aceptan, sin requerir cambios en los pesos entrenados del modelo objetivo.
- **In practice:** Mide la tasa de aceptación y la latencia de extremo a extremo con prompts reales, incluye el costo adicional del modelo de borrador y verifica que la implementación conserve la distribución de decodificación prevista.
- **Common confusion:** La decodificación especulativa no es un enrutamiento de modelo ordinario ni un autocompletado sin verificar. Las variantes exactas conservan la distribución del objetivo mediante aceptación y corrección, mientras que las aproximadas pueden cambiar esa garantía por velocidad.
- **Related terms:** Autoregressive, KV Cache, Decoding Strategy, Tokens per Second (TPS)
- **Sources:** [Fast Inference from Transformers via Speculative Decoding](https://proceedings.mlr.press/v202/leviathan23a.html)

### Stateless MCP
- **Category:** Agents & tools
- **What it actually means:** El modelo de petición de MCP 2026-07-28 en el que cada petición incluye la versión del protocolo y las capacidades del cliente en `params._meta`, mientras que los resultados llevan un `resultType` explícito; no hay estado del protocolo asociado a un saludo de inicialización, a una conexión o a un `Mcp-Session-Id`.
- **Why it matters:** Cualquier proceso puede validar y procesar una petición a partir de su contenido y de su contexto de autorización, lo que evita una afinidad de conexión oculta y facilita razonar sobre el enrutamiento horizontal.
- **In practice:** Implementa `server/discover`, reconstruye los metadatos de la petición en cada llamada, valida las cabeceras de transporte contra el cuerpo JSON-RPC y pasa los identificadores de aplicación emitidos por el servidor como argumentos de herramienta ordinarios cuando se requiera continuidad.
- **Common confusion:** El MCP sin estado elimina sesiones del protocolo, no el estado de la aplicación, las conexiones de transporte, las respuestas en flujo continuo, las tareas ni los identificadores explícitos.
- **Learn it:** [Fundamentos de MCP](../phases/13-tools-and-protocols/06-mcp-fundamentals/)
- **Related terms:** MCP (Model Context Protocol), Multi Round-Trip Request (MRTR), Tool Contract, Idempotency
- **Sources:** [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog); [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)

### Stochastic Gradient Descent (SGD)
- **Category:** Math & training
- **Aliases:** SGD
- **What it actually means:** Una familia de optimizadores que actualiza los parámetros a partir de un gradiente estimado sobre un ejemplo o un minilote muestreado, en lugar de usar todo el conjunto de entrenamiento.
- **Why it matters:** Es el punto de partida para entender el ruido del gradiente, el momento, el escalado de los lotes y los optimizadores adaptativos del entrenamiento moderno.
- **In practice:** Registra cómo se forman los lotes, la tasa de aprendizaje y su evolución, y el momento si lo usas. Compara los resultados de validación con el mismo número de actualizaciones o de tokens.
- **Common confusion:** En la práctica, SGD suele referirse al descenso de gradiente estocástico por minilotes. No hay una regla universal para ajustar la tasa de aprendizaje al tamaño del lote.
- **Related terms:** Gradient Descent, Batch Size, Learning Rate, Optimizer
- **Sources:** [Optimization Methods for Large-Scale Machine Learning](https://arxiv.org/abs/1606.04838); [Accurate, Large Minibatch SGD](https://arxiv.org/abs/1706.02677)

### Stop Sequence
- **Category:** Models & inference
- **What it actually means:** Un token o un patrón de texto especificado por la aplicación que hace que la generación se detenga cuando el sistema de decodificación lo encuentra.
- **Why it matters:** Las secuencias de parada delimitan protocolos de salida y generación por partes sin esperar a que el modelo decida semánticamente que ha terminado.
- **In practice:** Elige delimitadores no ambiguos, prueba la tokenización y las coincidencias parciales en flujo continuo, y aplica igualmente la validación de longitud de la salida y del esquema.
- **Common confusion:** Una secuencia de parada es una condición mecánica de la decodificación, no una prueba de que la respuesta esté completa ni de que se haya cumplido el objetivo de un agente.
- **Related terms:** Decoding Strategy, Structured Output, Token, Termination Condition
- **Sources:** [Transformers text-generation documentation](https://huggingface.co/docs/transformers/main/en/main_classes/text_generation)

### Streaming
- **Category:** Models & inference
- **What people say:** Mostrar el output a medida que se genera.
- **What it actually means:** Entregar eventos de respuesta incrementales antes de que el resultado completo esté listo. Un flujo puede contener texto de tokens, diferencias estructuradas, argumentos de llamadas a herramientas, metadatos de uso o eventos de estado según la API.
- **Why it matters:** Mejora la sensación de rapidez, pero no reduce el tiempo real que el modelo tarda en producir una respuesta completa.
- **Common confusion:** El transporte de red, la forma de los eventos y los límites de cada fragmento son propios de cada proveedor y no hay garantía de que coincidan con palabras ni con tokens.
- **Learn it:** [Aplicación con LLM en producción](../phases/11-llm-engineering/13-production-app/)
- **Related terms:** Time to First Token (TTFT), Autoregressive, Observability

### Structured Output
- **Category:** Agents & tools
- **What it actually means:** Salida del modelo restringida o validada contra un esquema legible por máquina, de forma que el código de la aplicación consuma campos sin interpretar prosa libre.
- **Why it matters:** Reduce la ambigüedad de formato en el límite entre el modelo y el software, y habilita la validación y los reintentos a nivel de campo.
- **In practice:** Exige un resultado de triaje de incidente con una enumeración de severidad permitida, una lista de evidencia y un motivo de escalamiento que puede ser nulo, y rechaza cualquier respuesta que no cumpla el esquema.
- **Common confusion:** Una salida válida según el esquema puede seguir conteniendo valores incorrectos. La estructura no es verificación factual.
- **Learn it:** [Salidas estructuradas](../phases/11-llm-engineering/03-structured-outputs/)
- **Related terms:** Function Calling, Tool Contract, Verification Gate

### Swarm
- **Category:** Agents & tools
- **What people say:** Muchos agentes colaborando sin un controlador fijo.
- **What it actually means:** Un patrón multiagente de coordinación laxa en el que las decisiones locales de los agentes y el intercambio de mensajes producen un comportamiento a nivel de sistema. El término se usa de forma inconsistente, así que la topología real, la propiedad del estado y las reglas de terminación deben especificarse.
- **Common confusion:** Varios agentes con nombre no garantizan especialización útil ni coordinación emergente.
- **Related terms:** Agent, Reviewer Agent, Handoff, Agent State

### System Prompt
- **Category:** Prompting & context
- **What people say:** Instrucciones controladas por el desarrollador para una interacción del modelo.
- **What it actually means:** Un mensaje de instrucción o de configuración definido por el proveedor y entregado por la aplicación para fijar comportamiento y restricciones dentro de la jerarquía de instrucciones de ese proveedor.
- **Why it matters:** Las instrucciones de sistema pueden guiar el comportamiento, pero no hay garantía de que permanezcan secretas y no deben tratarse como un límite de seguridad.
- **Common confusion:** Las reglas de prioridad, los roles de mensaje, la persistencia y la visibilidad difieren entre API. Revisa el contrato vigente del proveedor.
- **Learn it:** [Instrucciones como restricciones ejecutables](../phases/14-agent-engineering/33-instructions-as-executable-constraints/)
- **Related terms:** Prompt Engineering, Prompt Injection, Context Engineering, Guardrails

## T

### Tail Latency
- **Category:** Reliability & operations
- **What it actually means:** La latencia que experimenta la porción más lenta de las solicitudes, resumida normalmente con un percentil alto bajo una carga de trabajo y una ventana de tiempo declaradas.
- **Why it matters:** Los promedios pueden parecer sanos mientras un grupo significativo de usuarios espera mucho más por colas, contención, reintentos o costo variable según la solicitud.
- **In practice:** Informa varios percentiles por ruta y carga de trabajo, registra los tiempos de espera agotados como observaciones censuradas o fallidas según una regla documentada y traza las solicitudes lentas a través de las dependencias.
- **Common confusion:** La tail latency no es la request individual más lenta y no tiene significado sin el percentil, la población y el límite de medición.
- **Learn it:** [Métricas de inferencia y rendimiento útil](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Time to First Token (TTFT), Time per Output Token (TPOT), Saturation, Goodput
- **Sources:** [The Tail at Scale](https://research.google/pubs/the-tail-at-scale/)

### Temperature
- **Category:** Models & inference
- **What people say:** Un ajuste de creatividad.
- **What it actually means:** Un parámetro de decodificación que reescala los logits antes de formar una distribución de probabilidad. Los valores positivos más altos suelen aplanar la distribución; los más bajos la afilan.
- **Why it matters:** La temperatura cambia el comportamiento del muestreo, no el conocimiento ni la factualidad del modelo.
- **Common confusion:** Un ajuste a cero suele implementarse como decodificación codiciosa, pero el comportamiento exacto y la determinación dependen del proveedor, del muestreador, del soporte de semillas y del sistema de servicio.
- **Related terms:** Softmax, Autoregressive, Token

### Tensor
- **Category:** Data & representations
- **What people say:** Un arreglo multidimensional usado para cómputo numérico.
- **What it actually means:** Un arreglo tipado con forma, tipo de datos y ubicación en un dispositivo, que los frameworks usan para representar entradas, parámetros, activaciones y gradientes. Los metadatos de diferenciación automática dependen del framework y de la operación; no son una propiedad inherente de todo tensor.
- **Related terms:** Autograd, Parameter, Mixed Precision

### Tensor Parallelism
- **Category:** Infrastructure & serving
- **What it actually means:** Repartir operaciones de tensor dentro de una capa del modelo entre dispositivos, con una comunicación colectiva que combina los resultados parciales durante el cálculo de la capa.
- **Why it matters:** Permite que una capa use la memoria y el cómputo de varios dispositivos, pero la comunicación frecuente puede dominar cuando la interconexión o el reparto no son adecuados.
- **In practice:** Adapta las particiones a las dimensiones de los tensores del modelo. Mide el tráfico de las operaciones colectivas, conecta los procesos mediante una red rápida y documenta el reparto de los fragmentos junto con los puntos de control y la configuración del servicio.
- **Common confusion:** El paralelismo de tensores reparte el trabajo dentro de las capas. El paralelismo de pipeline coloca grupos de capas distintos en dispositivos distintos.
- **Learn it:** [Escalado y entrenamiento distribuido](../phases/10-llms-from-scratch/05-scaling-distributed/)
- **Related terms:** Tensor, Pipeline Parallelism, Expert Parallelism, Parameter
- **Sources:** [Megatron-LM](https://arxiv.org/abs/1909.08053)

### Termination Condition
- **Category:** Agents & tools
- **What it actually means:** Una regla explícita que termina o pausa la ejecución de un agente cuando tiene éxito, falla, agota un presupuesto, alcanza un límite de seguridad o necesita escalamiento.
- **Why it matters:** Sin una condición de terminación, un agente puede entrar en bucle, repetir efectos secundarios, agotar el presupuesto o declarar la tarea terminada sin cumplir el objetivo.
- **In practice:** Define la evidencia de éxito, los pasos y el costo máximos, los errores que no se deben reintentar y los estados de escalamiento antes de arrancar el bucle.
- **Common confusion:** Una secuencia de parada termina la generación de texto; una condición de terminación decide si la tarea o el flujo de trabajo debe detenerse.
- **Related terms:** Agent Harness, Token Budget, Verification Gate, Stop Sequence
- **Sources:** [AutoGen](https://arxiv.org/abs/2308.08155)

### Test Oracle
- **Category:** AI-native development
- **What it actually means:** El mecanismo, la especificación, la referencia, la invariante o el juicio humano que se usa para decidir si el comportamiento observado del programa es correcto.
- **Why it matters:** Generar entradas de prueba no basta; la verificación automática requiere una base independiente para clasificar cada resultado.
- **In practice:** Prefiere invariantes ejecutables, implementaciones de referencia, esquemas y salidas esperadas deterministas, y documenta dónde sigue siendo necesario el juicio humano.
- **Common confusion:** El modelo que escribió el código no debe tratarse como oráculo independiente solo porque se le pregunta si su propio output es correcto.
- **Related terms:** Regression Test, Verification Gate, Eval Set, Human-in-the-Loop (HITL)
- **Sources:** [The Oracle Problem in Software Testing](https://www.computer.org/csdl/journal/ts/2015/05/06963470/13rRUx0geBw)

### Threat Model
- **Category:** Security & governance
- **What it actually means:** Un registro documentado de los activos protegidos, los límites de confianza, los adversarios potenciales, las capacidades asumidas, las rutas de ataque, los impactos y los controles planificados.
- **Why it matters:** Los controles de seguridad no se pueden evaluar sin declarar qué defienden, contra quién y bajo qué supuestos.
- **In practice:** Mapea los datos y la autoridad a través del modelo, la recuperación, las herramientas, los usuarios y los servicios externos, y después convierte las rutas de abuso creíbles en casos de pruebas adversariales y mitigaciones.
- **Common confusion:** Un modelo de amenazas prioriza riesgos plausibles; no es una lista de verificación que demuestre que el sistema es seguro ni que prediga cada ataque futuro.
- **Related terms:** Least Privilege, Prompt Injection, Sandbox, Red Teaming
- **Sources:** [NIST SP 800-154](https://csrc.nist.gov/pubs/sp/800/154/ipd); [NIST Generative AI Profile](https://nvlpubs.nist.gov/nistpubs/ai/nist.ai.600-1.pdf)

### Time per Output Token (TPOT)
- **Category:** Infrastructure & serving
- **What it actually means:** Para una solicitud con `N > 1` tokens de salida, el intervalo medio posterior al primer token: `(t_N - t_1) / (N - 1)`. Las distribuciones del sistema luego agregan esos promedios por solicitud.
- **Why it matters:** Los usuarios pueden recibir el primer token rápido mientras el resto de la respuesta fluye despacio, así que la latencia de arranque por sí sola no describe la fluidez de la generación.
- **In practice:** Calcula el TPOT por separado para cada solicitud, informa percentiles entre solicitudes por longitud de salida y concurrencia, y evita promediar todos los intervalos de tokens o comparar sistemas con tokenizadores y límites de medición distintos.
- **Common confusion:** El TPOT es un promedio por solicitud. Una latencia entre tokens individual es un solo hueco entre tokens consecutivos, mientras que el tiempo hasta el primer token incluye la espera antes de que empiece la salida.
- **Learn it:** [Métricas de inferencia y rendimiento útil](../phases/17-infrastructure-and-production/08-inference-metrics-goodput/)
- **Related terms:** Decode Phase, Time to First Token (TTFT), Streaming, Goodput
- **Sources:** [DistServe](https://arxiv.org/abs/2401.09670)

### Time to First Token (TTFT)
- **Category:** Models & inference
- **Aliases:** TTFT
- **What it actually means:** El tiempo transcurrido desde que se envía una solicitud de generación hasta que el cliente recibe el primer token de salida o evento de contenido, bajo un límite de medición definido.
- **Why it matters:** El TTFT afecta mucho a la sensación de rapidez y puede revelar retrasos de cola, de procesamiento del prompt, de caché o de red.
- **In practice:** Registra el TTFT del lado del cliente por modelo, longitud del prompt, región y estado de la caché, y después sepáralo del tiempo total hasta completar la respuesta.
- **Common confusion:** El TTFT no son tokens por segundo. Uno mide la latencia de arranque; el otro mide el rendimiento de generación tras empezar la salida.
- **Related terms:** Streaming, Prompt Cache, Observability, Token Budget

### Token
- **Category:** Data & representations
- **What people say:** Un trozo de entrada o output del modelo del tamaño de una palabra.
- **What it actually means:** Un identificador entero producido por un tokenizador concreto del modelo a partir de texto, bytes, imágenes, audio u otra representación de entrada. Un token puede ser una palabra completa, parte de una palabra, un signo de puntuación, un espacio en blanco, una secuencia de bytes o un símbolo de control especial.
- **Common confusion:** Las proporciones de caracteres por token varían según el idioma, el contenido y el tokenizador, así que cuenta con el tokenizador del modelo objetivo o con las herramientas del proveedor.
- **Learn it:** [Tokenizadores](../phases/10-llms-from-scratch/01-tokenizers/)
- **Related terms:** Token Budget, Context Window, Autoregressive

### Token Budget
- **Category:** Prompting & context
- **What it actually means:** Una asignación explícita de capacidad de tokens entre instrucciones, evidencia, historial, resultados de herramientas, espacio para razonar o trabajar y salida.
- **Why it matters:** Cada token incluido compite por capacidad de contexto, latencia y costo. Planificar el presupuesto te obliga a conservar primero la evidencia de mayor valor.
- **In practice:** Reserva capacidad para la salida, limita los fragmentos recuperados, resume en el estado los resultados antiguos de las herramientas y detente o compacta antes de alcanzar el límite del modelo.
- **Common confusion:** Un presupuesto de tokens es una restricción de planificación. No es lo mismo que la ventana de contexto máxima del modelo.
- **Learn it:** [Ingeniería de contexto](../phases/11-llm-engineering/05-context-engineering/)
- **Related terms:** Context Window, Context Engineering, Progressive Disclosure, Cost per Successful Task

### Tokenization
- **Category:** Data & representations
- **What it actually means:** Convertir una representación de entrada en los identificadores de token ordenados que acepta un modelo o un tokenizador concreto.
- **Why it matters:** La tokenización determina la longitud de la secuencia, los límites del vocabulario, el cálculo del costo, el comportamiento del truncado y cómo se representan el texto o el código antes del embedding.
- **In practice:** Usa el tokenizador exacto del modelo objetivo, versiónalo junto con los artefactos y prueba texto multilingüe, código, espacios en blanco y tokens especiales.
- **Common confusion:** La tokenización no siempre es una división en palabras, y dos modelos pueden asignar conteos e identificadores de token distintos a la misma entrada.
- **Related terms:** Token, Vocabulary, Byte Pair Encoding (BPE), Embedding
- **Sources:** [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)

### Tokens per Second (TPS)
- **Category:** Infrastructure & serving
- **Aliases:** TPS, output token throughput
- **What it actually means:** Una medida de rendimiento que informa cuántos tokens de salida produce por unidad de tiempo un sistema de servicio bajo un alcance y una carga de trabajo declarados.
- **Why it matters:** Complementa la latencia de arranque mostrando qué tan rápido avanza la generación después de que empieza la salida y cómo se comporta el servicio bajo carga.
- **In practice:** Indica si los tokens por segundo se miden por solicitud o en conjunto y si incluyen el procesamiento inicial de la entrada. Especifica el tamaño del lote, la concurrencia, las longitudes de las secuencias, el hardware y los percentiles de latencia.
- **Common confusion:** El TPS no es directamente comparable entre tokenizadores, cargas de trabajo, ajustes de calidad o límites de medición distintos.
- **Related terms:** Time to First Token (TTFT), Streaming, Prefill, Observability
- **Sources:** [Sarathi-Serve](https://www.usenix.org/system/files/osdi24-agrawal.pdf)

### Tool Contract
- **Category:** Agents & tools
- **What it actually means:** El acuerdo completo de un límite de herramienta: propósito, entradas tipadas, salidas, validación, permisos, efectos secundarios, errores, tiempos de espera, idempotencia y evidencia devuelta a quien llama.
- **Why it matters:** Un esquema le dice al modelo qué campos existen; un contrato le dice al sistema cuándo la herramienta es segura y cómo deben manejarse los fallos.
- **In practice:** Define una herramienta de escritura de archivos con una raíz permitida, una revisión base esperada, un tamaño máximo, un modo de simulación, errores de conflicto explícitos y un hash del parche devuelto.
- **Common confusion:** Un esquema JSON es parte de un contrato de herramienta, no el contrato entero.
- **Learn it:** [Uso de herramientas y llamadas a funciones](../phases/14-agent-engineering/06-tool-use-and-function-calling/)
- **Related terms:** Function Calling, Structured Output, Least Privilege, Idempotency

### Top-k Sampling
- **Category:** Models & inference
- **What it actually means:** Un método de decodificación que restringe la distribución del siguiente token a los k candidatos con mayor puntuación, renormaliza sus probabilidades y muestrea de ese conjunto.
- **Why it matters:** Elimina del muestreo la cola larga de baja probabilidad mientras mantiene un número máximo fijo de candidatos.
- **In practice:** Evalúa k junto con la temperatura, el top-p y los ajustes de parada, y registra la configuración completa del muestreador junto con los resultados generados.
- **Common confusion:** El top-k usa un número fijo de candidatos, mientras que el top-p usa un umbral de masa de probabilidad cuyo número de candidatos cambia en cada paso.
- **Related terms:** Nucleus Sampling (Top-p), Temperature, Decoding Strategy, Logits
- **Sources:** [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)

### Trace
- **Category:** AI-native development
- **What it actually means:** Un registro correlacionado de una solicitud o tarea a través de llamadas al modelo, recuperación, herramientas, transiciones de estado, reintentos, aprobaciones y evaluaciones.
- **Why it matters:** Te permite reconstruir dónde entraron el tiempo, el costo y el fallo en un flujo de trabajo de varios pasos.
- **In practice:** Propaga un identificador de traza a través del entorno del agente y adjunta segmentos con los datos sensibles tachados para cada operación de modelo y de herramienta.
- **Common confusion:** Una traza debe registrar evidencia operativa, no exponer razonamiento oculto del modelo, secretos ni contenido sensible sin tacharlo.
- **Learn it:** [Convenciones de OpenTelemetry para IA generativa](../phases/14-agent-engineering/23-otel-genai-conventions/)
- **Sources:** [OpenTelemetry traces](https://opentelemetry.io/docs/concepts/signals/traces/)
- **Related terms:** Observability, Agent State, Time to First Token (TTFT), Evaluation (Eval)

### Transfer Learning
- **Category:** Math & training
- **What people say:** Reutilizar un modelo preentrenado para una nueva tarea.
- **What it actually means:** Adaptar a otra tarea o distribución de datos las representaciones o los parámetros aprendidos antes. La arquitectura y la tarea determinan qué componentes se pueden reutilizar y cómo actualizarlos.
- **Common confusion:** La transferencia no se limita a las capas posteriores, y no está garantizado que funcione cuando las tareas de origen y destino difieren mucho.
- **Related terms:** Fine-tuning, Feature, SFT (Supervised Fine-Tuning)

### Transformer
- **Category:** Models & inference
- **What people say:** La arquitectura detrás de muchos modelos de lenguaje modernos.
- **What it actually means:** Una arquitectura de red neuronal construida a partir de atención, información de posición, subcapas feed-forward, conexiones residuales y normalización. Las variantes encoder, decoder y encoder-decoder usan máscaras y flujos de información distintos.
- **Why it matters:** El entrenamiento puede procesar muchas posiciones de la secuencia en paralelo, mientras la generación autorregresiva sigue produciendo salidas paso a paso.
- **Common confusion:** La autoatención no implica atención all-to-all ilimitada en todo transformer.
- **Learn it:** [Construye un transformer completo](../phases/07-transformers-deep-dive/05-full-transformer/)
- **Sources:** [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
- **Related terms:** Attention, Self-Attention, Encoder, Decoder

### Trust Boundary
- **Category:** Security & governance
- **What it actually means:** Una interfaz donde datos, instrucciones, identidad o autoridad cruzan entre componentes o principales que operan bajo supuestos de confianza distintos.
- **Why it matters:** Un cruce de límite es donde el sistema debe autenticar a los actores, validar datos, restringir permisos y decidir qué afirmaciones pueden influir en la acción.
- **In practice:** Dibuja límites alrededor de los usuarios, el contexto del modelo, las fuentes de recuperación, las herramientas, las redes y los almacenes de datos, y después especifica la validación y la autorización para cada cruce.
- **Common confusion:** Un límite de red es solo una clase de límite de confianza. El texto de un documento no confiable que entra en el contexto de un agente privilegiado también cruza uno.
- **Learn it:** [Taxonomía de técnicas de evasión de restricciones](../phases/19-capstone-projects/82-jailbreak-taxonomy/)
- **Related terms:** Threat Model, Least Privilege, Sandbox, Indirect Prompt Injection
- **Sources:** [Microsoft Learn: Trust Boundary, the Trust Zone Change Element](https://learn.microsoft.com/en-us/training/modules/tm-create-a-threat-model-using-foundational-data-flow-diagram-elements/6-trust-boundary-the-trust-zone-change-element); [OWASP Threat Modeling](https://owasp.org/www-community/Threat_Modeling)

## U

### Underfitting
- **Category:** Math & training
- **What people say:** El modelo no puede ajustarse bien a la tarea de entrenamiento.
- **What it actually means:** Un modelo o una configuración de entrenamiento tiene una capacidad efectiva, una optimización, unas características o una señal de entrenamiento insuficientes para capturar los patrones útiles de los datos de entrenamiento.
- **In practice:** Diagnostica primero los datos y la optimización, y después considera entrenar más tiempo, cambiar las características, reducir una regularización excesiva o aumentar la capacidad de forma adecuada.
- **Related terms:** Overfitting, Loss Function, Hyperparameter

## V

### VAE (Variational Autoencoder)
- **Category:** Models & inference
- **What people say:** Un autoencoder generativo probabilístico.
- **What it actually means:** Un modelo de variables latentes entrenado con un objetivo de reconstrucción y un término de regularización que mantiene una distribución posterior aproximada cerca de una previa elegida. El estimador de reparametrización permite obtener gradientes a través del muestreo latente estocástico.
- **Common confusion:** Un VAE no obliga a que toda distribución latente sea una única gaussiana fija; la previa exacta y la posterior aproximada son decisiones de modelado.
- **Sources:** [Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114)
- **Related terms:** Latent Space, Encoder, Decoder, Diffusion Model

### Vector Database
- **Category:** Retrieval & generation
- **What people say:** Una base de datos optimizada para búsqueda de similitud vectorial.
- **What it actually means:** Un sistema que almacena e indexa vectores para buscar sus vecinos más cercanos. Suele admitir filtros de metadatos, almacenamiento persistente e índices aproximados.
- **Common confusion:** Una base de datos vectorial almacena y busca vectores. No crea embeddings de alta calidad ni garantiza una recuperación relevante.
- **Related terms:** Embedding, Semantic Search, Hybrid Retrieval

### Verification Gate
- **Category:** Evaluation & safety
- **What it actually means:** Un punto de control que bloquea el avance hasta que la evidencia definida cumple un criterio de corrección o de calidad.
- **Why it matters:** Convierte la afirmación de finalización de un modelo en una decisión respaldada por evidencia.
- **In practice:** Impide completar una tarea de programación hasta que el parche se aplique, las pruebas acotadas pasen, los archivos prohibidos sigan sin cambios y existan los artefactos requeridos.
- **Common confusion:** La verificación comprueba si la evidencia cumple los criterios. La aprobación otorga autoridad para continuar, incluso cuando la evidencia ya se conoce.
- **Learn it:** [Controles de verificación](../phases/14-agent-engineering/38-verification-gates/)
- **Related terms:** Approval Gate, Regression Test, Scope Contract, Structured Output

### Vision-Language Model (VLM)
- **Category:** Multimodal systems
- **What it actually means:** Un modelo que aprende relaciones entre representaciones visuales y de lenguaje, o que las procesa de forma conjunta, para tareas como la recuperación, la descripción, las respuestas a preguntas o la generación apoyada en evidencia.
- **Why it matters:** El rendimiento de un VLM depende del codificador visual, del componente de lenguaje, del mecanismo de conexión, de los datos de entrenamiento y de la política de resolución, no de una etiqueta genérica de capacidad.
- **In practice:** Evalúa controles de solo texto y de solo visión, varía la resolución y la disposición de la imagen, exige localización de la evidencia cuando sea posible e informa los fallos por habilidad visual e idioma.
- **Common confusion:** Aceptar una imagen no demuestra que el modelo la use correctamente, y un VLM no es necesariamente capaz de generar imágenes.
- **Learn it:** [Modelos de visión y lenguaje](../phases/04-computer-vision/25-vision-language-models/)
- **Related terms:** Multimodal Model, Vision Transformer (ViT), Cross-Attention, Visual Grounding
- **Sources:** [CLIP](https://arxiv.org/abs/2103.00020); [Flamingo](https://arxiv.org/abs/2204.14198)

### Vision Transformer (ViT)
- **Category:** Multimodal systems
- **What it actually means:** Una arquitectura de visión que representa una imagen como una secuencia de embeddings de parches con información de posición, y procesa esa secuencia con bloques encoder de transformer.
- **Why it matters:** Proporciona una interfaz de modelo de secuencias para datos visuales, pero el rendimiento y el cómputo dependen del tamaño del parche, la resolución, el preentrenamiento y los sesgos inductivos.
- **In practice:** Mantén el particionado y la normalización igual que en el entrenamiento, ten en cuenta el comportamiento de los embeddings de posición en resoluciones nuevas y compara con una referencia visual adecuada en el conjunto de datos objetivo.
- **Common confusion:** El ViT es una familia de arquitecturas, no cualquier transformer que acepte imágenes, y sus parches no son entidades semánticas por sí mismos.
- **Learn it:** [Transformers de visión](../phases/04-computer-vision/14-vision-transformers/)
- **Related terms:** Transformer, Patch Embedding, Self-Attention, Encoder
- **Sources:** [An Image is Worth 16x16 Words](https://arxiv.org/abs/2010.11929)

### Visual Grounding
- **Category:** Multimodal systems
- **What it actually means:** Conectar una expresión de lenguaje con evidencia espacial en una imagen o un vídeo: una región, un objeto, una máscara o una entidad rastreada.
- **Why it matters:** Una respuesta visual fluida puede carecer de respaldo, mientras que la conexión con la evidencia hace que el referente afirmado sea inspeccionable y habilita la evaluación a nivel de región.
- **In practice:** Exige un recuadro, una máscara o un segmento temporal junto a la respuesta, prueba referentes ambiguos y ausentes, y puntúa la localización por separado de la corrección del lenguaje.
- **Common confusion:** La conexión visual con la evidencia identifica dónde está lo referenciado. La descripción general de imágenes puede describir una escena sin localizar cada afirmación.
- **Learn it:** [Fusión mediante atención cruzada](../phases/19-capstone-projects/61-cross-attention-fusion/)
- **Related terms:** Grounding, Vision-Language Model (VLM), Attention, Evaluation (Eval)
- **Sources:** [MDETR](https://arxiv.org/abs/2104.12763)

### Vocabulary
- **Category:** Data & representations
- **What it actually means:** El mapeo finito entre los identificadores de token y las unidades que puede emitir un tokenizador, incluidos los tokens ordinarios, los de nivel de byte y los de control especial.
- **Why it matters:** El diseño del vocabulario afecta a la longitud de la secuencia, la cobertura multilingüe, la representación del código, el tamaño del embedding y la compatibilidad entre tokenizadores y pesos del modelo.
- **In practice:** Versiónalos junto con el modelo, prueba idas y vueltas de codificación y decodificación y no sustituyas nunca un tokenizador solo porque tenga nombres de token parecidos.
- **Common confusion:** Un vocabulario de modelo no es un diccionario de palabras humanas; muchas entradas son fragmentos, bytes, patrones de espacio en blanco o símbolos de control.
- **Related terms:** Tokenization, Byte Pair Encoding (BPE), Token, Embedding
- **Sources:** [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)

## W

### Warmup
- **Category:** Math & training
- **What it actually means:** Fase inicial del entrenamiento en la que la tasa de aprendizaje aumenta de forma gradual hasta alcanzar el valor previsto en el plan principal.
- **Why it matters:** Al principio, los gradientes y las estadísticas del optimizador pueden ser inestables, especialmente al entrenar transformers o usar lotes grandes. Aplicar desde el primer paso actualizaciones de gran magnitud puede perjudicar la optimización.
- **In practice:** Define la duración del calentamiento en pasos o tokens procesados. Registra la curva real de la tasa de aprendizaje y ajústala teniendo en cuenta el tamaño del lote, el optimizador y el presupuesto total de entrenamiento.
- **Common confusion:** No todos los modelos necesitan calentamiento. Aumentar la tasa de aprendizaje de forma gradual no hace que un valor final inadecuado deje de serlo.
- **Related terms:** Learning Rate Schedule, Learning Rate, Batch Size, AdamW
- **Sources:** [Accurate, Large Minibatch SGD](https://arxiv.org/abs/1706.02677)

### Weight
- **Category:** Math & training
- **What people say:** Un número aprendido dentro de un modelo.
- **What it actually means:** Un coeficiente entrenable en una transformación del modelo. Los pesos suelen organizarse en tensores, y la optimización los ajusta para reducir el objetivo de entrenamiento.
- **Common confusion:** No todo parámetro se llama peso; los sesgos, los embeddings y las escalas de normalización también son parámetros.
- **Related terms:** Parameter, Tensor, Optimizer

### Weight Decay
- **Category:** Math & training
- **What people say:** Regularización que encoge los pesos durante la optimización.
- **What it actually means:** Regla que reduce la magnitud de determinados parámetros durante el entrenamiento. A menudo se multiplican los pesos por un factor menor que uno, al margen de la actualización basada en el gradiente.
- **Why it matters:** Puede mejorar la generalización. El coeficiente adecuado y los grupos de parámetros que conviene excluir dependen del modelo, el optimizador, la evolución de la tasa de aprendizaje y los datos.
- **Common confusion:** El decaimiento de pesos desacoplado equivale a una penalización L2 en la pérdida para algunos optimizadores simples, pero no en general para optimizadores adaptativos como Adam.
- **Related terms:** AdamW, Overfitting, Optimizer

### Worktree
- **Category:** AI-native development
- **What it actually means:** En Git, un directorio de trabajo asociado a un repositorio y a una rama o commit, con un almacén de objetos compartido pero con sus propios archivos extraídos y su propio índice.
- **Why it matters:** Los worktrees separados permiten que personas y agentes trabajen a la vez sin ir cambiando ni sobrescribiendo un mismo checkout.
- **In practice:** Da a cada agente de programación una rama de característica con nombre y una ruta de worktree exacta, y después revisa e integra los parches a través del historial normal de Git.
- **Common confusion:** Un worktree aísla los archivos extraídos, no cada proceso, puerto, caché, base de datos o secreto de la máquina.
- **Learn it:** [Entorno de trabajo para repositorios reales](../phases/14-agent-engineering/41-workbench-for-real-repos/)
- **Sources:** [git-worktree documentation](https://git-scm.com/docs/git-worktree)
- **Related terms:** Coding Agent, Patch, Scope Contract, Handoff

## Z

### Zero-Shot
- **Category:** Prompting & context
- **What people say:** Pedir una tarea sin ejemplos en el prompt actual.
- **What it actually means:** Realizar una tarea a partir de instrucciones o del contexto de la tarea, sin incluir demostraciones concretas de la tarea en la entrada inmediata.
- **Common confusion:** Zero-shot no significa que el modelo no haya tenido preentrenamiento relevante, ajuste con instrucciones, herramientas ni contexto recuperado.
- **Related terms:** Few-Shot, Prompt Engineering, Transfer Learning

### Zero Trust
- **Category:** Security & governance
- **What it actually means:** Un modelo de seguridad que no concede confianza implícita por la ubicación en la red ni por la propiedad de los activos, y que en su lugar evalúa cada solicitud de acceso frente a la identidad, el dispositivo, el recurso, la política y el contexto actual.
- **Why it matters:** Las herramientas de IA y los agentes abarcan archivos locales, servicios en la nube, modelos y contenido externo, así que una red interna de confianza es una base demasiado amplia para la autoridad.
- **In practice:** Autentica a cada actor y carga de trabajo, autoriza cada acción sobre los recursos, emite credenciales de vida corta, segmenta el acceso y registra y reevalúa continuamente las señales relevantes para la política.
- **Common confusion:** Zero trust no significa no confiar en nada ni bloquear toda automatización. Significa hacer las decisiones de confianza explícitas, acotadas y verificables continuamente.
- **Learn it:** [Seguridad, secretos y auditoría](../phases/17-infrastructure-and-production/25-security-secrets-audit/)
- **Related terms:** Least Privilege, Trust Boundary, Approval Gate, Audit Log
- **Sources:** [NIST SP 800-207](https://csrc.nist.gov/pubs/sp/800/207/final)
