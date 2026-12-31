# Orquestación y delegación multiagente

> Delega una pregunta acotada, no toda tu incertidumbre.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** [Cómo controlar la delegación en un bucle de herramientas](../../10-tool-use-and-agentic-loops/), Fase 14, lecciones 12 y 28
**Tiempo:** ~135 minutos

## Objetivos de aprendizaje

- Elegir entre los patrones de agente único, coordinador, canal secuencial, paralelo y revisor
- Escribir tareas delegadas con alcance, herramientas, salidas y criterios de finalización
- Usar el aislamiento de contexto para reducir el bloat y proteger el juicio independiente
- Distinguir prerrequisitos deterministas de decisiones adaptativas del modelo
- Combinar resultados parciales sin perder procedencia, errores ni vacíos sin resolver

## El problema

Un agente de investigación tiene un prompt enorme. Busca en seis fuentes, compara
afirmaciones, calcula confianza, escribe un informe, revisa citas y decide si
necesita más investigación. A medida que crece la tarea, olvida las restricciones
iniciales y repite búsquedas. El equipo lo parte en cinco agentes con herramientas
amplias y la instrucción "colaborad hasta que el informe sea excelente".

El nuevo sistema cuesta más y es más difícil de depurar. Dos agentes investigan la
misma afirmación. Uno devuelve prosa donde el coordinador espera JSON. El revisor
ve el razonamiento del generador y repite sus supuestos. Un agente falla en
silencio, pero la síntesis final trata el resultado ausente como evidencia negativa.

La arquitectura multiagente no resolvió la descomposición. Hizo más caro el contrato
que faltaba.

## El concepto

### Decide por qué existe otro contexto

Crea un subagente solo cuando aporta un beneficio concreto:

- aislamiento de contexto para una preocupación acotada
- ejecución paralela de trabajo independiente
- herramientas o instrucciones especializadas
- revisión independiente sin el contexto del generador
- protección del presupuesto de contexto del coordinador

Si la subtarea es una función determinista, usa una herramienta. Si es guía
reutilizable cargada bajo demanda, usa una skill. Si necesita su propio loop de
razonamiento, evidencia y condición de parada, un subagente puede encajar.

### Empieza con cinco patrones

```mermaid
flowchart TD
    U["Objetivo del usuario"] --> C["Coordinador"]
    C --> A["Investigación de fuentes"]
    C --> B["Investigación del sistema"]
    C --> D["Investigación de riesgos"]
    A --> S["Síntesis"]
    B --> S
    D --> S
    S --> R["Revisor independiente"]
    R --> G{"¿La cobertura es suficiente?"}
    G -->|"sí"| O["Resultado final"]
    G -->|"carencias"| C
```

#### Agente único

Mejor cuando un contexto puede contener la evidencia requerida y la trayectoria de
herramientas es corta. Es el sistema más fácil de evaluar.

#### Canal secuencial

Cada etapa tiene un predecesor fijo. Úsalo cuando el orden y los prerrequisitos
son conocidos, como extraer, validar, revisar y luego renderizar.

#### Fan-out paralelo y reduce

Las tareas independientes se ejecutan a la vez y un reducer combina resultados
estructurados. Úsalo para revisión por archivo o investigación independiente de
fuentes. No paralelices pasos que dependen de los descubrimientos de otros.

#### Coordinador y especialistas

Un coordinador selecciona y delega trabajo según el vacío actual. Úsalo cuando la
descomposición no se puede conocer del todo al inicio.

#### Generador y revisor independiente

Un contexto crea; otro recibe el artefacto, la evidencia y la rúbrica sin la
narrativa interna persuasiva del generador. El requisito es la independencia, no
una segunda opinión de la misma conversación.

### Escribe un contrato de delegación

Una tarea delegada útil contiene:

```text
Objetivo: un resultado del que responde el subagente
Alcance: archivos, fuentes, afirmaciones o sistemas incluidos y excluidos
Entradas: evidencia de fuentes autorizadas y estado actual
Herramientas permitidas: capacidades mínimas necesarias
Restricciones: tiempo, turnos, costo, seguridad y formato
Salida: esquema verificable por programa con procedencia y errores
Finalización: condiciones observables para los estados done, partial o blocked
Traspaso: qué debe hacer el coordinador en cada estado
```

"Investiga el tema a fondo" no define terminado. "Devuelve hasta cinco afirmaciones
respaldadas, cada una con ID de fuente, fecha, referencia al fragmento citado, clase
de confianza, lista de conflictos y preguntas sin resolver" sí.

### Mantén la secuencia determinista fuera del modelo

Si la revisión debe ocurrir después de los tests, el código impone ese orden. Si
cada archivo debe recibir una revisión local antes de la revisión de consistencia
entre archivos, la orquestación rastrea el manifiesto y bloquea la segunda pasada
hasta que la primera esté completa.

No dependas de un prompt de coordinador para recordar prerrequisitos duros bajo
presión de contexto.

Claude decide preguntas semánticas, como qué afirmación faltante requiere más
investigación. El código decide invariantes como concurrencia máxima, salidas
requeridas, estado de aprobación y orden de etapas.

### Usa el límite de tarea deliberadamente

En Claude Code y en los armazones de agentes, un límite de tarea o de subagente
puede proporcionar un contexto aislado y un conjunto de herramientas restringido.
La configuración exacta cambia con el tiempo, así que verifica la documentación
actual. Los principios de diseño duraderos son:

- pasa solo la evidencia que el subagente necesita
- restringe herramientas con listas de permitidos explícitas
- solicita metadatos estructurados con el resultado
- ejecuta llamadas independientes en paralelo solo cuando no dependan entre sí
- mantén al coordinador responsable de las restricciones globales y del estado final
- bifurca una sesión cuando explorar una alternativa no debe mutar la original

El aislamiento previene el bloat de contexto. No garantiza independencia factual si
todos los agentes reciben la misma evidencia defectuosa o la misma rúbrica.

### Preserva tres estados de resultado

Cada subtarea debería devolver:

- complete: contrato solicitado satisfecho
- partial: trabajo válido más vacíos nombrados o fuentes fallidas
- blocked: ningún progreso seguro sin nueva autoridad o estado

Nunca conviertas partial en complete porque algunos campos estén presentes. El
coordinador debe propagar la evidencia faltante y los errores estructurados a la
síntesis.

### Combina por identidad y procedencia

Un reducer necesita claves estables. Para revisión de código, usa identificadores
de archivo y de hallazgo. Para investigación, usa identificadores de afirmación y
de fuente. Para soporte, usa identificadores de ticket y de acción.

Las reglas de merge deben especificar:

- manejo de duplicados
- preservación de conflictos
- precedencia de fuente si existe
- comparación de frescura
- entradas incompletas
- agregación de confianza
- escalado cuando los agentes discrepan

No dejes que el sintetizador esconda conflictos para producir prosa más suave.

### Evalúa la trayectoria

La salida final puede parecer correcta mientras la orquestación desperdicia
trabajo o cruza un límite. Prueba:

- selección correcta del subagente
- uso permitido de herramientas
- sin duplicación de propiedad de tareas
- orden de prerrequisitos
- esquema de resultados y propagación de errores
- presupuesto de turns y coste
- independencia del revisor
- completitud del estado final

Usa fallos de herramientas sintéticos y resultados parciales. El happy path es la
prueba menos interesante.

## Constrúyelo

## Laboratorio interactivo

```figure
16-multi-agent-topology
```

Usa el explorador de topologías antes de añadir agentes. Compara un contexto
único, canal secuencial, fan-out paralelo, coordinador y revisor independiente;
la figura expone coste de coordinación, prerrequisitos y riesgo de resultados
parciales.

## Laboratorio práctico

Diseña el canal de investigación acotado que aparece abajo y luego elimina un
contexto innecesario, justificando si el resultado medible cambia.

## Artefacto entregado

El [`outputs/orchestration-contract.md`](../outputs/orchestration-contract.md)
relleno es un traspaso concreto de un canal de investigación, no una hoja de
trabajo en blanco.

## Verifícalo

Valida localmente sus identidades de tarea, orden de dependencias, presupuestos,
estado parcial y aislamiento del revisor:

```bash
cd certifications/claude/lessons/16-multi-agent-orchestration-and-delegation
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Modifica una dependencia o elimina la regla de estado parcial y confirma que el
verificador bloquea el paquete. El quiz de la lección prueba decisiones de
topología después del build.

## Conexión con el capstone

Reutiliza el contrato verificado como la sección de orquestación del capstone de
escenario Architect Foundations.

Diseña un canal de investigación multiagente para una decisión técnica.

### Paso 1: Define el contrato final

Especifica el brief de decisión, el esquema de afirmaciones, los requisitos de
fuente y la representación de vacíos sin resolver antes de definir agentes.

### Paso 2: Prueba una línea base de agente único

Mide calidad, coste, latencia, trabajo repetido y crecimiento de contexto. No
añadas agentes sin un fallo en la línea base.

### Paso 3: Identifica límites de contexto

Parte solo las preocupaciones que se benefician de aislamiento, paralelismo,
especialización o revisión independiente. Registra la mejora esperada de cada
nuevo contexto.

### Paso 4: Escribe contratos de tarea

Crea una tabla:

| Tarea | Alcance | Herramientas permitidas | Salida | Hecho | Parcial | Presupuesto |
|-------|---------|-------------------------|--------|-------|---------|-------------|

### Paso 5: Codifica los prerrequisitos

Usa un grafo de dependencias o una máquina de estados. El revisor no puede
ejecutarse hasta que todos los estados de investigación requeridos estén
completos o explícitamente parciales.

### Paso 6: Ataca la fusión como equipo rojo

Inyecta afirmaciones duplicadas, fechas contradictorias, un agente fallido, evidencia
obsoleta y un resultado con el esquema equivocado. Verifica que la síntesis no
borra el fallo en silencio.

## Úsalo

Para revisión de un codebase, una forma confiable es:

1. Construir un manifiesto de archivos y preocupaciones entre archivos.
2. Ejecutar revisiones acotadas por archivo en paralelo con herramientas de solo lectura.
3. Normalizar los hallazgos a un esquema compartido.
4. Ejecutar una pasada entre archivos sobre el manifiesto y los hallazgos normalizados.
5. Usar un revisor independiente para rechazar evidencia débil y duplicados.
6. Aplicar cambios aceptados solo después de tests deterministas y puertas de alcance.

No pidas a todos los agentes inspeccionar el repositorio completo. Eso duplica
contexto y vuelve ambigua la propiedad.

Para soporte al cliente, asigna roles por autoridad además de experiencia. Un
investigador de políticas puede leer documentos. Un recomendador de reembolsos
puede analizar un caso. Solo un ejecutor aprobado separado debería recibir
autoridad de escritura.

## Patrones de decisión para el examen

Elige aplicación estructural para prerrequisitos y autoridad. Elige subagentes
para razonamiento aislado, no para llamadas de utilidad deterministas.

Las opciones fuertes suelen:

- usar un coordinador con especialistas acotados
- restringir herramientas por rol
- devolver resultados estructurados y estados parciales
- paralelizar tareas independientes
- mantener la revisión independiente en un contexto nuevo
- preservar la procedencia de fuentes y errores
- re-delegar solo los vacíos identificados

Las opciones débiles piden a más agentes que compartan el mismo prompt amplio y el
mismo conjunto de herramientas.

## Trampas comunes

### Agente por paso

Un paso fijo no necesita un contexto autónomo. Usa código o una herramienta cuando
la operación sea determinista.

### Paralelo por defecto

Las tareas dependientes en paralelo usan supuestos obsoletos y requieren una
reparación de merge costosa.

### Coordinador como almacén de datos

Las transcripciones completas de subagentes inflan el contexto global. Devuelve
resultados estructurados compactos y conserva la evidencia detallada fuera del
prompt.

### Revisor con el contexto del generador

El revisor hereda el mismo encuadre y se convierte en un editor de estilo.
Proporciona el artefacto, la evidencia y la rúbrica en un contexto limpio.

## Ejercicios

1. Convierte un prompt de agente único sobrecrecido en responsabilidades de
   herramienta, skill y subagente. Justifica cada límite.
2. Diseña el comportamiento de resultado parcial cuando uno de tres investigadores
   de fuentes agota el tiempo.
3. Añade prerrequisitos deterministas a un canal de revisión por archivo y entre archivos.
4. Compara descomposición secuencial y adaptativa en el mismo conjunto de evaluación.
5. Crea un test de trayectoria que falle cuando dos agentes dupliquen la propiedad
   de una tarea.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| Coordinator | El agente más listo | El contexto responsable de la descomposición, las restricciones globales, el merge y la finalización |
| Subagent | Una llamada a función | Un loop de razonamiento aislado con una tarea y herramientas acotadas |
| Fan-out | Usar muchos agentes | Ejecutar tareas acotadas e independientes de forma concurrente |
| Reduce | Resumir todo | Combinar resultados estructurados con reglas explícitas de conflicto y estado parcial |
| Handoff | Enviar prosa | Transferir estado tipado, evidencia, errores y siguiente responsabilidad |
| Reviewer independiente | Preguntar de nuevo | Evaluar artefacto y evidencia en un contexto aislado de la persuasión del generador |

## Lectura adicional

- [Documentación de Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) para las capacidades actuales de subagentes y sesiones
- [Construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents) para patrones de orquestación
- Fase 14, lección 28 para una comparación de orquestación más amplia
- Fase 14, lección 39 para el diseño de revisores independientes