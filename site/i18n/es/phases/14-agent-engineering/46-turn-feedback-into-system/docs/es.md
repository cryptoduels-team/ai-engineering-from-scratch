# Convierte cada corrección del agente en una mejora del sistema

> Una corrección que vive solo en el chat corrige una sola ejecución. Una corrección promovida a un test, límite, ejemplo o herramienta mejora todas las ejecuciones posteriores.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lecciones 37 a 41
**Tiempo:** ~65 minutos

## Objetivos de aprendizaje

- Convierte las correcciones del agente en controles duraderos.
- Coloca cada control en la capa más temprana capaz de prevenir la recurrencia.
- Deduplica lecciones repetidas con huellas digitales estables.
- Retira los controles que ya no protegen un riesgo real.

## Las correcciones son evidencia

Cuando le dices a un agente “no edites ese archivo”, has aprendido que el límite de alcance no era ejecutable. Cuando dices “esta forma de salida está mal”, has aprendido que faltaba un ejemplo o un test. Cuando el setup vuelve a fallar, has aprendido que el conocimiento del entorno pertenece a la automatización.

Trata la corrección como una observación sobre el sistema de trabajo, no como un fallo al escribir prompts.

## Promueve a la capa efectiva más temprana

Usa este orden:

| Falta recurrente | Destino duradero |
|---|---|
| Resultado incorrecto o regresión | Test o evaluación |
| Acción fuera de alcance o insegura | Política de alcance o permisos |
| Error repetido de setup o comando | Automatización o herramienta |
| Error repetido de formato de salida | Ejemplo canónico más validador |
| Convención local ambigua | Instrucción con verificación de escenario |
| Desacuerdo sobre el producto | Registro de decisión humana |

Los controles más tempranos son más baratos. Un tipo que previene un estado inválido es más fuerte que un comentario de revisión que lo detecta después. Un test enfocado es más fuerte que un párrafo que le pide al agente que recuerde.

```mermaid
flowchart LR
  O[Corrección observada] --> C[Encontrar la causa raíz]
  C --> T{Responsable más antiguo}
  T --> E[Ejemplo o tipo]
  T --> V[Prueba o evaluación]
  T --> S[Alcance o política]
  T --> A[Automatización]
  T --> H[Decisión humana]
  E --> N[La siguiente ejecución empieza más fuerte]
  V --> N
  S --> N
  A --> N
  H --> N
```

## El registro de trinquete

Registra:

- síntoma;
- causa raíz;
- consecuencia;
- conteo de recurrencias;
- control elegido;
- verificación del control;
- responsable;
- fecha para revisarlo o retirarlo.

No promuevas cada preferencia puntual. Promueve una corrección cuando la recurrencia o la consecuencia justifican una complejidad permanente.

## Separa la causa del síntoma

“El agente editó README” es un síntoma. Las causas posibles incluyen:

- la tarea permitía la raíz del repositorio;
- los docs se consideraban implícitamente seguros;
- el plan agrupaba implementación y documentación;
- dos workers tenían responsabilidades superpuestas.

Cada causa corresponde a un control distinto. Una regla que solo repite el síntoma fallará en el siguiente caso ligeramente distinto.

## Los controles también decaen

Los controles antiguos pueden entrar en conflicto, inflar el contexto y codificar un sistema que ya no existe. Toda regla promovida necesita una comprobación de retiro. Elimínala o reescríbela cuando:

- la arquitectura subyacente cambió;
- un control ejecutable más fuerte la reemplazó;
- el fallo no ha vuelto a ocurrir en una ventana significativa;
- el control crea más fricción que el riesgo que previene.

El objetivo no es el archivo de instrucciones más largo. Es el sistema más pequeño que preserva el criterio ganado con esfuerzo.

## Constrúyelo

El laboratorio clasifica correcciones, las promueve a controles, asigna huellas digitales a los duplicados y escribe `outputs/feedback-ratchet.json`.

Ejecuta:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Añade dos correcciones redactadas de forma distinta con la misma causa. Mejora la normalización hasta que colapsen en un solo control sin colapsar fallos no relacionados.

## Ejercicios

1. Toma cinco correcciones de una sesión reciente de programación y clasifica sus responsables reales.
2. Sustituye una regla en prosa por un test ejecutable.
3. Añade ponderación por consecuencia para que una primera ocurrencia grave pueda promoverse de inmediato.
4. Añade un responsable y una fecha de retiro a la salida del laboratorio.
5. Revisa una instrucción de agente existente y elimínala solo tras demostrar que existe un control más fuerte.

## Lecturas adicionales

- [Basili, Caldiera y Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf), para convertir objetivos en preguntas y mediciones operativas.
- [Shinn et al., Reflexion](https://arxiv.org/abs/2303.11366), para usar trazas de retroalimentación y mejorar decisiones posteriores sin cambiar los pesos del modelo.
- [Madaan et al., Self-Refine](https://arxiv.org/abs/2303.17651), para retroalimentación y revisión iterativas dentro del bucle de la tarea.

## Lo que conservas

Conserva `outputs/feedback-ratchet.json`. Es el final duradero de la ruta de Agent-Assisted Engineering y la entrada a los futuros cambios del workbench.