# Construye un plan de ejecución respaldado por evidencia

> Un plan no es una lista de tareas más bonita. Es un grafo de dependencias en el que cada cambio tiene una razón y cada nodo terminal tiene una prueba.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lección 43
**Tiempo:** ~65 minutos

## Objetivos de aprendizaje

- Convertir un marco de tarea en elementos de trabajo con evidencia y prueba.
- Modelar el ordenamiento como dependencias en lugar de una secuencia en prosa.
- Detectar hechos faltantes, dependencias desconocidas y ciclos antes de editar.
- Separar los pasos que pueden ejecutarse juntos de los que deben esperar.

## Por qué fallan los planes de agentes

Los planes débiles repiten la solicitud en tiempo futuro:

1. Actualizar la API.
2. Añadir tests.
3. Actualizar la documentación.

En esa lista nada dice qué se encontró, por qué esos archivos son los correctos, qué contrato cambia primero o qué puede ocurrir de forma concurrente. Un agente puede seguir cada paso y aun así generar retrabajo.

Un plan sólido hace cinco compromisos para cada elemento de trabajo:

| Compromiso | Propósito |
|---|---|
| Identificador | Referencia estable para dependencias y traspasos |
| Cambio | El cambio de comportamiento o de contrato más pequeño |
| Evidencia | Hechos del repositorio que justifican el cambio |
| Dependencias | Trabajo que debe ser cierto primero |
| Prueba | La verificación exacta que cierra el elemento |

## Planifica el contrato antes de sus implementaciones

Cuando múltiples superficies dependen del mismo comportamiento, define primero el comportamiento. Así, los tests, la implementación, la documentación y la integración pueden compartir un único contrato en lugar de inventar cuatro versiones.

```mermaid
flowchart LR
  C[Contrato] --> I[Implementación]
  C --> D[Documentación]
  I --> G[Control de integración]
  D --> G
```

El grafo expone concurrencia segura. La implementación y la documentación pueden avanzar juntas una vez fijado el contrato. La integración espera a ambas.

## La evidencia cambia el plan

La evidencia del repositorio no es decoración. Debe ser capaz de cambiar el trabajo:

- Un helper existente elimina una nueva abstracción planificada.
- Un test de compatibilidad fuerza un paso de migración.
- Una restricción de despliegue mueve un cambio de esquema a otra tarea.
- Un tipo de respuesta público cambia el orden de implementación y documentación.

Si la evidencia no puede cambiar el plan, probablemente no sea evidencia para esa decisión.

## Diseña para la interrupción

Las sesiones de agentes de código terminan de forma inesperada. Un plan reanudable tiene elementos de trabajo lo bastante pequeños para que otra sesión pueda determinar:

- qué elemento está completo;
- qué prueba se ejecutó;
- qué artefactos cambiaron;
- qué dependencias están ahora desbloqueadas;
- cuál es el siguiente elemento seguro.

No codifiques el estado solo en casillas marcadas dentro de un chat. Guarda el plan junto al trabajo.

## Validación del plan

Rechaza el plan antes de la ejecución cuando:

- un identificador está duplicado;
- un elemento de trabajo no tiene evidencia;
- un elemento de trabajo no tiene prueba;
- una dependencia menciona un elemento desconocido;
- el grafo contiene un ciclo;
- la primera acción irreversible ocurre antes de que se resuelva la incertidumbre relevante.

Las cinco primeras verificaciones son mecánicas. La última requiere criterio y debe señalarse explícitamente.

## Constrúyelo

`code/main.py` modela los elementos de trabajo, valida sus recibos, calcula las olas de ejecución mediante un orden topológico y escribe `outputs/evidence-plan.json`.

Ejecuta:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

El ejemplo produce tres olas. La definición del contrato se ejecuta primero. La implementación y la documentación se ejecutan juntas. La puerta de integración se ejecuta al final.

## Úsalo con un agente de código

Pide al agente que produzca el plan antes de que cambie archivos. Revisa tres cosas del plan:

1. Cada afirmación sobre rutas y comportamiento tiene un recibo del repositorio.
2. Cada elemento tiene una única prueba de finalización clara.
3. El grafo retrasa el trabajo costoso o irreversible hasta que se resuelva la incertidumbre de la que depende.

Aprueba el plan, no una promesa vaga de actuar con cuidado.

## Ejercicios

1. Añade un elemento de migración que requiera aprobación humana explícita.
2. Crea un ciclo y explica el desacuerdo de producto oculto detrás de él.
3. Divide un elemento que tenga dos comandos de prueba.
4. Añade un elemento de trabajo que pueda ejecutarse en la segunda ola sin tocar ninguna de las dos ramas existentes.
5. Renderiza el plan como Markdown manteniendo JSON como la fuente de verdad.

## Lecturas adicionales

- [Nuseibeh y Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), para la relación iterativa entre objetivos, especificaciones, acuerdos y evolución.
- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948), para ordenar el desarrollo en torno a la resolución de riesgos en lugar de una secuencia lineal fija.

## Lo que conservas

Conserva `outputs/evidence-plan.json`. Se convierte en el contrato de delegación de la siguiente lección.