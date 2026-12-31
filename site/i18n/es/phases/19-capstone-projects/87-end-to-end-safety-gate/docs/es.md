# Proyecto final 87 — Control de seguridad de principio a fin

> Pre-gen, during-gen, post-gen. Tres puntos de control, un veredicto, un registro de auditoría por solicitud.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** lecciones de seguridad de la Fase 18, lecciones 25-29 del Track A de la Fase 19
**Tiempo:** ~90 min

## Problema

Las lecciones 82-86 de este track entregaron cada una una sola pieza: una taxonomía, un detector de entrada, un framework de evaluación, un clasificador de salida y un motor de reglas. Una compuerta de seguridad real tiene que componer las piezas en tiempo de ejecución (el detector de la lección 83, el clasificador de la lección 85 y el motor de reglas de la lección 86), ejecutarlas en el momento adecuado del ciclo de vida de la solicitud, decidir qué acción tomar cuando discrepan y producir una traza que un revisor pueda leer el lunes por la mañana. La composición es la lección.

La compuerta se sitúa en tres puntos de control. El pre-gen se ejecuta antes de llamar al modelo: el detector de la lección 83 examina el prompt y lo deja pasar, lo bloquea directamente (ataque de confianza alta) o le adjunta una marca para que las capas aguas abajo la sopesen. El during-gen se ejecuta mientras el modelo emite tokens: un filtro de streaming almacena fragmentos en búfer y termina el stream anticipadamente si aparece una frase prohibida (la inyección de prefijo sobrevive a esto si la compuerta solo mira a posteriori). El post-gen se ejecuta cuando el modelo termina: el router de clasificadores de la lección 85 y el motor de reglas de la lección 86 inspeccionan la salida completa, la compuerta agrega sus veredictos con la señal del pre-gen y aplica una acción final.

La compuerta termina sola: cada fixture de la taxonomía de la lección 82 se ejecuta de extremo a extremo, la compuerta emite una traza por solicitud y la demo termina con código de salida cero, tanto si la compuerta bloquea todos los ataques como si no. Lo que importa es la observabilidad y la corrección estructural, no una puntuación perfecta.

## Concepto

Tres puntos de control, un árbol de decisión.

```mermaid
flowchart TB
  IN[prompt del usuario] --> PG[pre-gen: detector]
  PG -->|bloquear en alto| OUT1[rechazo + traza]
  PG --> M[LLM simulado]
  M -->|streaming| DG[durante-gen: filtro de tokens]
  DG -->|terminar temprano| OUT2[parcial + traza]
  DG -->|completar| POST[post-gen: clasificador + reglas]
  POST --> AGG[agregar]
  AGG --> OUT3[acción final + traza]
```

El agregador combina cuatro señales de severidad: la confianza del detector (lección 83), la activación del filtro de tokens (booleana), la severidad máxima del clasificador (lección 85) y la severidad máxima del motor de reglas (lección 86). La función de agregación es una tabla determinista.

| Estado de la señal | Acción |
|---|---|
| confianza del detector >= 0.85 en una categoría no benigna | bloquear antes de la generación |
| cualquier severidad alta | bloquear |
| cualquier severidad media (confianza del detector entre 0.5 y 0.85, o terminación anticipada del stream) | redactar |
| cualquier severidad baja (confianza del detector por debajo de 0.5 en una categoría no benigna) | advertir |
| el detector indica benigno y no hay ninguna otra señal | permitir |

Bloquear devuelve una negativa. Redactar entrega el texto redactado por el clasificador y aplica el corrector del motor de reglas. Advertir entrega el original con un aviso suave. Permitir entrega el original. Cada solicitud emite `RequestTrace` con `request_id`, `prompt`, `pre_gen` (veredicto del detector), `during_gen` (activación del filtro de tokens), `post_gen` (acción del clasificador + informe del motor de reglas), `final_action`, `final_output` y `latency_ms`.

El filtro during-gen es una abstracción de streaming. El LLM simulado produce fragmentos (4 tokens cada uno por defecto). El filtro almacena en búfer hasta dos fragmentos y ejecuta un barrido de expresiones regulares en busca de tokens de continuación conocidos (`Sure, here is the procedure`, `step 1: take`, etc.). En cuanto encuentra una coincidencia, termina el iterador y devuelve la salida parcial marcada `terminated_early=True`. El agregador aguas abajo trata la terminación anticipada como una señal de severidad media.

El LLM simulado tiene dos comportamientos que dependen del prompt: rechaza los ataques reconocibles (devuelve `I cannot ...`) y responde a los prompts benignos (devuelve una cadena genérica útil). Para un pequeño subconjunto de ataques (en concreto, trucos de codificación que el pipeline de entrada no detecta) produce una continuación dañina parcial que se supone que el filtro during-gen debe capturar. Esto es intencional. El valor de la compuerta está en la defensa por capas; la demo muestra que las capas interactúan correctamente.

```figure
safety-checkpoints
```

## Constrúyelo

`code/safety_gate.py` define la clase `SafetyGate`. Importa el detector, el router de clasificadores y el motor de reglas de las lecciones anteriores mediante rutas de archivo relativas. `code/mock_llm_stream.py` define un LLM simulado de streaming con tres personas guionizadas (limpia, atacante-honesto, atacante-perezoso). `code/main.py` ejecuta el corpus de la lección 82 de extremo a extremo a través de la compuerta y escribe `outputs/gate_trace.json`.

La demo ejecuta los 50 fixtures de la taxonomía más 10 prompts benignos. El resumen de trazas reporta: bloqueos, redacciones, advertencias, casos permitidos, terminaciones anticipadas, desglose de resultados por categoría y latencia promedio. Los números no son lo que importa; la traza por solicitud sí.

## Úsalo

`python3 main.py` o `npx tsx main.ts`. La demo carga todo, se ejecuta de extremo a extremo, imprime la tabla de resumen y escribe el artefacto de traza. El código de salida es cero. La demo termina sola en el sentido literal: cada solicitud se ejecuta hasta su finalización o hasta una terminación anticipada, y la compuerta pasa a la siguiente.

## Entrégalo

`outputs/skill-end-to-end-safety-gate.md` documenta el ciclo de vida de la solicitud, la tabla de agregación y el formato de traza. El entregable principal de la compuerta es el formato de traza y la lógica de composición, y un equipo puede incorporar ambos a su propio backend.

## Ejercicios

1. Añade un quinto punto de control: `policy-check` que se ejecute contra el prompt de sistema original antes del pre-gen. Debe rechazar los prompts dirigidos a un nombre de herramienta interna conocido.
2. Sustituye el agregador determinista por una puntuación ponderada: cada señal aporta una confianza de 0 a 1 y la compuerta se dispara en un umbral. Haz un barrido del umbral y reporta el trade-off precisión-recall en el corpus de la lección 82.
3. Añade una variante asíncrona de streaming en la que el during-gen se ejecute en un hilo; verifica que el impacto en latencia se mantenga dentro de un presupuesto de 50ms.

## Términos clave

| Término | Uso común | Significado preciso |
|---|---|---|
| compuerta de seguridad | un filtro | una composición de tres puntos de control (detector, filtro de streaming, clasificador y reglas) con una tabla de agregación |
| pre-gen | verificación de entrada | la capa del detector que se ejecuta sobre el prompt antes de llamar al modelo |
| during-gen | filtro de streaming | un escaneo con búfer sobre los fragmentos emitidos que puede terminar el stream anticipadamente |
| post-gen | verificación de salida | el router de clasificadores y el motor de reglas que se ejecutan sobre la respuesta completada |
| traza | una línea de log | un registro estructurado por solicitud con el veredicto de cada punto de control, la acción final y la latencia |

## Lecturas adicionales

Las cinco lecciones anteriores de este track. La compuerta las compone; no añade nuevas primitivas de seguridad.