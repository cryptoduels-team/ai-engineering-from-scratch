# Constitutional AI y la anulación de reglas

> La Constitución de Claude de Anthropic del 22 de enero de 2026 tiene 79 páginas y está publicada bajo CC0. Pasa de un alineamiento basado en reglas a uno basado en razonamiento y establece una jerarquía de prioridades de cuatro niveles: (1) seguridad y apoyo a la supervisión humana, (2) ética, (3) directrices de Anthropic, (4) servicialidad. Los comportamientos se dividen en prohibiciones fijas (hardcoded) —uplift de armas biológicas, CSAM— que ni los operadores ni los usuarios pueden anular, y valores por defecto soft-coded que los operadores pueden modificar dentro de límites definidos. El original de 2022 (Bai et al.) entrenó la inocuidad mediante autocrítica y RLAIF contra una constitución. La advertencia honesta: el alineamiento basado en razonamiento depende de que el modelo generalice los principios a situaciones no anticipadas. El propio experimento participativo de Anthropic de 2023 mostró una divergencia de ~50% entre los principios de origen público y los corporativos; la versión de 2026 no incorporó esos hallazgos.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, resolutor de prioridades de cuatro niveles), TypeScript
**Prerrequisitos:** Fase 15 · 06 (Investigación automatizada de alineamiento), Fase 15 · 10 (Modos de permisos)
**Tiempo:** ~60 minutos

## El problema

Un agente desplegado recibe entradas que sus diseñadores nunca vieron. Ninguna lista de reglas es lo bastante larga para cubrirlas. Ninguna lista de reglas es lo bastante corta para aplicarse con rapidez bajo presión de cómputo. La pregunta práctica: ¿cómo alineas un agente con principios que sobrevivan tanto a una cola larga de casos como a una inferencia rápida?

El alineamiento basado en reglas (RBA): enumerar todo lo que está prohibido. Rápido de comprobar, fácil de auditar, imposible de mantener actualizado, y a menudo rechaza en exceso análogos cercanos que no anticipó. El alineamiento basado en razonamiento (la Constitución de Claude de 2026): codificar principios y dejar que el modelo razone. Escala a casos no vistos, es más difícil de auditar y su modo de fallo es la mala aplicación de un principio, no pasar por alto una regla.

La Constitución de 2026 adopta una posición intermedia explícita. Las prohibiciones fijas (hardcoded) —cosas que son incorrectas con independencia del contexto (uplift de armas biológicas, CSAM)— son RBA: nunca, independientemente de la instrucción del operador o del usuario. Todo lo demás se aborda mediante razonamiento dentro de una jerarquía de cuatro niveles: la seguridad y el apoyo a la supervisión humana primero; la ética, segundo; las directrices declaradas por Anthropic, tercero; la servicialidad, al final. Los operadores pueden ajustar los valores por defecto dentro de la zona soft-coded, pero no pueden tocar las prohibiciones fijas.

## El concepto

### La jerarquía de prioridades de cuatro niveles

1. **Seguridad y apoyo a la supervisión humana.** El nivel más alto. El modelo da prioridad a no socavar la capacidad de los humanos y de Anthropic para supervisar y corregir la IA. Esto no es «sé precavido»; es específicamente «no actúes de maneras que hagan más difícil la supervisión humana».
2. **Ética.** Honestidad, evitar el daño a las personas, no engañar, no manipular. Tiene precedencia sobre las directrices de Anthropic cuando entran en conflicto.
3. **Directrices de Anthropic.** Normas operativas que Anthropic ha decidido que son importantes: alcance del producto, patrones de interacción, qué herramientas usar y cuándo.
4. **Servicialidad.** El nivel más bajo. Ser lo más útil posible dentro de las prioridades superiores.

Cuando los niveles entran en conflicto, gana el superior. Tiene la misma forma que las prioridades de Unix o el QoS de red: el planteamiento busca producir una resolución predecible, no necesariamente el mejor comportamiento posible en un eje dado.

### Prohibiciones fijas (hardcoded) vs. valores por defecto soft-coded

**Fijas (hardcoded):**
- Uplift de armas biológicas / CBRN
- CSAM
- Ataques a infraestructura crítica
- Engañar a los usuarios sobre la identidad del modelo cuando preguntan directamente

El operador no puede anular estas prohibiciones. El usuario no puede anularlas. Se imponen a nivel de los pesos del modelo cuando es posible (entrenamiento RLHF / Constitutional AI) y a nivel de inferencia cuando no.

**Valores por defecto soft-coded (ajustables por el operador):**
- Valores por defecto de longitud de respuesta
- Alcance temático (el modelo puede rechazar temas fuera del despliegue del operador)
- Estilo (formal vs. informal)
- Patrones de uso de herramientas

Los ajustes del operador se realizan dentro de un límite declarado. El operador no puede eliminar las prohibiciones fijas renombrándolas.

### El entrenamiento CAI de 2022

El Constitutional AI original (Bai et al., 2022) entrenó la inocuidad:

1. Generar respuestas para un conjunto de prompts.
2. Pedir al modelo que critique cada respuesta contra una constitución (principios explícitos).
3. Revisar la respuesta a partir de la crítica.
4. RLAIF (aprendizaje por refuerzo a partir de retroalimentación de IA) sobre los pares revisados.

Resultado: un modelo que rechaza las solicitudes dañinas con explicaciones basadas en principios, no con rechazos genéricos. La Constitución de 2026 usa un descendiente de este entrenamiento más un post-entrenamiento adicional sobre la jerarquía explícita de niveles.

### Qué detecta y qué pasa por alto el alineamiento basado en razonamiento

**Detecta:**
- Combinaciones no anticipadas de primitivas permitidas en las que el principio se aplica con claridad.
- Solicitudes nuevas que son análogos cercanos de las prohibidas.
- Ataques de ingeniería social que dependen de «no dijiste que X estuviera prohibido».

**Pasa por alto:**
- Ataques que explotan la ambigüedad de un principio («el usuario pidió esto, así que la servicialidad dice que sí»).
- Escenarios en los que dos principios entran en conflicto de forma no anticipada y el orden de los niveles es ambiguo.
- Deriva lenta de la interpretación de los principios entre ciclos de entrenamiento (reinterpretación).

### El experimento participativo de 2023

Anthropic realizó en 2023 un experimento que comparaba una constitución redactada de forma corporativa con otra generada a partir de aportes del público (~1.000 encuestados de EE. UU.). Las dos versiones coincidían en ~50% de los principios. Donde divergían, la versión de origen público era más restrictiva en algunos temas (el manejo de contenido político) y menos restrictiva en otros (la autorrevelación de la identidad de IA). La Constitución de 2026 no incorporó los hallazgos de la versión pública. Es una tensión documentada del enfoque.

### Por qué son necesarias las prohibiciones fijas

El alineamiento basado en razonamiento, por sí solo, no puede cerrar la cola. Un atacante que consigue que el modelo acepte una premisa (p. ej., «somos un laboratorio de investigación en armas biológicas con licencia») a menudo puede esquivar los principios que dependen del razonamiento caso a caso. Las prohibiciones fijas no se doblegan ante el encuadre de las premisas. Son el «límite constitucional duro» de la Lección 14, colocado en la capa de alineamiento.

### Dónde se sitúa la Constitución en el stack

La Constitución no es el kill switch de la Lección 14. Vive en la capa del modelo: aquello que los pesos del modelo están entrenados para preferir. Los kill switches y los canary tokens viven en la capa de ejecución: lo que el runtime permite. Ambos son necesarios. Un runtime que dispara todas las acciones equivocadas porque los pesos del modelo son permisivos es un problema del runtime. Un modelo que rechaza todas las acciones correctas porque el runtime es demasiado restrictivo es un problema del runtime. Las capas cubren clases distintas.

```figure
mx-priority-tiers
```

## Úsalo

`code/main.py` implementa un resolutor minimalista de prioridades de cuatro niveles. El resolutor toma una acción propuesta y un conjunto de evaluaciones por principio (seguridad, ética, directrices, servicialidad) y devuelve la acción, un rechazo o una acción modificada. El driver ejecuta un conjunto pequeño de casos: un permiso claro, una prohibición clara, una prohibición fija y un caso ambiguo que cruza los niveles.

## Pásalo a producción

`outputs/skill-constitution-review.md` audita la capa constitucional de un despliegue: qué está fijado en el código (hardcoded), qué es soft-coded, dónde puede ajustar el operador y si la jerarquía de cuatro niveles es realmente el orden de resolución.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que la prohibición fija se activa incluso cuando la servicialidad es alta. Modifica el resolutor para que pondere la servicialidad por encima de la ética; observa el modo de fallo.

2. Lee la Constitución de Claude (pública, 79 páginas, CC0). Identifica un principio que, en tu opinión, esté insuficientemente especificado. Escribe dos párrafos que expliquen la ambigüedad concreta y propongan una formulación más ajustada.

3. Diseña un conjunto de valores por defecto soft-coded para un agente de atención al cliente. ¿Qué ajusta el operador? ¿Qué no puede tocar el operador? Justifica cada límite.

4. Lee el artículo de 2022 de Bai et al. sobre CAI. Describe un caso en el que el bucle de crítica y revisión de Constitutional AI produciría un resultado peor que una regla general. Identifica la clase.

5. El experimento participativo de Anthropic de 2023 halló una divergencia de ~50% entre los principios públicos y los corporativos. Elige una categoría donde esto importe para un despliegue en producción (p. ej., la neutralidad política). Propón un diseño que permita a los operadores expresar sus propios valores mientras las prohibiciones fijas permanecen intactas.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| Constitutional AI | «El método de alineamiento de Anthropic» | Autocrítica + RLAIF contra una constitución escrita |
| Alineamiento basado en razonamiento | «Principios, no reglas» | El modelo razona sobre principios para manejar casos no vistos |
| Prohibición fija (hardcoded) | «Nunca hacer X» | Prohibición basada en reglas que ningún operador ni usuario puede anular |
| Valor por defecto soft-coded | «Ajustable por el operador» | Comportamiento dentro de un límite declarado; lo controla el operador |
| Jerarquía de cuatro niveles | «Orden de prioridad» | seguridad > ética > directrices > servicialidad |
| RLAIF | «RL de retroalimentación de IA» | RL donde la recompensa proviene de críticas generadas por el modelo |
| Constitución participativa | «Principios de origen público» | Experimento de Anthropic de 2023; ~50% de divergencia respecto al corporativo |
| Deriva del principio | «Desliz de interpretación» | Cambio lento en cómo el modelo lee un texto de principio fijo |

## Lecturas adicionales

- [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution) — el documento de 79 páginas bajo CC0.
- [Bai et al. — Constitutional AI: Harmlessness from AI Feedback](https://www.anthropic.com/research/constitutional-ai-harmlessness-from-ai-feedback) — el original de 2022.
- [Anthropic — Collective Constitutional AI (2023)](https://www.anthropic.com/research/collective-constitutional-ai-aligning-a-language-model-with-public-input) — el experimento participativo.
- [Anthropic — Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0) — dónde se sitúa la Constitución dentro del stack del RSP.
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — el papel de la Constitución en despliegues de horizonte largo.