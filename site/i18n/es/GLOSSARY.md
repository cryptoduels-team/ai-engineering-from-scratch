# Guía de estilo y glosario — Español neutro (es)

Normativa de traducción para las lecciones de AI Engineering from Scratch al español.
Aplica a toda la prosa; código, comandos, fórmulas y metadatos sobreviven intactos por el
pipeline (centinelas). Este documento se inyecta al modelo de traducción además del prompt
base.

## Principios de español neutro

1. **Sin marcas regionales.** Ni voseo (vos tenés, hacé), ni lunfardo, ni neologismos
   locales. Tuteo universal: `tú` para el lector. **Nunca** mezclar `tú`/`usted` en la
   misma lección; si el original usa "you" impersonal, traducir como `tú`.
2. **Precio técnico > literalismo.** Ante un término técnico sin traducción consolidada,
   dejar el inglés (_embeddings_, _prompt_, _fine-tuning_) en cursiva la primera vez y
   explicar si conviene. Ante un término inglés con traducción estable en la comunidad
   hispanohablante, usarla consistentemente (ver glosario).
3. **Coherencia absoluta dentro del curso.** Un concepto = una palabra, en las 542
   lecciones. Nunca dos equivalentes para lo mismo (error típico de MT: _embedding_,
   _incrustación_ y _embebido_ conviviendo).
4. **Nombres propios de autores y papers jamás se traducen.** *Firth* no es "Primero".
   Citas académicas (Firth, 1957) quedan intactas.
5. **Fraseo natural.** Prohibido el calco sintáctico del inglés ("is what" → no
   "es lo que" mecánico). Frases cortas, voz activa, igual que el estilo del original.
6. **Registro.** Directo, didáctico, sin marketing. Igual que el inglés: frases cortas,
   imperativos variables, cero "AI slop".

## Decisiones terminológicas fijas (no negociables)

| En | No aceptar | Esp neutro |
|---|---|---|
| machine learning | aprendizaje de máquina (es-ES) | **aprendizaje automático** |
| deep learning | navegación profunda | **aprendizaje profundo** |
| supervised/unsupervised learning | | **aprendizaje supervisado / no supervisado** |
| reinforcement learning | | **aprendizaje por refuerzo** |
| neural network | | **red neuronal** |
| training / fine-tuning | | **entrenamiento / ajuste fino** |
| prompt | prompto, instantánea, aviso, solicitud | **prompt** (invariable) |
| prompt engineering | ingeniería rápida | **ingeniería de prompts** |
| context | contexto | **contexto** |
| embeddings | embebedidos, Embedings, incorporación | **embeddings** (invariable) |
| one-hot encoding | vector de una sola calidez | **codificación one-hot** |
| softmax | suave máxima | **softmax** (invariable) |
| loss function | función de la pérdida | **función de pérdida** |
| gradient descent | debajo del gradiente | **descenso de gradiente** |
| backpropagation | tras-propagación | **retropropagación** (*backprop* aceptable como anglicismo técnico) |
| overfitting / underfitting | | **sobreajuste / subajuste** |
| bias / variance | sesgo del sesgo | **sesgo / varianza** |
| regularization | regularización | **regularización** |
| pipeline (ML) | oleoducto | **pipeline** (invariable) |
| token | ficha | **token** (invariable) |
| tokenizer | fichero | **tokenizador** |
| stem / stemming | | **raíz / stemming** (invariable) |
| lemmatization | | **lematización** |
| accuracy | exactitud de la precisión | **exactitud** |
| precision | precisión de la precisión | **precisión** |
| recall | recuerdo | **exhaustividad (recall)** — primera mención; después, *recall* |
| F1 score | | **puntuación F1** |
| cross-validation | cruce de validación | **validación cruzada** |
| dataset | datos de bazaje | **conjunto de datos** (o *dataset* si contexto técnico) |
| feature | característica | **característica** (en ML); **feature** en *feature engineering* |
| label | etiqueta del etiquetado | **etiqueta** |
| classifier | clasificador | **clasificador** |
| regression | regresión | **regresión** |
| rank (matrix) | la clasificación | **rango** (¡siempre! es el rango de una matriz) |
| eigenvalue / eigenvector | valor de la autenticidad | **autovalor / autovector** (acept. *valor propio / vector propio*) |
| dimensionality reduction | bajar la dimensionalidad | **reducción de dimensionalidad** |
| agent | agente de la trampa | **agente** |
| agent loop / agent loop (ReAct) | el agente de la trampa | **bucle del agente** |
| tool | herramienta | **herramienta** |
| tool calling / function calling | llamado a funciones | **llamada a funciones / llamada de herramientas** |
| reasoning | la razonabilidad | **razonamiento** |
| inference | la inferencia | **inferencia** |
| fine-tuning (LLM) | afinación | **ajuste fino** |
| RAG (retrieval-augmented generation) | generación aumentada de recuperación | **RAG (generación aumentada por recuperación)** |
| attention | atención | **atención** |
| transformer | transformador eléctrico | **transformer** (invariable, en mayúscula si es arquitectura Transformer) |
| KV cache | caché de clave-valor de KV | **caché KV** |
| quantization | el cometido de cuantización | **cuantización** |
| batch / batching | lote de la hornada | **lote (batch)** |
| throughput / latency | anchura de banda / demora | **rendimiento / latencia** |
| evals / benchmarks | evaluaciones de evasión | **evaluaciones (evals) / benchmarks** |
| guardrails | barandillas | **salvaguardas** |
| prompt injection | inyección rápida | **inyección de prompts** |
| jailbreak | fuga de la cárcel | **jailbreak** (invariable) |
| fine-grained | fino graneado | **de grano fino** |
| framework | armazón | **framework** (o *entorno de trabajo* si ambiguo) |
| library | librería de la biblioteca | **biblioteca** (stdlib = *biblioteca estándar*) |
| deployment | despliegue de despliegue | **despliegue** |
| checkpoint | punto de control del checkpoint | **checkpoint** (o *punto de control* consistente) |
| cache | caché de la memoria | **caché** |
| embedding model | modelo de incrustación | **modelo de embeddings** |
| hallucination | allucinación | **alucinación** |
| ground truth | tierra cerca | **verdad de referencia (ground truth)** |
| load-bearing | cargadora | **esencial / que sostiene la estructura** |
| for free | por gratis (argentinismo) | **de forma gratuita** |
| table stakes | una mesa de apuestas | **el mínimo indispensable** |
| falls out (of the training) | se cae | **surge de forma natural** |

## Ortografía y estilo manual

- **Tuteo universal en imperativos**: `Instala tú` / `Ejecuta tú`. Nunca `usted`, nunca imperativos en ustedes (`Instalen`).
- **Sistema operativo neutro**: "sistema operativo" siempre; nunca "el OS".
- **Números decimales**: coma decimal (`3,14`) como convención es-ES neutra; en código
  conservar punto (los centinelas lo protegen).
- **Percentil / porcentaje**: "porcentaje" para %.
- **Puntuación española**: `¿` y `¡` siempre en interrogativas/exclamativas. Vigilar que
  no queden abiertas sin cerrar (bug conocido de MT: `¿ Quieres` sin cerrar).
- **Espaciado de centinelas**: nunca dejar texto pegado a un span protegido
  (`\`dog\`y` es bug; correcto: `` `dog` y ``).
- **Yo/tú consistente**: si el original dice "you will build", es "construirás" (tú),
  no "construirá" ni "construyamos".
- **No traducir comandos**, ni flags, ni identificadores (los centinelas los protegen,
  pero si un span se rompe, no "re-traducir" el comando por su cuenta).

## Reglas de no tocar (checklist de autoverificación del modelo)

Antes de devolver una lección traducida, el modelo de verificación comprueba:

1. Todos los centinelas `⁣PROTECT<number>⁣` presentes y en las posiciones originales.
2. Los apellidos de autores (Firth, Goodhart, Sutton, Bengio...) intactos.
3. Los términos del glosario arriba usados en **su forma fija**, no variantes creativas.
4. Una sola forma para cada concepto repetido en la lección.
5. Sin mezclar `tú`/`usted`; sin marcas de región.
6. Tablas: su contenido en español, jamás marcos tipo `|---|---|` alterados.
7. Encabezados centrados, formato `#` y `**bold**` preservados.
8. La primera línea del output es el H1 en español; jamás un preámbulo ("Aquí está...").
