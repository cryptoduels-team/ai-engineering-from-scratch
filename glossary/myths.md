# Ideas erróneas sobre la IA

Sobre IA, aprendizaje automático y aprendizaje profundo hay ideas muy difundidas que no responden a la realidad. Aquí explicamos cada una con lo que ocurre en realidad.

---

## «La IA entiende el lenguaje»

**Realidad:** Los modelos de lenguaje predicen el siguiente token a partir de patrones estadísticos de los datos de entrenamiento. No tienen comprensión, creencias ni un modelo del mundo que podamos demostrar. Son muy buenos reconociendo patrones en miles de millones de ejemplos. El resultado parece comprensión porque esos patrones cubren gran parte de las situaciones.

**Por qué importa:** Si tratas a un LLM como un motor de razonamiento, te sorprenderá cuando afirme algo incorrecto con seguridad. Si lo tratas como un sistema que reconoce patrones, diseñarás mejores sistemas a su alrededor.

---

## «Más parámetros implican un modelo más inteligente»

**Realidad:** Un modelo de 7 000 millones de parámetros entrenado con datos de calidad y buenas técnicas puede superar a uno de 70 000 millones entrenado con datos basura. Chinchilla mostró que la mayoría de los modelos estaba sobredimensionada y poco entrenada. La calidad y la cantidad de los datos de entrenamiento importan tanto como el tamaño del modelo. Phi-2 (2 700 millones de parámetros) superó a modelos diez veces mayores en muchas pruebas de referencia.

**Por qué importa:** No elijas siempre el modelo más grande. Ajusta el tamaño del modelo a tu tarea y a tu presupuesto.

---

## «Las redes neuronales son cajas negras»

**Realidad:** Tenemos herramientas para entender qué aprenden las redes neuronales. La visualización de la atención muestra en qué tokens se fija el modelo. Los clasificadores de sondas revelan qué información se guarda en las representaciones ocultas. La interpretabilidad mecanística identifica circuitos concretos, como cabezas de inducción y detectores de características. No es transparencia total, pero tampoco una caja negra.

**Por qué importa:** Puedes depurar redes neuronales. El análisis de gradientes, la visualización de activaciones y los mapas de atención son herramientas reales que se explican en este curso.

---

## «La IA va a sustituir a los programadores»

**Realidad:** La IA ha cambiado la programación, no la ha eliminado. Escribe código repetitivo. Las personas diseñan sistemas, toman decisiones de arquitectura, revisan la corrección y resuelven los casos en que la IA se equivoca. El trabajo pasó de «escribir cada línea» a «revisar, dirigir y diseñar la arquitectura». Los mejores ingenieros usan la IA como herramienta en lugar de temerla como sustituto.

**Por qué importa:** Estás aprendiendo ingeniería de IA, que combina programación e IA. Dominar ambas áreas resulta más valioso que dominar una sola.

---

## «Necesitas un doctorado en matemáticas para trabajar en IA»

**Realidad:** Necesitas matemáticas de secundaria y los temas concretos de la fase 1 de este curso: álgebra lineal, cálculo, probabilidad y optimización. No necesitas demostraciones formales. Necesitas intuición sobre qué hacen las operaciones y por qué importan. Si sabes multiplicar matrices y calcular derivadas, puedes construir redes neuronales.

**Por qué importa:** La fase 1 existe para darte exactamente las matemáticas que necesitas, sin más.

---

## «GPT significa tecnología de propósito general»

**Realidad:** GPT significa *Generative Pre-trained Transformer* (transformador generativo preentrenado). Generativo indica que produce texto. Preentrenado indica que se entrenó una vez con un corpus amplio antes de adaptarlo. Transformer es la arquitectura del artículo «Attention Is All You Need», publicado en 2017.

---

## «La temperatura hace que la IA sea más creativa»

**Realidad:** La temperatura escala los valores de salida previos a softmax. Una temperatura más alta produce una distribución de probabilidad más plana y una elección de tokens más aleatoria. Una temperatura más baja produce una distribución más acentuada y más determinista. No es creatividad: es aleatoriedad. Un modelo con temperatura alta no piensa mejor; simplemente considera tokens menos probables.

**Por qué importa:** Cuando la salida se repite demasiado, sube la temperatura. Cuando es demasiado caótica, bájala. Es un control de aleatoriedad, nada más.

---

## «El ajuste fino enseña conocimientos nuevos al modelo»

**Realidad:** El ajuste fino cambia cómo utiliza el modelo los conocimientos que ya tiene, no lo que sabe. Si la información no estaba en los datos de preentrenamiento, el ajuste fino no la añadirá de forma fiable. El ajuste fino sirve más para cambiar el comportamiento, como el estilo, el formato, el tono o los patrones de una tarea, que para añadir datos. Para incorporar conocimientos nuevos, usa RAG.

**Por qué importa:** Si necesitas que el modelo conozca documentos internos de tu empresa, usa RAG. Si necesitas que responda con un formato concreto, ajusta el modelo.

---

## «Una ventana de contexto más grande siempre es mejor»

**Realidad:** Los modelos se degradan con contextos largos. El problema de «perderse en el medio» hace que presten más atención al principio y al final de los prompts extensos que a la zona intermedia. Una ventana de 200 000 tokens no significa que el modelo aproveche esos tokens por igual. Además, los contextos largos cuestan más y tardan más.

**Por qué importa:** No metas todo en el contexto. Sé selectivo. RAG con una recuperación específica supera a incluir el documento entero.

---

## «Los agentes de IA son autónomos»

**Realidad:** Los agentes actuales ejecutan un bucle: piensan, actúan, observan y repiten. Siguen el patrón definido por el entorno de ejecución. No tienen objetivos, planes ni conciencia de sí mismos. Son sistemas reactivos que usan LLM para decidir qué herramienta llamar a continuación. La «autonomía» proviene del bucle, no de la IA.

**Por qué importa:** Al construir agentes, construyes el bucle, las herramientas y las barreras de seguridad. El LLM solo es el componente que toma decisiones dentro de tu sistema.

---

## «Los transformadores entienden el orden gracias a la codificación posicional»

**Realidad:** Los transformadores no tienen una noción innata del orden. La autoatención trata la entrada como un conjunto, no como una secuencia. La codificación posicional es un mecanismo que añade información de orden sumando vectores dependientes de la posición. Los métodos como las funciones seno y coseno, las posiciones aprendidas, RoPE y ALiBi lo hacen de formas distintas. Ninguno proporciona al modelo una comprensión secuencial equivalente a la de las RNN.

**Por qué importa:** Por eso sigue activa la investigación sobre codificación posicional. Es un problema suficientemente resuelto para casi todos los usos, pero en esencia sigue siendo una solución provisional.

---

## «El preentrenamiento consiste solo en leer internet»

**Realidad:** El preentrenamiento predice el siguiente token en un corpus enorme. El modelo aprende a anticipar qué viene después según lo anterior. Con ese objetivo simple aprende gramática, datos, patrones de razonamiento, estructura del código y mucho más. También aprende información falsa, sesgos y estereotipos de internet. La selección, el filtrado y la deduplicación de los datos importan enormemente.

**Por qué importa:** Si la entrada es mala, la salida también lo será. La calidad de los datos de preentrenamiento es una de las mayores diferencias entre modelos.

---

## «RLHF alinea la IA con los valores humanos»

**Realidad:** RLHF alinea la IA con las preferencias de las personas concretas que proporcionaron retroalimentación. Esas personas discrepan entre sí, tienen sesgos y no pueden cubrir todas las situaciones. RLHF hace que el modelo sea útil e inofensivo según lo que definieron quienes lo evaluaron, no según un sistema de valores humanos universal.

**Por qué importa:** RLHF es una técnica de entrenamiento, no una solución al problema de la alineación. Es una herramienta dentro de un conjunto más amplio.

---

## «Los embeddings capturan el significado»

**Realidad:** Los embeddings capturan patrones estadísticos de coocurrencia. Las palabras que aparecen en contextos similares reciben vectores similares. Esa correlación con el significado resulta útil, pero no constituye comprensión semántica. «Rey - Hombre + Mujer = Reina» funciona por patrones de distribución, no porque el modelo entienda la monarquía o el género.

**Por qué importa:** Los embeddings son potentes para buscar por similitud, agrupar y recuperar información. Pero no interpretes demasiado la palabra «similitud».

---

## «Zero-shot significa que no hubo entrenamiento»

**Realidad:** Zero-shot indica que no se proporcionan ejemplos de la tarea concreta en el momento de la inferencia. El modelo sí se entrenó con miles de millones de tokens. Solo no ha visto ejemplos de ese formato de tarea. Generaliza a partir de los patrones del preentrenamiento. Few-shot significa dar unos pocos ejemplos en el prompt. Ninguno de los dos casos implica que el modelo haya aprendido sin entrenamiento.

---

## «Los modelos de IA aprenden como las personas»

**Realidad:** Las personas aprenden con pocos ejemplos, generalizan entre dominios y actualizan sus creencias continuamente. Las redes neuronales necesitan millones de ejemplos, generalizan dentro de su distribución de entrenamiento y tienen pesos fijos después de entrenarse. La analogía con el aprendizaje es débil. La retropropagación no se parece a cómo aprenden las neuronas biológicas.

**Por qué importa:** No atribuyas características humanas a los modelos. Eso lleva a expectativas equivocadas sobre lo que pueden y no pueden hacer.

---

## «Las leyes de escalado dicen que más grande siempre es mejor»

**Realidad:** Las leyes de escalado describen relaciones predecibles entre cómputo, datos y tamaño del modelo. Muestran rendimientos decrecientes: duplicar los parámetros no duplica el rendimiento. También suponen que los datos crecen en proporción. Muchas mejoras prácticas provienen de mejores arquitecturas, técnicas de entrenamiento y calidad de los datos, no solo de la escala.

**Por qué importa:** Un modelo de 7 000 millones de parámetros con buena ingeniería puede resolver tu problema. No recurras por defecto a uno de 70 000 millones.

---

## «La IA de código abierto es lo mismo que los pesos abiertos»

**Realidad:** La mayoría de los modelos «de código abierto» publica solo sus pesos. Obtienes los archivos del modelo, pero no los datos de entrenamiento, el código de entrenamiento ni el proceso de datos. El código abierto real, como OLMo, publica todo: datos, código, puntos de control intermedios y evaluación. Los pesos abiertos son útiles, pero no implican el mismo compromiso que el código abierto.

**Por qué importa:** Infórmate sobre lo que recibes. Los pesos abiertos permiten ejecutar y ajustar el modelo. El código abierto real permite reproducirlo y entenderlo.

---

## «La ingeniería de prompts no es ingeniería de verdad»

**Realidad:** La ingeniería de prompts es diseño de sistemas. Diseñas la interfaz entre la intención humana y el comportamiento del modelo. Una buena ingeniería de prompts exige entender la tokenización, los patrones de atención, los límites de la ventana de contexto y el análisis de salidas. Se parece más al diseño de API que a «hablarle bonito a la IA».

**Por qué importa:** Este curso enseña ingeniería de prompts como una disciplina real en la fase 11.

---

## «Las CNN están obsoletas; ahora todo son transformadores»

**Realidad:** Los transformadores de visión (ViT) superan a las CNN en muchas pruebas de referencia, pero las CNN siguen usándose mucho. Son más rápidas en inferencia, funcionan bien en móviles y dispositivos locales, necesitan menos datos y tienen sesgos inductivos útiles, como la invariancia a traslaciones y el reconocimiento de patrones locales. Muchos sistemas de visión en producción siguen usando CNN. Las mejores arquitecturas a menudo combinan ambas.

**Por qué importa:** Aprende las dos (fases 4 y 7). Usa lo que funcione con tus restricciones.

---

## «Necesitas una capacidad de cómputo enorme para entrenar modelos útiles»

**Realidad:** Necesitas mucho cómputo para preentrenar modelos fundacionales. Pero el ajuste fino, LoRA y el aprendizaje por transferencia permiten adaptar modelos con una sola GPU. Muchas aplicaciones útiles de IA no requieren entrenamiento, solo buenos prompts y RAG. La barrera de cómputo afecta a quien crea modelos fundacionales, no a quien los utiliza.

**Por qué importa:** Puedes construir aplicaciones reales de IA con un portátil. Este curso lo demuestra.
