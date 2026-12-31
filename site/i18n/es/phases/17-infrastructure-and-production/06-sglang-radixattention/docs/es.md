# Servicio con caché de prefijos — RadixAttention y reutilización de KV

> Trata la caché de KV como un recurso de primera clase, reutilizable y almacenado en un árbol radix, y la planificación cambia con ello: en lugar de FCFS (primero en llegar, primero en servirse) como planifica vLLM, un planificador consciente de la caché prioriza las peticiones con prefijos compartidos más largos — efectivamente un recorrido en profundidad del radix para que las ramas calientes sigan residentes en HBM. SGLang es el motor que construyó el servicio en torno a esta idea. En Llama 3.1 8B con prompts de 1K tipo ShareGPT, SGLang alcanza ~16.200 tok/s frente a los ~12.500 de vLLM, una ventaja de ~29%. En cargas de trabajo RAG dominadas por prefijos la ventaja llega a 6,4x. En cargas con forma de clonación de voz la tasa de aciertos de caché superó el 86%. Desplegado en 2026 en más de 400.000 GPU en xAI, LinkedIn, Cursor, Oracle, GCP, Azure y AWS. La trampa es que la cifra de 6,4x se evapora cuando el orden de los prefijos es inconsistente — el orden es la palanca del ingeniero.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, caché de árbol radix de juguete + planificador consciente de la caché)
**Prerrequisitos:** Fase 17 · 04 (Interioridades del motor de servicio), Fase 14 (RAG agéntico)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Diagramar RadixAttention: cómo se almacenan los prefijos en un árbol radix y cómo se comparten los bloques de KV entre secuencias enraizadas en la misma rama.
- Explicar la planificación consciente de la caché y por qué FCFS es erróneo para el tráfico dominado por prefijos.
- Calcular la aceleración esperada de una carga de trabajo dadas la tasa de aciertos de la caché de prefijos y la distribución de longitudes de prompt.
- Enunciar la disciplina de ordenación de prompts que convierte en real la cifra de 6,4x frente a una ganancia perdida.

## El problema

El servicio clásico trata el prompt de cada petición como algo opaco. Aun cuando 5.000 peticiones RAG empiezan todas con el mismo prompt de sistema de 2.000 tokens más el mismo preámbulo de recuperación, vLLM hace el prefill de ese prefijo de 2.000 tokens 5.000 veces. La GPU hace el mismo trabajo una y otra vez.

La observación: en las cargas de trabajo agénticas y RAG los prompts casi siempre comparten prefijos largos. Prompt de sistema, esquemas de herramientas, ejemplos few-shot, cabeceras de recuperación, historial de conversación — todo se repite entre peticiones. Si almacenaras la caché de KV de ese prefijo una sola vez y la reutilizaras, no volverías a hacer su prefill.

RadixAttention hace exactamente esto. Los tokens se indexan en un árbol radix; cada nodo posee los bloques de KV de la secuencia de tokens que hay en su camino desde la raíz. Una petición nueva recorre el árbol: cualquier nodo cuyo token coincida reutiliza los bloques de KV de ese nodo. El coste de prefill pasa a ser proporcional al sufijo "nuevo", no al prompt completo.

El reto es la planificación. Si dos peticiones comparten un prefijo de 2.000 tokens y una tercera comparte solo 200 tokens del mismo prefijo, quieres servir juntas las dos que comparten el prefijo largo para que ese prefijo largo permanezca en HBM. FCFS hace lo contrario — sirve a quien llegó primero, con el riesgo de expulsar la rama caliente antes de que llegue la siguiente petición con prefijo largo.

## El concepto

### El árbol radix como índice de KV

Un árbol radix (trie compacto) almacena secuencias de tokens. Cada nodo posee un rango de tokens y los bloques de KV calculados para ese rango. Los hijos extienden la secuencia en uno o más tokens.

```
root
 |- "You are a helpful assistant..."  (2,000 tokens, 124 KV blocks)
      |- "Context: <doc A>..."        (500 tokens, 31 blocks)
           |- "Question: Alice..."    (80 tokens, 5 blocks)
           |- "Question: Bob..."      (95 tokens, 6 blocks)
      |- "Context: <doc B>..."        (520 tokens, 33 blocks)
```

Llega una petición nueva con prompt de sistema + "Context: <doc A>" + "Question: Carol". El planificador recorre el árbol: el prefijo de sistema coincide (124 bloques reutilizados), la rama del doc A coincide (31 bloques reutilizados) y después asigna bloques nuevos solo para "Question: Carol" (4 bloques). Coste de prefill: 4 bloques de tokens nuevos. Sin el árbol: 160 bloques. ~40x de ahorro en prefill.

### Planificación consciente de la caché

La reutilización respaldada por el árbol radix es inútil si la caché se recicla constantemente. Dos políticas clave:

1. **Despacho en profundidad**. Al elegir la siguiente petición de la cola, prefiere las peticiones enraizadas en la misma rama que el conjunto en ejecución actual. Esto mantiene anclada la rama caliente.
2. **LRU a nivel de rama, no a nivel de bloque**. Expulsa ramas enteras (empezando por las hojas menos usadas) en lugar de bloques individuales, de modo que la forma de la caché coincida con la forma del radix.

FCFS viola ambas. Una petición que comparte 2.000 tokens queda detrás de una que comparte 50, y entonces la rama de 2.000 tokens se expulsa para dar entrada a la de 50 tokens.

### Cifras de benchmark que deberías memorizar

- Llama 3.1 8B, H100, prompts de 1K de ShareGPT: SGLang ~16.200 tok/s frente a ~12.500 de vLLM (~29% de ventaja).
- RAG dominado por prefijos (mismo sistema + mismo documento, pregunta variable): hasta 6,4x en SGLang.
- Cargas de trabajo de clonación de voz: 86,4% de tasa de aciertos de la caché de prefijos.
- Tasas de aciertos en producción entre clientes de SGLang: 50-99% según la disciplina de prompts.
- Desplegado en más de 400.000 GPU en 2026.

### La trampa del orden

La cifra de 6,4x depende de un ordenamiento consistente de la plantilla de prompt. Si tu cliente construye los prompts como `[system, tools, context, history, question]` en algunas peticiones y como `[system, context, tools, history, question]` en otras, el árbol no puede encontrar el prefijo compartido. Lo que para un humano parece un prefijo compartido son, para el árbol radix, dos secuencias distintas.

Palanca del ingeniero: tu plantilla de prompt es una clave de caché. Fija el orden. Pon primero todo lo inmutable (sistema, herramientas, esquemas). Después el contexto de recuperación. Al final la pregunta del usuario. No intercales contenido dinámico dentro del prefijo.

Caso real de la investigación: sacar el contenido dinámico del prefijo almacenable en caché llevó a un despliegue de 7% a 74% de tasa de aciertos con un solo cambio.

### Dónde gana y pierde RadixAttention

Gana:
- RAG (mismo preámbulo de recuperación, pregunta variable).
- Agentes (mismos esquemas de herramientas, consulta variable).
- Chat con un prompt de sistema largo.
- Cargas de trabajo de voz / visión con preámbulos repetidos.

Pierde (vuelve al rendimiento de nivel vLLM):
- Generación de una sola pasada con prompts únicos (autocompletado de código, chat abierto sin prompt de sistema).
- Prompts dinámicos en los que cada petición intercala contenido único dentro del prefijo.

### Por qué esto es un problema del planificador, no solo del kernel

Puedes implementar la reutilización de KV como un truco de kernel. La intuición de SGLang es que la reutilización solo compensa si el planificador mantiene residente la rama caliente. Una política ingenua de 'reutilizar si está disponible' hará que la caché se recicle sin parar bajo carga mixta. El planificador indexado por árbol radix es lo que convierte el truco de kernel en una ventaja de producción del 29%.

### Interacción con vLLM

Los dos sistemas no son competidores estrictos. En 2026 vLLM añadió caché de prefijos (`--enable-prefix-caching`) y un enrutador consciente de la caché (vLLM Router en Rust). La brecha se cerró pero no desapareció del todo — todo el stack de SGLang es radix-first; vLLM lo injertó. Para cargas de trabajo dominadas por la reutilización de prefijos, SGLang sigue siendo la opción por defecto. Para servicio de propósito general sin patrones fuertes de prefijos, vLLM sigue siendo igual o mejor.

```figure
roofline
```

## Úsalo

`code/main.py` implementa una caché de KV de árbol radix de juguete más un planificador con dos políticas: FCFS y consciente de la caché. Ejecuta la misma carga de trabajo por ambas, reporta la tasa de aciertos de la caché de prefijos y el delta de rendimiento. Luego ejecuta una carga de trabajo de 'orden revuelto' para mostrar el colapso de la cifra de 6,4x.

La máquina [Dentro de una GPU de servicio de LLM](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096) muestra la caché radix en una ejecución real sobre una L4. Cuatro grupos tienen cada uno su propio prompt de sistema de 4.096 tokens. La primera petición de un grupo calcula su prompt. Mientras ese prompt permanece en la caché, las peticiones posteriores del grupo calculan solo la pregunta de 128 tokens. Desactiva la caché radix para ver la mediana del primer token pasar de 479 ms a 14.706 ms.

## Ponlo en producción

Esta lección produce `outputs/skill-radix-scheduler-advisor.md`. Dada una descripción de la carga de trabajo (forma de la plantilla de prompt, patrón de recuperación, número de tenants concurrentes), produce una prescripción de ordenación de prompts y un veredicto de go/no-go para la adopción de SGLang.

## Ejercicios

1. Ejecuta `code/main.py`. Compara FCFS y la política consciente de la caché en la misma carga de trabajo. ¿De dónde sale el delta — del ahorro de prefill, del ahorro de decode o del retraso en la cola?
2. Modifica la carga de trabajo para que los prompts permuten aleatoriamente `[system, tools, context]`. Vuelve a ejecutar. ¿Qué pasa con la tasa de aciertos? ¿Por qué?
3. Calcula el coste en HBM de mantener residente un prompt de sistema de 2.000 tokens como una única rama radix en Llama 3.1 8B. Compáralo con el coste de un lote de 16 secuencias sin reutilización de prefijos.
4. Lee el paper de RadixAttention de SGLang. Explica en tres frases por qué la expulsión LRU con forma de árbol supera a la LRU con forma de bloque bajo carga dominada por prefijos.
5. Un cliente reporta solo un 8% de tasa de aciertos de caché. Nombra tres causas probables y el diagnóstico que ejecutarías para cada una.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| RadixAttention | "lo de SGLang" | Caché de KV indexada como un árbol radix para que los prefijos compartidos reutilicen bloques |
| Árbol radix | "trie compacto" | Árbol en el que cada nodo posee un rango de tokens y sus bloques de KV |
| Planificador consciente de la caché | "primero la rama caliente" | Planificador que da preferencia a las peticiones que comparten la rama residente |
| Tasa de aciertos de la caché de prefijos | "cuánto de tu prompt salió gratis" | Fracción de los tokens del prompt servida desde bloques de KV reutilizados |
| FCFS | "primero en llegar, primero en servirse" | Planificación por defecto que rompe la localidad de los prefijos |
| LRU a nivel de rama | "expulsa la hoja" | Política de expulsión acorde a la forma del radix |
| Ordenación de la plantilla de prompt | "la clave de caché" | El orden de los componentes del prompt determina lo que el árbol puede compartir |
| Fijación del prompt de sistema | "prefijo residente" | Mantener anclada la parte del sistema inmutable para evitar el thrashing por expulsiones |

## Lecturas adicionales

- [SGLang GitHub](https://github.com/sgl-project/sglang) — código fuente y documentación.
- [Documentación de SGLang](https://sgl-project.github.io/) — detalles de RadixAttention y de la planificación.
- [Paper de SGLang — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) — la referencia de diseño.
- [Blog de LMSYS — SGLang con RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/) — cifras de benchmark y justificación del planificador.
- [vLLM — Caché de prefijos](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/) — la propia implementación de vLLM, tipo radix, para comparar.