# Diseña el traspaso de responsabilidades antes de automatizar

> El trabajo no termina con la respuesta de Claude. Quien lo recibe debe poder verificarla, decidir, actuar y recuperarse ante un fallo.

**Tipo:** Learn
**Idiomas:** Python
**Prerrequisitos:** [Valida la afirmación, no la confianza](../../05-output-evaluation-and-validation/), [Distingue lo que el modelo puede hacer de lo que tiene permiso para hacer](../../06-governance-safety-and-responsible-use/), [Patrones de flujo de Anthropic](../../../../../phases/14-agent-engineering/12-anthropic-workflow-patterns/)
**Tiempo:** ~105 minutos

## Objetivos de aprendizaje

- Mapear un flujo actual antes de elegir dónde debería participar Claude.
- Decidir si asistir, automatizar, rediseñar o rechazar un paso del flujo.
- Especificar entradas, salidas, dueños, puertas, fallback y expectativas de servicio de cada paso.
- Construir paquetes de traspaso humano que preserven evidencia, incertidumbre y autoridad.
- Medir el valor del flujo sin ignorar el coste de revisión, fallo y mantenimiento.

## El problema

Un equipo de producto automatiza su briefing semanal de release. Claude lee resúmenes de issues, redacta el brief y lo publica en un canal compartido cada viernes.

Los dos primeros briefs ahorran tiempo. El tercero incluye una funcionalidad que se retiró del alcance. El cuarto omite una preocupación de seguridad sin resolver. El ingeniero que antes armaba el brief asume que el product manager ahora posee la revisión. El product manager asume que la publicación automatizada ya fue aprobada.

El equipo automatizó la producción de texto pero borró el modelo de propiedad. No hay corte de fuente, puerta de aprobación, ruta de escalación ni fallback cuando los datos están incompletos.

Un flujo exitoso no es una cadena de llamadas a modelo. Es una cadena de responsabilidades con evidencia explícita y estado recuperable.

## El concepto

### Mapea primero el estado actual

Antes de añadir Claude, observa cómo se mueve realmente el trabajo:

- ¿Qué evento lo inicia?
- ¿Quién suministra cada entrada?
- ¿Qué sistemas son fuentes de registro?
- ¿Dónde usan las personas juicio?
- ¿Qué excepciones consumen más tiempo?
- ¿Quién aprueba el resultado?
- ¿Qué acción aguas abajo sigue?
- ¿Cómo se detecta y se recupera el fallo?

No documentes solo el proceso ideal. Observa unos pocos casos reales. Las comprobaciones informales a menudo llevan conocimiento crítico. Si las eliminas sin codificarlas ni asignarlas, la calidad cae mientras el nuevo flujo parece eficiente.

### Elige la intervención, no solo la herramienta

Para cada paso, elige entre cuatro intervenciones:

1. **Assist:** Claude propone, resume, extrae o redacta mientras una persona sigue siendo la operadora.
2. **Automate:** el sistema ejecuta un paso acotado, bien probado y reversible bajo política.
3. **Redesign:** el paso actual es desperdicio causado por malas entradas o sistemas duplicados, así que elimínalo o reestructúralo.
4. **Reject:** el paso no debería usar Claude porque los datos, la consecuencia, la ambigüedad o la política hacen el riesgo inaceptable.

La automatización no siempre es la mayor madurez. Si los analistas pasan horas conciliando dos spreadsheets en conflicto, generar prosa de conciliación más rápido no resuelve el conflicto de fuentes.

### Especifica cada paso como un contrato

Cada paso debería tener:

```text
Evento de inicio:
Responsable:
Entradas y fuentes permitidas:
Transformación:
Esquema de salida:
Criterios de aceptación:
Tiempo de espera o nivel de servicio esperado:
Condición para derivar el caso:
Procedimiento alternativo:
Siguiente responsable:
```

El contrato te permite probar un paso de forma independiente y evita que la responsabilidad se disuelva entre sistemas.

Para un paso de extracción de brief de release:

```text
Inicio: cierre de las fuentes el jueves a las 15:00
Responsable: coordinación del lanzamiento
Entradas: vista aprobada del registro de seguimiento y estado de seguridad firmado
Salida: propuestas estructuradas con identificadores de fuente y estado
Aceptación: todos los equipos necesarios están representados y los campos pendientes están marcados
Derivación: falta el estado de seguridad o hay versiones contradictorias sobre el lanzamiento
Alternativa: la persona responsable de la coordinación usa la plantilla manual
Siguiente responsable: la persona a cargo del producto valida qué propuestas se incluyen
```

### Usa consecuencia y reversibilidad para colocar el control

Dos preguntas dan forma a la profundidad de la automatización:

1. Si el resultado está mal, ¿qué tan seria es la consecuencia?
2. ¿Puede la acción revertirse barato antes de que ocurra el daño?

| Consecuencia | Reversible | Dirección de diseño |
|---|---|---|
| Baja | Sí | Automatización acotada con monitoreo puede encajar |
| Alta | Sí | Generar o preparar en etapas, luego exigir revisión antes del release |
| Baja | No | Añadir confirmación, auditoría y alcance estrecho |
| Alta | No | Mantener una puerta de decisión humana autorizada y un fallback fuerte |

Un borrador almacenado para revisión es distinto de un mensaje enviado a miles de clientes. Trata la autoridad de acción como una capacidad separada.

### Elige un patrón de flujo que coincida con las dependencias

Los flujos de Claude suelen usar un número pequeño de patrones:

- **Prompt chaining:** una secuencia fija donde cada etapa puede comprobarse.
- **Routing:** clasificar el trabajo y enviarlo a una ruta especializada.
- **Parallelization:** ejecutar análisis independientes y conciliar los resultados.
- **Orchestrator-workers:** un coordinador divide el trabajo variable en subtareas y lo sintetiza.
- **Evaluator-optimizer:** generar, revisar contra criterios y corregir hasta alcanzar una puerta o un límite.

Prefiere el patrón más simple que represente el trabajo. Un reporte fijo de cinco etapas no necesita un agente abierto. Un flujo de enrutamiento necesita señales de enrutamiento observables y un fallback para casos ambiguos.

```mermaid
flowchart LR
    A["Recepción y fijación de las fuentes"] --> B{"¿Está completo y aprobado?"}
    B -->|"no"| C["Una persona resuelve el caso o aplica la alternativa"]
    B -->|"sí"| D["Claude extrae datos y redacta"]
    D --> E["Comprobaciones automáticas"]
    E --> F["Entrega al revisor"]
    F -->|"aprobar"| G["Publicar"]
    F -->|"revisar"| D
    F -->|"rechazar"| H["Cerrar y registrar el fallo"]
```

### Los traspasos son productos

Un traspaso debería minimizar el redescubrimiento. Dale al siguiente dueño:

- La decisión requerida y el plazo.
- Alcance y versión del flujo.
- IDs de fuente y estado de frescura.
- Salida candidata.
- Comprobaciones aprobadas y fallidas.
- Incertidumbre y conflictos conocidos.
- Acciones ya tomadas.
- Opciones: aprobar, revisar, rechazar, escalar.
- Instrucciones de fallback y recuperación.

No entierres una salvedad crítica al final de una transcripción larga. Estructura el traspaso alrededor de la decisión.

La persona receptora debe saber qué sigue siendo suyo. "Please review" es incompleto. "Confirm that items R-14 and R-19 are authorized for external publication; all other checks passed" es accionable.

### Preserva el estado a través de los fallos

Los flujos largos fallan. Las APIs hacen timeout, los connectors devuelven datos parciales, los revisores pierden plazos y las entradas cambian después de la generación.

Haz checkpoint en fronteras significativas:

- Instantánea de fuente aceptada.
- Extracción validada.
- Versión de borrador producida.
- Hallazgos de revisión registrados.
- Aprobación registrada.
- Acción externa completada.

Haz los reintentos idempotentes donde sea posible. Reintentar una generación de borrador usualmente es seguro. Reintentar un envío o una acción financiera sin una clave de idempotencia puede duplicar el daño.

Define un fallback manual antes del lanzamiento. Un fallback que ningún empleado actual puede ejecutar es resiliencia ficticia.

### Mide el flujo, no la demo

Rastrea valor y riesgo juntos:

```text
valor neto = tiempo ahorrado
           - tiempo de revisión humana
           - costo de correcciones e incidentes
           - costo de la plataforma y el modelo
           - costo de mantenimiento
```

Medidas operativas útiles incluyen:

- Tiempo de finalización end-to-end.
- Tiempo de cola y revisión.
- Tasa de aceptación al primer pase.
- Tasa de falso aprobado de alta severidad.
- Tasa de escalación y fallback.
- Retrabajo por caso.
- Coste por resultado aceptado.
- Fallos de frescura de fuente.
- Resultados de corrección y apelación de usuarios.

Una etapa de generación más rápida puede no reducir el tiempo end-to-end si la revisión se vuelve más difícil.

### Comunica los límites a cada parte interesada

Los ejecutivos necesitan valor esperado, fronteras de riesgo y evidencia de preparación. Los operadores necesitan entradas exactas, señales de fallo y pasos de fallback. Los revisores necesitan criterios y autoridad. Los dueños de seguridad y política necesitan flujos de datos, permisos, retención y controles de incidente.

No presentes una demo de capacidad como evidencia de producción. Declara qué se probó, en qué casos, qué permanece propiedad humana y qué hechos actuales de producto necesitan revalidación.

## Constrúyelo

### Paso 1: Mapea un caso real

Dibuja el proceso actual con roles y sistemas. Marca:

- Tiempo de espera.
- Bucles de retrabajo.
- Puntos de juicio.
- Consultas a fuentes de registro.
- Acciones externas.
- Excepciones conocidas.

Pregúntale al operador qué comprobación no oficial previene el peor error.

### Paso 2: Puntúa las intervenciones candidatas

Para cada paso, puntúa de 1 a 5:

| Factor | Pregunta |
|---|---|
| Repetition | ¿Se repite la misma transformación? |
| Clarity | ¿Se pueden escribir criterios de aprobación? |
| Data approval | ¿La entrada está aprobada y controlada? |
| Reversibility | ¿Se puede detener o deshacer una acción equivocada? |
| Detectability | ¿El fallo será visible antes del daño? |

Las puntuaciones bajas sugieren asistencia, rediseño o rechazo en vez de automatización.

### Paso 3: Escribe el contrato del estado futuro

Define cada paso, dueño, puerta, checkpoint, fallback y expectativa de servicio. Haz explícita la ruta manual. Luego pide a un operador, un revisor y un dueño de política que recorran un caso normal y una excepción.

### Paso 4: Construye el paquete de traspaso

Usa una plantilla estable:

```text
Decisión necesaria:
Plazo y responsable:
Versiones del flujo de trabajo y de las fuentes:
Resultado propuesto:
Evidencia:
Comprobaciones superadas:
Comprobaciones fallidas:
Incertidumbre:
Acciones disponibles:
Procedimiento alternativo:
```

Rechaza paquetes que omitan un blocker requerido o una versión de fuente.

### Paso 5: Piloto en modo sombra

Ejecuta Claude junto al proceso existente sin dejarle tomar la acción externa. Compara resultados y esfuerzo de revisión. Incluye excepciones, no solo casos fáciles. Muévete a un release limitado solo después de que las puertas pasen y los dueños de incidente estén listos.

## Laboratorio interactivo

Usa la figura de umbral de revisión para cambiar consecuencia, reversibilidad, ambigüedad y completitud de evidencia. El control debería moverse de automatización acotada a revisión obligatoria antes de alcanzar un estado irreversible.

```figure
07-human-review-threshold
```

## Laboratorio de práctica

Ejecuta el evaluador de traspasos. Elimina un dueño, checkpoint, fallback o aprobación del paso de publicación y observa el contrato fallido. Luego limpia la comprobación de revisión sin resolver y compara la siguiente acción recomendada.

## Artefacto entregado

`outputs/workflow-handoff-packet.json` es un flujo de brief de release rellenado con dueños de paso, puertas, checkpoints, fallback, expectativas de servicio y un paquete de revisor accionable.

## Verifícalo

Valida el flujo localmente:

```bash
cd certifications/claude/lessons/07-workflow-design-and-human-handoffs/code
python3 main.py
python3 -m unittest discover tests -v
```

El validador comprueba que cada paso tenga dueño, puerta, escalación, fallback y siguiente dueño; que la publicación irreversible tenga aprobación humana; y que el traspaso nombre las comprobaciones fallidas y las decisiones disponibles.

## Conexión con el capstone

El cuestionario prueba mapeo del estado actual, rediseño, contenidos del traspaso, seguridad de reintento, propiedad y preparación en modo sombra. Envía el paquete validado como traspaso operativo y de revisor para el capstone Associate 29.

## Úsalo

### Patrón de decisión en el examen

Para escenarios de flujo:

1. Mapea la decisión actual, la evidencia, los roles y la ruta de excepciones.
2. Elimina el desperdicio de proceso antes de automatizarlo.
3. Elige el patrón más simple que encaje con las dependencias.
4. Preserva la autoridad humana en fronteras de alta consecuencia o irreversibles.
5. Envía un traspaso estructurado con evidencia y comprobaciones fallidas.
6. Define checkpoint, fallback, monitoreo y propiedad antes del lanzamiento.

### Trampas comunes

- **Automatizar la prosa, borrar el dueño:** nadie sabe quién aprueba.
- **Demo como prueba de despliegue:** los ejemplos normales esconden excepciones y operación.
- **Agente abierto para un proceso fijo:** la complejidad aumenta sin valor.
- **Paralelizar trabajo dependiente:** la síntesis empieza antes de que la evidencia se verifique.
- **Humano en el bucle como eslogan:** no existe paquete de revisión ni autoridad de rechazo.
- **Sin corte de fuente:** las entradas cambian mientras la salida se está aprobando.
- **Reintentar todo:** las acciones irreversibles pueden ejecutarse dos veces.
- **Tiempo ahorrado como única métrica:** revisión, corrección, fallo y mantenimiento desaparecen.

### Ejercicios

1. Mapea un flujo recurrente e identifica una comprobación de calidad no oficial.
2. Clasifica cada paso como assist, automate, redesign o reject.
3. Escribe un contrato de paso para el candidato de mayor valor.
4. Diseña un paquete de traspaso para un revisor que tiene cinco minutos.
5. Ejecuta un fallo de tabletop: la fuente cambia después de la aprobación pero antes de la publicación.
6. Define cinco métricas que revelarían si el flujo crea valor neto.

## Términos clave

- **Mapa del estado actual:** una representación de cómo se mueve realmente el trabajo hoy.
- **Contrato de paso:** el disparador, dueño, entradas, transformación, salida, puerta, escalación, fallback y siguiente dueño de un paso del flujo.
- **Paquete de traspaso:** estado y evidencia estructurados preparados para la siguiente persona responsable.
- **Checkpoint:** un punto de recuperación durable después de una etapa verificada.
- **Idempotency:** la propiedad de que repetir una operación no duplica su efecto.
- **Modo sombra:** ejecutar un nuevo flujo sin permitirle controlar el resultado en vivo.
- **Fallback (ruta alternativa):** la ruta alternativa probada que se usa cuando la ruta automatizada no es segura o no está disponible.
- **Corte de fuente:** la frontera de versión que fija qué entradas representa una salida.

## Lecturas adicionales

- [Anthropic: construir agentes eficaces](https://www.anthropic.com/research/building-effective-agents)
- [Anthropic: define criterios de éxito y construye evaluaciones](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- [AI Engineering from Scratch: contratos de alcance](../../../../../phases/14-agent-engineering/36-scope-contracts/)
- [AI Engineering from Scratch: puertas de verificación](../../../../../phases/14-agent-engineering/38-verification-gates/)
- [AI Engineering from Scratch: traspaso entre sesiones](../../../../../phases/14-agent-engineering/40-multi-session-handoff/)
- [AI Engineering from Scratch: proponer y luego confirmar](../../../../../phases/15-autonomous-systems/15-propose-then-commit/)

Las funcionalidades de producto de Claude, el comportamiento de connectors, las capacidades de modelos, límites y costes pueden cambiar. Estas fuentes se verificaron el 2026-08-08. Reverifica la documentación oficial actual y los controles organizacionales antes de mover un flujo del modo sombra a producción.