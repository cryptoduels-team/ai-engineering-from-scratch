# Define el resultado antes de elegir la salida

> Una implementación rápida aumenta la penalización por elegir el problema equivocado. Da forma al resultado primero para que la velocidad apunte en la dirección correcta.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Ninguno
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Escribir un marco de resultado sin nombrar una solución.
- Identificar al usuario, la situación, el comportamiento actual y el cambio deseado.
- Hacer explícitas las restricciones y los no objetivos.
- Detectar la filtración de la solución antes de que se consolide en el alcance.

## La salida no es el resultado

«Construir un asistente de incidentes» nombra una salida. No dice quién la necesita, qué mejora ni qué debe permanecer seguro.

Un marco de resultado dice:

> Cuando llega una alerta de producción, el ingeniero de guardia identifica el servicio que falla y una acción siguiente segura en un plazo de dos minutos, mientras el diagnóstico permanece de solo lectura y auditable.

Esa frase puede satisfacerse con software, un runbook, una reparación de datos o un cambio de interfaz más pequeño. Mantiene al equipo enfocado en el resultado en lugar del primer artefacto que alguien imaginó.

## El marco de seis partes

| Parte | Pregunta |
|---|---|
| Usuario | ¿Quién experimenta el problema directamente? |
| Situación | ¿Cuándo y dónde ocurre? |
| Comportamiento actual | ¿Qué sucede hoy, incluidas las soluciones provisionales? |
| Resultado deseado | ¿Qué estado observable debería mejorar? |
| Restricciones | ¿Qué límites de seguridad, política, coste o compatibilidad están fijados? |
| No objetivos | ¿Qué trabajo adyacente tentador queda excluido? |

```mermaid
flowchart LR
  U[Usuario y situación] --> C[Comportamiento actual]
  C --> O[Resultado deseado]
  O --> K[Restricciones]
  K --> N[No objetivos]
  N --> E[Pregunta de evidencia]
```

## Detectar la filtración de la solución

Las declaraciones de resultado filtran soluciones cuando contienen una forma de producto, una interfaz, una elección de modelo, un framework o una arquitectura que no está justificada por la evidencia.

- «Los usuarios reciben un resumen de IA semanal» filtra el resumen y la cadencia.
- «Los usuarios entienden los cambios de cuenta antes de la aprobación» enuncia el resultado.
- «Desplegar una base de datos vectorial» filtra la infraestructura.
- «La evidencia de política pertinente está disponible durante la revisión» enuncia una capacidad.

Las restricciones pueden nombrar tecnología cuando la compatibilidad realmente la fija. Registra por qué está fijada.

## Las restricciones protegen el resultado

Las restricciones no son detalles de implementación. Son parte del objetivo del mundo real:

- sin escrituras en producción durante el diagnóstico;
- respuesta dentro del presupuesto de tiempo del incidente;
- los eventos de auditoría existentes siguen siendo la fuente autorizada;
- sin nuevas dependencias en tiempo de ejecución;
- el comportamiento de accesibilidad permanece intacto.

Un desarrollo que alcanza el resultado violando una restricción no ha alcanzado el resultado.

## Los no objetivos crean un límite

Los no objetivos impiden que una porción útil se convierta en una plataforma. Los buenos no objetivos son lo bastante concretos para rechazar trabajo:

- sin remediación automática;
- sin un nuevo sistema de enrutamiento de alertas;
- sin reemplazo del comandante de incidentes;
- sin analítica histórica en esta porción.

## Constrúyelo

El laboratorio valida `OutcomeFrame` y escribe `outputs/outcome-frame.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Reemplaza el resultado deseado con «usar el asistente de incidentes». El validador debería señalar que la salida propuesta se filtró en el resultado.

## Ejercicios

1. Reescribe una solicitud de funcionalidad de tu backlog como un marco de resultado.
2. Añade una restricción que cambie qué soluciones siguen siendo posibles.
3. Añade dos no objetivos que mantengan pequeña la primera porción.
4. Identifica la observación más temprana que refutaría el resultado deseado.
5. Escribe tres salidas distintas que podrían satisfacer el mismo resultado.

## Lecturas adicionales

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), para tratar los objetivos del mundo real como el ancla del trabajo de software.
- [Dardenne, van Lamsweerde, and Fickas, Goal-Directed Requirements Acquisition](https://doi.org/10.1016/0167-6423(93)90021-G), para refinar objetivos de alto nivel en restricciones y requisitos operativos.

## Lo que conservas

Conserva `outputs/outcome-frame.json`. La siguiente lección lo pone a prueba contra el flujo de trabajo que las personas realmente realizan.