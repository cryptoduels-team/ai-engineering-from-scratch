# Redacta especificaciones que preserven el juicio

> Una especificación útil fija invariantes y evidencia mientras deja abiertas las decisiones de implementación reversibles. Es un límite de decisión, no un guion.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lección 50
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Separar resultado, invariantes, ejemplos, no objetivos y prueba.
- Marcar las decisiones como bloqueadas, acotadas o delegadas.
- Preservar el juicio del agente cuando las elecciones son baratas y reversibles.
- Exigir puntos de control humanos cuando cambian las consecuencias o el comportamiento público.

## Dos extremos malos

Una tarea con especificación insuficiente le pide a un agente adivinar el sistema. Una tarea con especificación excesiva le pide transcribir un diseño que ya puede estar equivocado.

El punto medio útil es un contrato ejecutable:

| Superficie | Propósito |
|---|---|
| Resultado | El resultado observable |
| Invariantes | Condiciones que siempre deben seguir siendo verdaderas |
| Ejemplos | Casos concretos que revelan la intención |
| No objetivos | Comportamiento adyacente excluido intencionalmente |
| Política de decisión | Qué elecciones están bloqueadas, acotadas o delegadas |
| Prueba | Evidencia requerida antes de finalizar |

## Tres modos de decisión

- **Bloqueada:** el agente no debe elegir. Úsala para compatibilidad pública, autoridad, seguridad, costo irreversible o un compromiso de producto.
- **Acotada:** el agente puede elegir dentro de límites explícitos. Úsala para presupuestos de búsqueda, recuentos de reintentos, dependencias permitidas o una familia de interfaces conocida.
- **Delegada:** el agente es dueño de la elección y debe explicarla. Úsala para estructura local, nombres, refactorizaciones reversibles y detalles de implementación.

```mermaid
flowchart LR
  D[Decisión] --> C{Consecuencia y reversibilidad}
  C -->|Impacto alto| L[Bloqueado]
  C -->|Rango seguro conocido| B[Acotado]
  C -->|Barato y reversible| A[Delegado]
  L --> H[Punto de control humano]
  B --> P[El agente propone dentro de los límites]
  A --> I[El agente implementa y prueba]
```

## Especifica el comportamiento mediante ejemplos

Los ejemplos comprimen la intención mejor que los adjetivos. «Útil», «robusto» y «listo para producción» no son ejecutables. Un conjunto pequeño de ejemplos normales, de borde, de fallo y prohibidos les da algo concreto tanto al constructor como al verificador.

Los ejemplos no reemplazan a los invariantes. Un caso que pasa no puede demostrar una regla universal de seguridad.

## La prueba debe corresponder a la afirmación

- Una prueba unitaria demuestra un contrato local de función.
- Una prueba a nivel de cable demuestra el comportamiento de serialización y de transporte.
- Un recorrido en el navegador demuestra una ruta de la interfaz.
- Un conjunto de replay demuestra el comportamiento sobre casos representativos.
- Un registro de auditoría demuestra que los límites de autoridad se mantuvieron.

No aceptes una capa inferior como prueba de una afirmación de una capa superior.

## Preserva deliberadamente lo desconocido

Una especificación puede decir «la implementación puede elegir cualquier fuente de solo lectura que responda dentro del presupuesto de tiempo». Eso no es vaguedad. Es una decisión delegada intencional, con un límite y una prueba.

Las especificaciones deben evolucionar cuando cambia la evidencia. Preserva la razón detrás de las decisiones bloqueadas y acotadas para que los equipos posteriores puedan revisarlas sin arqueología.

## Constrúyelo

El laboratorio valida cada superficie del contrato, comprueba los modos de decisión y escribe `outputs/executable-specification.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Mueve la decisión de escritura en producción de bloqueada a delegada. Explica por qué el esquema acepta el valor pero el riesgo del producto no.

## Ejercicios

1. Convierte un ticket del backlog en las seis superficies de especificación.
2. Reemplaza tres instrucciones de implementación por un invariante y dos ejemplos.
3. Marca cada decisión y justifica cada elección bloqueada o acotada.
4. Añade un comprobante de prueba para cada invariante.
5. Elimina una restricción que no tenga evidencia ni justificación de riesgo.

## Lecturas adicionales

- [Nuseibeh y Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), sobre la relación entre objetivos, especificaciones precisas, validación, acuerdo y evolución.
- [Zave y Jackson, Four Dark Corners of Requirements Engineering](https://doi.org/10.1145/237432.237434), sobre la separación de supuestos del entorno, requisitos y especificaciones.
- [Gotel y Finkelstein, An Analysis of the Requirements Traceability Problem](https://doi.org/10.1109/ICRE.1994.292398), sobre conservar por qué existe un requisito y de dónde proviene.

## Lo que conservas

Conserva `outputs/executable-specification.json`. Se convierte en el contrato que comparten los agentes de código y los revisores humanos.