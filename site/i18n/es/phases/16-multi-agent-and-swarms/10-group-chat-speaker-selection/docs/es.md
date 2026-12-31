# Chat grupal y selección del orador

> La orquestación de conversaciones compartidas reúne a N agentes en una sola conversación; una función de selección (LLM, round-robin o personalizada) decide quién habla a continuación. Este es el arquetipo de la conversación multiagente emergente — los agentes no conocen su papel en un grafo estático, simplemente reaccionan al pool compartido. AutoGen GroupChat y AG2 GroupChat son las implementaciones de referencia: la semántica de GroupChat de AutoGen v0.2 se preservó en el fork AG2; AutoGen v0.4 la reescribió como un modelo de actores dirigido por eventos. Microsoft puso AutoGen en modo de mantenimiento en febrero de 2026 y lo fusionó con Semantic Kernel en Microsoft Agent Framework (RC de febrero de 2026). La primitiva GroupChat sobrevive tanto en AG2 como en Microsoft Agent Framework — apréndela una vez, úsala en todas partes.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo primitivo)
**Tiempo:** ~60 minutos

## Problema

Los grafos estáticos (LangGraph) son excelentes cuando el flujo de trabajo es conocido. Las conversaciones reales no son estáticas: a veces el programador pregunta al revisor, a veces al investigador, a veces al escritor. Codificar de forma rígida cada posible traspaso produce una explosión de aristas. Quieres *agentes que reaccionen a un pool compartido*, con alguna función que decida quién habla a continuación.

Eso es exactamente lo que hace AutoGen GroupChat.

## Concepto

### La forma

```
              ┌─── shared pool ────┐
              │   m1  m2  m3  ...  │
              └─────────┬──────────┘
                        │ (everyone reads all)
      ┌───────┬─────────┼─────────┬───────┐
      ▼       ▼         ▼         ▼       ▼
    Agent A  Agent B  Agent C  Agent D  Selector
                                           │
                                           ▼
                                  "next speaker = C"
```

Cada agente ve todos los mensajes. En cada turno se invoca una función de selección para decidir quién habla a continuación.

### Las tres variantes de selector

**Round-robin.** Ciclo fijo. Determinista. Escala linealmente con N pero ignora el contexto — el programador recibe el turno aunque el tema sea una revisión legal.

**Selección por LLM.** Una llamada a un LLM que lee el pool reciente y devuelve el mejor siguiente orador. Consciente del contexto pero lenta: cada turno añade una llamada a un LLM. Es el valor por defecto de AutoGen.

**Personalizado.** Una función de Python con la lógica que tú quieras. Lo típico: selección por LLM con reglas de respaldo (p. ej., "dar siempre el turno al verificador después del programador").

### La API de ConversableAgent

```
agent = ConversableAgent(
    name="coder",
    system_message="You write Python.",
    llm_config={...},
)
chat = GroupChat(agents=[coder, reviewer, tester], messages=[])
manager = GroupChatManager(groupchat=chat, llm_config={...})
```

`GroupChatManager` contiene el selector. Cuando un agente completa su turno, el gestor llama al selector, que devuelve el siguiente agente. El bucle continúa hasta que se cumple una condición de terminación.

### Terminación

Tres patrones habituales:

- **Máximo de rondas.** Límite duro sobre el total de turnos.
- **Token "TERMINATE".** Los agentes pueden emitir un mensaje centinela; el gestor se detiene cuando aparece uno.
- **Comprobación de objetivo alcanzado.** Un verificador ligero se ejecuta en cada turno y detiene el chat al completarse.

### Linaje: forks y fusiones

A principios de 2025, Microsoft inició una reescritura importante de AutoGen (v0.4) en torno a un modelo de actores dirigido por eventos. La comunidad hizo un fork de la semántica de GroupChat de AutoGen v0.2 como AG2, preservando la API que los primeros adoptantes ya habían integrado.

En febrero de 2026, Microsoft anunció que AutoGen pasaría a modo de mantenimiento, con el modelo de actores dirigido por eventos fusionándose en **Microsoft Agent Framework** (RC de febrero de 2026, ahora fusionado con Semantic Kernel). El concepto de GroupChat sobrevive en ambas líneas; los detalles de implementación difieren. AG2 es el upstream preferido para código compatible con v0.2.

### Cuándo encaja GroupChat

- **Conversaciones emergentes.** No quieres predefinir cada posible siguiente orador.
- **Tareas con mezcla de roles.** El programador pregunta al investigador, el investigador al archivista, y el archivista vuelve a preguntar al programador. El flujo no es un DAG.
- **Resolución exploratoria de problemas.** Piensa en una "reunión de lluvia de ideas", no en una "cadena de montaje".

### Cuándo falla

- **Determinismo estricto.** El selector por LLM puede ser inconsistente. Mismo prompt, distintas ejecuciones, distinto siguiente orador.
- **Cascadas de sycophancy.** Los agentes ceden ante quien habla con más confianza. Contrarresta con prompts explícitos.
- **Hinchazón del contexto.** Cada agente lee todos los mensajes; tras 10 turnos el contexto es enorme. Usa proyecciones (Lección 15) para acotar las vistas.
- **Oradores dominantes.** Un agente domina la conversación porque el selector favorece sus especialidades. Introduce el equilibrio de oradores como característica del selector.

### Chat grupal frente a supervisor

Las mismas primitivas, valores por defecto distintos:

- Supervisor: un agente planifica y los demás ejecutan. El selector es "pregunta al planificador qué hacer".
- Chat grupal: todos los agentes son pares; el selector es una función sobre el pool compartido.

Ambos usan las cuatro primitivas de la Lección 04. El chat grupal usa por defecto una orquestación por selección con LLM y un estado compartido de pool completo.

```figure
swarm-speaker
```

## Constrúyelo

`code/main.py` implementa un GroupChat desde cero con la stdlib. Tres agentes (coder, reviewer, manager), variantes round-robin y de selección por LLM, y una terminación mediante un token `TERMINATE`.

La demo imprime la transcripción de la conversación más la traza de decisiones del selector para ambas variantes.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

## Úsalo

`outputs/skill-groupchat-selector.md` configura un selector de GroupChat para una tarea dada — round-robin frente a selección por LLM frente a personalizado, y qué entradas del selector usar (mensajes recientes, especialidades de los agentes, recuentos de turnos).

## Lánzalo

Lista de comprobación:

- **Límite máximo de rondas.** Siempre. 10-20 para tareas típicas.
- **Métrica de equilibrio de oradores.** Registra los turnos por agente; alerta cuando el desequilibrio supere un umbral.
- **Token de terminación.** `TERMINATE` o un agente verificador dedicado.
- **Proyección o memoria acotada.** Tras unos 10 mensajes, considera dar a cada agente solo una vista acotada para evitar la hinchazón del contexto.
- **Registro del selector.** En las variantes de selección por LLM, registra tanto la entrada del selector como su elección. De lo contrario, la depuración es imposible.

## Ejercicios

1. Ejecuta `code/main.py`. Compara la conversación con round-robin frente a selección por LLM. ¿Qué agente domina en cada caso?
2. Añade una regla "max-speaks-per-agent" en el selector. ¿Cómo afecta esto a la transcripción?
3. Implementa una terminación por objetivo alcanzado: detén el chat cuando el revisor devuelva "approved". ¿Con qué frecuencia se activa antes del límite de rondas?
4. Lee la documentación estable de AutoGen sobre GroupChat (https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html). Identifica el selector por defecto que utiliza `GroupChatManager`.
5. Lee el repositorio de AG2 (https://github.com/ag2ai/ag2) y compara su GroupChat de v0.2 con la versión dirigida por eventos de v0.4. ¿Qué propiedad concreta (rendimiento, tolerancia a fallos, composabilidad) añade v0.4?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| GroupChat | "Agentes en una misma sala de chat" | Pool de mensajes compartido + función de selección. Primitiva de AutoGen / AG2. |
| Selección del orador | "Quién habla a continuación" | La función que elige al siguiente agente. Round-robin, selección por LLM o personalizada. |
| GroupChatManager | "El anfitrión de la reunión" | Componente de AutoGen que posee el selector e itera sobre los turnos. |
| ConversableAgent | "El agente base" | Clase base de AutoGen; un agente que puede enviar y recibir mensajes. |
| Token de terminación | "La palabra de parada" | Cadena centinela (normalmente `TERMINATE`) que finaliza el chat. |
| Orador dominante | "Un agente domina" | Modo de fallo en el que el selector sigue eligiendo al mismo agente. |
| Hinchazón del contexto | "El pool crece sin límite" | Cada agente lee todos los mensajes previos; el contexto crece con los turnos. |
| Proyección | "Vista acotada" | Vista específica por rol sobre el pool compartido para evitar la hinchazón del contexto. |

## Lecturas adicionales

- [Documentación de AutoGen sobre chat grupal](https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html) — la implementación de referencia
- [Repositorio de AG2](https://github.com/ag2ai/ag2) — continuación comunitaria de AutoGen v0.2
- [Documentación de Microsoft Agent Framework](https://learn.microsoft.com/en-us/agent-framework/) — el sucesor fusionado, RC de febrero de 2026
- [Notas de la versión de AutoGen v0.4](https://microsoft.github.io/autogen/stable/) — detalles de la reescritura como modelo de actores dirigido por eventos