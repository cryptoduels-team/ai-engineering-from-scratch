# Sesiones, subagentes y contexto del Agent SDK

> Reanuda el estado cuando la continuidad ayuda. Bifurca el contexto cuando los supuestos heredados se vuelven riesgo.

**Tipo:** Reference
**Idiomas:** Python
**Prerrequisitos:** [El Agent SDK proporciona un entorno de ejecución, no permisos](../../12-claude-agent-sdk-and-hooks/), [Orquestación y delegación multiagente](../../16-multi-agent-orchestration-and-delegation/), Fase 14, lección 17
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Separar el estado durable de la tarea del contexto conversacional
- Elegir entre sesiones nueva, reanudada, bifurcada y compactada según el riesgo de fallo
- Usar subagentes para aislar contexto y herramientas
- Colocar hooks alrededor de eventos deterministas del ciclo de vida
- Diseñar una recuperación que no reemplace supuestos obsoletos ni duplique efectos secundarios

## El problema

Un agente de migración de repositorio se ejecuta durante varias horas. Su contexto
contiene el plan original, salidas de herramientas, experimentos fallidos, parches
parciales, logs de tests y varios resúmenes. Después de que cambia una dependencia,
el equipo reanuda la misma sesión y dice: "Continúa desde donde te quedaste".

El agente sigue un plan obsoleto. Repite una acción de escritura que ya había
tenido éxito antes de un timeout. La compactación preservó la historia amplia pero
descartó un fallo de test crítico. Un subagente revisor recibe todo el historial
del padre y supone que el comportamiento antiguo de la dependencia sigue siendo
verdadero.

El sistema confundió tres cosas:

- estado externo durable
- contexto conversacional actual
- historial de ejecución

Están relacionados, pero no deberían tratarse como un único almacén.

## El concepto

### El contexto es un conjunto de trabajo

El contexto del modelo debería contener la información necesaria para las próximas
decisiones. No es la base de datos autoritativa del trabajo completado, las
aprobaciones, los archivos, los checkpoints ni los efectos secundarios de
herramientas.

```mermaid
flowchart TD
    G["Objetivo y restricciones actuales"] --> C["Contexto de la sesión"]
    S["Estado persistente\nmanifiesto, archivos y puntos de control"] --> C
    E["Almacén de evidencias\ntrazas, pruebas e identificadores de fuentes"] --> C
    C --> A["Próxima acción"]
    A --> S
    A --> E
    S --> R["Resumen actualizado para reanudar"]
    E --> R
    R --> C
```

Almacena los hechos durables fuera del contexto:

- manifiesto de la tarea actual y sus estados
- artefactos completados y versiones
- claves de idempotencia e IDs de acciones externas
- aprobaciones y expiración
- último test verificado y resultados de despliegue
- bloqueadores sin resolver
- referencias de fuente y trace

Cuando una sesión inicia o se reanuda, reconstruye un conjunto de trabajo actual
compacto a partir de ese estado.

### Elige entre cuatro movimientos de sesión

#### Sesión nueva

Usa una sesión limpia cuando cambia el objetivo o el límite de confianza, el
contexto heredado no es fiable, o la tarea anterior está completa. Suministra un
brief estructurado desde el estado autoritativo.

#### Sesión reanudada

Reanuda cuando la tarea, las restricciones y la evidencia siguen siendo válidas y
la continuidad conversacional aporta valor. Revalida primero el estado externo. Un
ID de sesión no prueba que el mundo no haya cambiado.

#### Sesión bifurcada

Bifurca cuando explorar una alternativa debería preservar la rama original. Casos
útiles incluyen planes de arquitectura en competencia, hipótesis de depuración
independientes o una opción de migración arriesgada. La bifurcación hereda un
punto de partida pero no debería mutar el estado compartido sin coordinación
explícita.

#### Sesión compactada

Compacta cuando el contexto crece pero el trabajo actual aún se beneficia de la
continuidad. Un buen resumen compactado conserva decisiones, restricciones, IDs de
artefactos, estado de tests, vacíos abiertos y la siguiente acción. Almacena la
evidencia grande externamente y conserva referencias.

La compactación ahorra contexto. No crea ejecución durable, no garantiza que los
hechos críticos sobrevivan ni valida la frescura.

### Usa un paquete de reanudación estructurado

```json
{
  "goal": "Migrate the request client without changing public behavior",
  "scope": ["src/client.py", "tests/test_client.py"],
  "completed": [
    {"task": "inventory", "artifact": "work/inventory.json", "verified": true}
  ],
  "current_state": {
    "branch": "migration/client-v2",
    "dependency_version": "verified-at-resume",
    "tests": "12 passed, 1 blocked"
  },
  "open_gaps": ["timeout retry semantics need decision"],
  "constraints": ["no public API change", "no production writes"],
  "next_action": "compare retry behavior against the contract tests"
}
```

El paquete reporta la verdad actual. No resumas cada turno de la conversación.

### Aísla el contexto de subagentes por responsabilidad

Un subagente debería recibir:

- un objetivo y un alcance
- la evidencia relevante mínima
- herramientas restringidas
- un esquema explícito de salida y de errores
- presupuesto de turns, tiempo y coste
- reglas de finalización y escalado

No debería recibir historial no relacionado del padre. El aislamiento protege la
atención y puede preservar la independencia del revisor.

El coordinador retiene el estado global y verifica el contrato devuelto antes de
combinarlo.

### Usa hooks para trabajo determinista del ciclo de vida

Los hooks se ejecutan en eventos definidos alrededor de sesiones o herramientas.
Los nombres exactos de eventos y la configuración varían, así que consulta la
documentación actual de Agent SDK y Claude Code. La regla durable de colocación es:

- los hooks pre-acción validan o bloquean
- los hooks post-acción normalizan, registran o verifican
- los hooks de stop comprueban finalización y limpieza
- los hooks de sesión cargan o persisten estado controlado

Ejemplos:

- bloquear escrituras fuera del alcance declarado
- exigir una aprobación fresca antes de una herramienta destructiva
- truncar o externalizar salidas de herramientas desmedidas
- normalizar errores de herramientas a un esquema común
- ejecutar un formatter o un test dirigido después de una edición
- escribir una referencia de trace inmutable

No pongas juicio semántico que necesita razonamiento del modelo en lógica shell
frágil. No pongas autorización dura en un prompt.

### Haz idempotentes los efectos secundarios

Reanudar tras un timeout puede repetir una acción cuando el resultado se perdió.
Cada escritura externa necesita una estrategia de idempotencia o reconciliación.

Por ejemplo:

- crear un reembolso con una clave de solicitud única
- registrar el hash esperado del archivo antes del parche
- comprobar la versión de despliegue antes de reintentar
- persistir el ID de la llamada a herramienta y el estado del resultado
- reconciliar resultados desconocidos antes de otra escritura

"Reintentar" es seguro solo después de clasificar el error.

### Revalida en el límite

Antes de continuar:

1. Resuelve archivos actuales, versiones de dependencias, rama y estado de servicios.
2. Compara contra el checkpoint.
3. Marca los supuestos obsoletos.
4. Reejecuta la verificación más pequeña que establezca un siguiente paso seguro.
5. Crea un resumen fresco del estado actual.

Si el entorno divergió de forma material, inicia o bifurca con un plan nuevo en vez
de forzar a la sesión antigua a reinterpretarse a sí misma.

### Planifica presupuestos de contexto

Asigna contexto a:

- objetivo y restricciones duras
- plan actual y manifiesto
- evidencia reciente necesaria para la próxima elección
- salida de herramienta relevante y compacta
- contrato de salida final

Los logs crudos grandes, repositorios enteros y esquemas de herramientas repetidos
pertenecen fuera del conjunto de trabajo activo o detrás de un descubrimiento
progresivo.

Usa subagentes para búsquedas acotadas y devuelve resúmenes con referencias. El
contexto es una superficie de razonamiento escasa incluso cuando la ventana
nominal es grande.

## Constrúyelo

## Laboratorio interactivo

```figure
17-session-context-budget
```

Usa el simulador de presupuesto de contexto para asignar el conjunto de trabajo
entre objetivos, restricciones, evidencia, resultados de herramientas y contrato de
salida. Hace visible por qué la compactación puede reducir el tamaño sin probar que
el estado esté actualizado.

## Laboratorio práctico

Invalida un checkpoint en el ejercicio de migración y repara el paquete de
reanudación sin confiar en el historial de la conversación.

## Artefacto entregado

El [`outputs/session-recovery-packet.md`](../outputs/session-recovery-packet.md)
relleno captura una migración interrumpida con hashes, un efecto secundario
desconocido y una siguiente acción segura.

## Verifícalo

Verifica que incluye estado durable, revalidación, una clave de idempotencia y
revisión aislada:

```bash
cd certifications/claude/lessons/17-agent-sdk-sessions-subagents-and-context
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

El quiz comprueba la selección de sesión y las reglas de recuperación.

## Conexión con el capstone

Adjunta el paquete verificado al capstone de Architect Foundations como su evidencia
de reanudación y gestión de contexto.

Crea un ejercicio de migración durable de tres sesiones.

### Sesión 1: Inventario y plan

Produce un manifiesto de archivos, tests, contratos públicos, dependencias y
riesgos. Persiste el manifiesto fuera de la conversación. Sin implementación aún.

### Sesión 2: Implementar y verificar

Empieza desde el manifiesto y el estado actual del repositorio. Usa herramientas de
archivo restringidas. Persiste IDs de tareas completadas, hashes de archivos,
referencias de salida de tests y vacíos sin resolver.

A mitad de camino, simula un timeout después de una escritura de archivo. Reanuda
reconciliando el hash del archivo antes de cualquier reintento.

### Sesión 3: Revisión independiente

Bifurca un contexto de revisión nuevo. Suministra el diff, los requisitos, los
tests y la rúbrica, no la transcripción de la implementación. El revisor devuelve
hallazgos estructurados con evidencia.

### Requisitos de hooks

- puerta de alcance pre-escritura
- verificación dirigida post-escritura
- límite de tamaño de salida de herramienta con referencia de evidencia externa
- registro de trace estructurado
- comprobación de stop que exige manifiesto completo o estado parcial explícito

## Úsalo

Para un agente de soporte al cliente, almacena el estado del ticket, los IDs de
evidencia recuperada, la aprobación y el resultado de herramientas en un registro de
caso durable. El contexto de sesión contiene la pregunta actual y la evidencia
relevante. Si una persona vuelve horas después, reconstruye el conjunto de trabajo
desde el registro del caso y revalida la frescura de la política.

Para CI, cada ejecución debería empezar limpia desde un commit y entradas
declaradas. Reusar una sesión interactiva puede introducir estado no declarado. Usa
hallazgos persistidos o un resumen estructurado como entrada explícita en su lugar.

## Patrones de decisión para el examen

Elige reanudar para continuidad válida, bifurcar para alternativas aisladas y una
sesión nueva cuando el riesgo sea un contexto obsoleto. La compactación aborda el
tamaño, no la verdad.

Preferir respuestas que:

- persistan el estado durable fuera del prompt
- revaliden el entorno actual al reanudar
- aíslen el contexto y las herramientas del subagente
- usen hooks para puertas deterministas y normalización
- reconcilien efectos secundarios desconocidos antes de reintentar
- pasen resúmenes estructurados con referencias a artefactos

Evitar respuestas que alimenten una transcripción antigua completa en cada agente
nuevo.

## Trampas comunes

### Sesión igual a estado

El historial de conversación no proporciona transacciones, idempotencia,
versionado ni verdad externa autoritativa.

### Compactación igual a recuperación

Un resumen puede omitir el único fallo que importa. La recuperación usa estado
durable y verificación.

### Bifurcación igual a independencia

Una bifurcación puede heredar evidencia defectuosa. La independencia del revisor
también requiere una rúbrica limpia y entradas controladas.

### Hooks en todas partes

Demasiados hooks opacos hacen que el comportamiento sea difícil de depurar.
Mantenlos pequeños, observables, versionados y ligados a un invariante nombrado.

## Ejercicios

1. Diseña un paquete de reanudación para un agente que fue interrumpido durante un
   despliegue.
2. Añade idempotencia y reconciliación a una llamada a herramienta de alto impacto.
3. Decide si cinco escenarios necesitan reanudar, bifurcar, compactar o una sesión
   nueva.
4. Crea un mapa de hooks que separe el trabajo semántico del modelo de las puertas
   deterministas.
5. Prueba un revisor con y sin el contexto de la transcripción del generador y
   compara los supuestos repetidos.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| Session | Memoria durable | Un contexto de trabajo conversacional, no el estado autoritativo del sistema |
| Resume | Continuar a ciegas | Reusar contexto válido tras reconciliar el estado externo actual |
| Fork | Copiar todo | Bifurcar un contexto existente para trabajo alternativo aislado |
| Compaction | Guardar todos los detalles | Comprimir el contexto actual mientras el estado externo retiene la evidencia autoritativa |
| Hook | Un prompt | Código determinista ligado a un evento del ciclo de vida |
| Idempotency | Reintentar una vez | Repetir una operación no produce efecto adicional para la misma identidad de solicitud |

## Lectura adicional

- [Documentación de sesiones de Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/sessions) para el comportamiento actual de sesiones
- [Documentación de hooks de Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/hooks) para los eventos de ciclo de vida actuales
- Fase 14, lección 40 para traspaso multi-sesión
- Fase 15, lección 12 para ejecución durable