# Descubre el flujo de trabajo que las personas realmente realizan

> Los requisitos no están en una reunión esperando a ser recopilados. Están dispersos entre acciones, soluciones improvisadas, registros y desacueridos.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lección 47
**Tiempo:** ~70 minutos

## Objetivos de aprendizaje

- Modelar el flujo de trabajo actual como acciones ordenadas con evidencia.
- Separar la observación directa del comportamiento reportado o inferido.
- Localizar la fricción, los traspasos, la autoridad y el estado oculto.
- Mantener visibles las afirmaciones inciertas en lugar de convertirlas en requisitos.

## Comienza con el sistema actual

No empieces preguntando qué funcionalidades quiere la gente. Empieza reconstruyendo lo que ocurre ahora.

Para cada paso, registra:

| Campo | Ejemplo |
|---|---|
| Actor | Ingeniero de guardia |
| Disparador | Llega una alerta de producción |
| Acción | Abre la alerta y luego busca en los paneles |
| Entrada | Payload de la alerta y registro de despliegue |
| Salida | Servicio candidato y propietario |
| Fricción | Cambio de contexto entre tres herramientas |
| Autoridad | El comandante del incidente aprueba una operación de escritura |
| Evidencia | Grabación de pantalla, registro del incidente, runbook |

El flujo de trabajo es más grande que la pantalla. Incluye esperas, copiar y pegar, canales laterales, aprobación, recuperación de errores y los pasos que la gente ha dejado de notar.

## La fuerza de la evidencia

Usa una escalera de evidencia sencilla:

1. **Comportamiento directo:** observación, traza, grabación o evento del sistema.
2. **Artefacto:** ticket, runbook, log, formulario o salida completada.
3. **Comportamiento reportado:** una persona describe lo que hace.
4. **Inferencia:** el equipo concluye lo que probablemente ocurre.

Los cuatro pueden ser útiles. Solo los dos primeros prueban el comportamiento actual de forma directa. Etiqueta el resto para que la confianza no se infle en silencio.

```mermaid
flowchart TD
  T[Evento inicial] --> A1[Acción del participante]
  A1 --> H[Traspaso]
  H --> A2[Acción del siguiente participante]
  A2 --> O[Resultado]
  E1[Prueba directa] -.supports.-> A1
  E2[Artefacto] -.supports.-> H
  E3[Comportamiento descrito] -.supports.-> A2
```

## Busca cuatro cosas

- **Fricción:** esfuerzo repetido, demora, reentrada o recuperación.
- **Estado oculto:** hechos que se llevan en la memoria, el chat o notas personales.
- **Autoridad:** la persona o el sistema autorizados a realizar un cambio con consecuencias importantes.
- **Excepciones:** el caso en que el flujo de trabajo normal deja de ser normal.

Las funcionalidades de IA suelen fallar en los traspasos y en las excepciones porque el happy path fue el único camino al que se le dio forma.

## No elimines el desacuerdo promediando

Dos usuarios pueden realizar flujos de trabajo distintos por buenas razones. Conserva las variantes hasta que entiendas si representan:

- roles distintos;
- niveles de riesgo distintos;
- proceso heredado y proceso actual;
- diferencias de experiencia;
- un desacuerdo genuino de política.

Un flujo de trabajo promediado puede no describir a nadie.

## Constrúyelo

El laboratorio guarda evidencia de cada paso del flujo de trabajo, valida el orden y la confianza, calcula la proporción de evidencia directa y escribe `outputs/workflow-evidence.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Añade una ruta de excepción en la que falta el registro de despliegue. Mantén intacto el orden principal y registra dónde comienza la rama.

## Ejercicios

1. Reconstruye un flujo de trabajo a partir de un log sin entrevistar a nadie.
2. Entrevista a un usuario y marca cada afirmación que todavía carezca de evidencia directa.
3. Añade un límite de autoridad y un paso de recuperación ante fallos.
4. Modela dos variantes del flujo de trabajo sin fusionarlas.
5. Identifica una funcionalidad propuesta que elimine un paso visible pero deje intacto el trabajo oculto.

## Lecturas adicionales

- [Nuseibeh and Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), en especial su tratamiento de la elicitation como interpretación, modelado y validación en lugar de una simple captura.
- [Gotel and Finkelstein, An Analysis of the Requirements Traceability Problem](https://doi.org/10.1109/ICRE.1994.292398), por la dificultad de preservar la relación entre los requisitos y sus fuentes.

## Lo que conservas

Conserva `outputs/workflow-evidence.json`. Convierte la fricción observada y la incertidumbre en un mapa de supuestos en la próxima lección.