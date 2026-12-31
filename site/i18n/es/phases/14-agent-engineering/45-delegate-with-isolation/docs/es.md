# Delegar trabajo de agentes con aislamiento y contratos de fusión

> Los agentes paralelos ahorran tiempo de reloj solo cuando el trabajo es independiente. De lo contrario, convierten una tarea clara en un problema de coordinación con una tasa de fallo más rápida.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lecciones 39 y 44
**Tiempo:** ~70 minutos

## Objetivos de aprendizaje

- Decidir si la delegación está justificada por una independencia real.
- Dar a cada trabajador propiedad exclusiva de archivos y prueba explícita.
- Calcular las olas de ejecución a partir de las dependencias.
- Diseñar un contrato de fusión para combinar el trabajo de agentes de forma segura.

## La prueba de paralelismo

No delegues solo porque haya más agentes disponibles. Delega cuando al menos una de estas condiciones sea cierta:

- dos investigaciones pueden responder a incógnitas diferentes de forma independiente;
- dos implementaciones poseen archivos y contratos disjuntos;
- un revisor puede inspeccionar un artefacto completado sin modificarlo;
- una comprobación externa lenta puede ejecutarse mientras el trabajo local continúa.

Mantén el trabajo en serie cuando los agentes necesiten los mismos archivos, la misma decisión sin resolver o el mismo entorno mutable.

## Una unidad de trabajo es un contrato

Cada unidad delegada necesita:

| Campo | Significado |
|---|---|
| Objetivo | Un resultado observable |
| Propietario | Un trabajador responsable |
| Rutas | Propiedad exclusiva de escritura |
| Dependencias | Unidades completadas requeridas antes de comenzar |
| Prueba | Evidencia exacta devuelta al integrador |
| Entrega | Archivos modificados, decisiones tomadas, riesgo restante |

“Encargarse del backend” no es una unidad de trabajo. “Implementar la comprobación de duplicados en `app/accounts.py` y demostrarlo con la prueba enfocada de cuentas” sí lo es.

## El aislamiento tiene tres capas

1. **Aislamiento del sistema de archivos:** worktrees o sandboxes separados evitan las ediciones compartidas accidentales.
2. **Aislamiento de propiedad:** los contratos impiden que dos trabajadores editen intencionalmente la misma ruta.
3. **Aislamiento de estado:** registros y salidas separados evitan que un trabajador sobrescriba la evidencia de otro.

El aislamiento del sistema de archivos no resuelve la propiedad. Dos worktrees limpios aun pueden producir diseños en conflicto. El contrato de fusión debe resolver las interfaces compartidas antes de que comience el trabajo.

```mermaid
flowchart TD
  P[Plan aprobado] --> A[Unidad de trabajo de API]
  P --> D[Unidad de trabajo de docs]
  A --> H1[Prueba y traspaso]
  D --> H2[Prueba y traspaso]
  H1 --> R[Revisión de integración de solo lectura]
  H2 --> R
  R --> G[Compuerta de verificación completa]
```

## El integrador no reconstruye el trabajo

El integrador debe:

1. confirmar que cada entrega coincide con su alcance asignado;
2. leer la salida de la prueba, no solo el resumen del trabajador;
3. combinar los cambios en orden de dependencia;
4. ejecutar la verificación completa entre unidades;
5. rechazar la expansión oculta del alcance;
6. registrar los conflictos como nuevas decisiones, no como ediciones silenciosas.

Si la integración requiere reescribir la mayor parte del resultado de un trabajador, la descomposición original fue incorrecta.

## Roles humanos y de agentes

La delegación no elimina el juicio humano. El humano sigue siendo el responsable de las decisiones que cambian el comportamiento público, el riesgo, la autoridad o el coste irreversible. Los agentes pueden encargarse de investigación acotada, implementación, verificación y revisión.

Esto es autonomía calibrada: el sistema otorga libertad donde la evidencia y el rollback son sólidos, y exige un punto de control donde la consecuencia es alta.

## Constrúyelo

El laboratorio comprueba el solapamiento de rutas, valida las dependencias, calcula olas de ejecución seguras y escribe `outputs/delegation-plan.json`.

Ejecuta:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Cambia la unidad de documentación para que posea `app/`. El plan debería bloquearse porque esa ruta padre se solapa con la unidad de la API.

## Ejercicios

1. Descompón un cambio real en dos unidades de trabajo independientes y un integrador.
2. Encuentra una división paralela propuesta que solo parezca independiente. Indica la decisión compartida.
3. Añade un trabajador de investigación de solo lectura cuya salida sea una tabla de hechos.
4. Añade una verificación de fusión que compruebe el conjunto final de archivos modificados contra todos los contratos de las unidades.
5. Define una regla de cancelación para un trabajador cuya dependencia se vuelva inválida.

## Lecturas adicionales

- [Reid Smith, The Contract Net Protocol](https://doi.org/10.1109/TC.1980.1675516), para un tratamiento formal temprano de la asignación distribuida de tareas y el reporte de resultados.
- [Eric Horvitz, Principles of Mixed-Initiative User Interfaces](https://dl.acm.org/doi/10.1145/302979.303030), para decidir cuándo la automatización debe actuar y cuándo debe devolver el control a una persona.

## Lo que conservas

Conserva `outputs/delegation-plan.json`. En él se registra por qué la división es segura, quién posee cada ruta y qué prueba debe recibir la integración.