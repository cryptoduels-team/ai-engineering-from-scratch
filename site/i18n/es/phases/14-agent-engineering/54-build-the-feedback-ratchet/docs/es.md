# Cómo convertir los comentarios en mejoras duraderas y decidir cuándo retirarlas

> El envío cierra un bucle de construcción y abre el bucle de aprendizaje. La evidencia debe cambiar el sistema o se convierte en telemetría sin dueño.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Lecciones 46 y 53 de la Fase 14
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Convertir incidentes, evaluaciones, comportamiento de usuario y correcciones en acciones con responsable asignado.
- Enrutar cada señal hacia contexto, evaluación, política, runtime o backlog.
- Priorizar la recurrencia por severidad y frecuencia.
- Asignar a cada control una condición de retiro.
- Comunicar una decisión de entrega con evidencia, tradeoffs y un responsable con rendición de cuentas.

## La retroalimentación es infraestructura

Un equipo puede recopilar trazas, evaluaciones, tickets de soporte y registros de incidentes sin aprender de ninguno de ellos. El mecanismo que falta es la promoción: una ruta definida desde la observación hasta un cambio duradero con un responsable y una prueba.

El bucle es:

1. observar una señal concreta;
2. conectarla con un resultado, una restricción o un supuesto;
3. identificar la capa más temprana del sistema que sea dueña de la causa;
4. crear un cambio acotado;
5. verificar que la recurrencia se vuelva menos probable;
6. revisar si el control debe permanecer.

## Enruta hacia la capa propietaria

| Señal | Destino |
|---|---|
| Falso positivo, regresión, resultado incorrecto | Evaluación o prueba |
| Contexto faltante, trabajo duplicado, dato desactualizado | Fuente de contexto o ruta de recuperación |
| Acción insegura o brecha de autoridad | Política o frontera de permisos |
| Timeout, tormenta de reintentos, dependencia no disponible | Control de runtime |
| Nueva necesidad de producto o tradeoff sin resolver | Elemento de backlog conformado |

Corrige la causa en la capa efectiva más temprana. No añadas otro párrafo de prompt cuando una prueba o un permiso pueden hacer que el fallo sea imposible.

```mermaid
flowchart LR
  S[Señal] --> O[Resultado o restricción]
  O --> R[Causa raíz]
  R --> D[Capa responsable]
  D --> C[Control duradero]
  C --> V[Verificación]
  V --> N[Siguiente ejecución]
  N --> S
```

## La propiedad es parte del control

Cada acción de trinquete necesita:

- un responsable;
- una prioridad basada en las consecuencias y la recurrencia;
- el artefacto que cambiar;
- la verificación que demuestra el cambio;
- una ventana de revisión o de caducidad;
- una condición de retiro.

Una mejora sin responsable es una observación con mejor formato.

## Retira los controles obsoletos

Los sistemas de retroalimentación acumulan políticas. Esas políticas pueden volverse contradictorias y costosas. Revisa los controles cuando:

- cambia la arquitectura o el flujo de trabajo;
- un invariante de nivel inferior reemplaza una instrucción de nivel superior;
- el fallo protegido no ha aparecido durante la ventana elegida;
- el control bloquea trabajo legítimo más a menudo de lo que previene daños.

El retiro también necesita evidencia. No elimines un control porque parezca antiguo.

## Conecta la retroalimentación de construcción y del agente de codificación

El mismo trinquete sirve para ambas vías:

- La evidencia de producto cambia el marco de resultado, los supuestos, el recorte o el plan de medición.
- Las correcciones del agente de codificación cambian las pruebas, el contexto, el alcance, la automatización o el traspaso.
- Los incidentes pueden cambiar tanto la frontera del producto como el banco de trabajo del agente.

Por eso, dar forma a la construcción no es una fase que termina antes de la codificación. Continúa a lo largo de cada cambio aceptado.

## Constrúyelo

El laboratorio clasifica señales, crea acciones de trinquete con responsable, las prioriza y escribe `outputs/feedback-backlog.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Añade una señal de timeout de runtime y confirma que se enruta al runtime en lugar del backlog general.

## Laboratorio de práctica: Hazte cargo de una decisión tras un revés

Elige un flujo de trabajo del proyecto de portafolio de tu ruta de carrera. Llévalo a través de una decisión, un experimento pequeño y una revisión. Guarda la evidencia en la [plantilla de entrega de carrera](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/14-agent-engineering/54-build-the-feedback-ratchet/outputs/career-delivery-evidence.md).

El laboratorio de Python genera acciones de ejemplo para el backlog. No observa usuarios, no mide una intervención ni demuestra preparación para la carrera. Completar su ejecución es preparación para este ejercicio.

### 1. Establece qué ocurrió

Registra el usuario, la tarea, el flujo de trabajo actual y el resultado que querías mejorar. Enlaza una observación consentida, un registro de soporte con datos censurados o una traza de tarea reproducible. Separa lo que observaste de lo que alguien reportó y de lo que inferiste.

Encuentra un revés: un supuesto fallido, un resultado inutilizable, un costo inesperado o un traspaso retrasado. Explica qué evidencia cambió tu comprensión. Un revés necesita una respuesta y una decisión, no una historia de éxito escrita a su alrededor.

Si no puedes trabajar con usuarios, ejecuta una simulación claramente etiquetada con un colega o con un escenario declarado. Mantén las observaciones simuladas separadas de la evidencia de usuarios reales. No inventes entrevistas, aprobaciones, adopción ni impacto en el negocio.

### 2. Avanza dentro de tu autoridad

Enumera las incógnitas y elige la acción reversible más barata que podría resolver la de mayores consecuencias. Indica qué puedes decidir, qué está delimitado por un acuerdo existente y qué necesita autorización antes de ejecutarse.

Por ejemplo, puedes preparar una repetición offline con datos censurados mientras esperas permiso para usar datos de clientes. Tomar la iniciativa significa hacer avanzar el trabajo autorizado y dejar clara la decisión bloqueada. No amplía tu acceso ni tus derechos de aprobación.

### 3. Compara opciones e informa al responsable de la decisión

Escribe un informe de decisión breve para alguien que no necesita los detalles de implementación. Incluye:

- el problema del usuario y la evidencia que cambió el plan;
- al menos dos opciones, incluida una opción manual más barata o de no construir cuando sea creíble;
- los tradeoffs de calidad, diseño de interacción, esfuerzo, costo operativo y riesgo;
- tu recomendación, la incertidumbre restante y la decisión necesaria;
- el responsable de la decisión, las partes interesadas afectadas y la fecha en que se necesita la decisión.

Pide a un colega que represente a una parte interesada afectada y que cuestione un tradeoff. Registra la objeción y cómo cambia, o no logra cambiar, tu recomendación. Etiqueta la retroalimentación del juego de roles como simulada; no puede sustituir el acuerdo de una parte interesada real.

### 4. Ejecuta un experimento acotado

Elige trabajo de prototipo, piloto o producción según la pregunta que necesitas responder. Define la audiencia, los datos, la autoridad, la duración, el rollback y las condiciones para continuar, cambiar o detener antes de recolectar el resultado.

Recorre la interacción desde el punto de partida del usuario hasta una tarea completada. Incluye un caso de salida incorrecta o de datos faltantes. Observa si el usuario puede notar el fallo, corregirlo y recuperarse sin ayuda oculta de tu parte.

Cuenta el tiempo de revisión y corrección humana como parte del flujo de trabajo. Una respuesta más rápida del modelo aún puede hacer que la tarea completa sea más lenta o más difícil de confiar.

### 5. Compara resultados y economía

Registra una línea base y un seguimiento con la misma definición de métrica, población de tareas, método de recolección y ventanas de observación comparables. Coloca los recuentos de muestra, las exclusiones y los enlaces a la evidencia junto a los números. Si esas condiciones cambian, explica por qué la comparación es limitada.

Incluye un resultado de usuario, una salvaguarda de calidad o seguridad y el esfuerzo total de revisión humana. Registra el resultado incluso cuando no alcanza el objetivo. Las muestras pequeñas o simuladas sustentan una afirmación de aprendizaje acotado, no una afirmación de impacto en el negocio demostrado.

Estima el costo por tarea completada con éxito usando llamadas al modelo, reintentos, servicios de soporte y revisión humana. Declara el supuesto de tarifa laboral y separa el uso medido de las estimaciones. Compara ese costo con la alternativa manual o con el supuesto de valor detrás del proyecto.

Usa la lección existente de [FinOps para LLMs](https://aiengineeringfromscratch.com/lesson?path=phases/17-infrastructure-and-production/27-finops-llms) para profundizar en la atribución y la economía unitaria. Cambiar el modelo es solo una respuesta posible; acotar el flujo de trabajo o conservar un paso manual puede ser la mejor decisión de producto.

### 6. Cierra el bucle

Usa los criterios declarados previamente para recomendar continuar, cambiar o detener. Si la evidencia no es concluyente, nombra la observación faltante y la siguiente prueba acotada. Registra la respuesta del responsable de la decisión; déjala pendiente si no se ha tomado ninguna decisión.

Elige una mejora al propio proceso de entrega: un marco de tarea más claro, un recorrido de usuario más temprano, una lista de verificación de revisión mejor, un traspaso del agente más pequeño o un caso de evaluación más ajustado. Asigna un responsable y una fecha de revisión.

En la revisión, decide si conservar, revisar o retirar esa mejora. Registra la evidencia de la elección. Una lista de verificación nueva que crea más trabajo sin prevenir el fallo objetivo no se ha ganado la permanencia.

## Artefacto entregado

Copia [career-delivery-evidence.md](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/14-agent-engineering/54-build-the-feedback-ratchet/outputs/career-delivery-evidence.md) en tu propio proyecto y complétalo con enlaces a la evidencia. Mantén reutilizable la plantilla registrada en el repositorio. Incluye el informe de decisión, el recorrido de la interacción, la comparación de mediciones y el seguimiento con responsable asignado junto con tu artefacto del portafolio de carrera.

## Verifícalo

Usa esta rúbrica de aceptación manual con un colega. Marca cada fila como **cumplido**, **necesita trabajo** o **no observado**, y da un enlace a la evidencia o una observación faltante específica. Un campo completado no es prueba de que el juicio fue sólido.

| Verificación | Evidencia que la cumple |
|---|---|
| Flujo de trabajo fundamentado | Una observación trazable sustenta el problema; las afirmaciones reportadas, la inferencia y la simulación están etiquetadas. |
| Autoridad respetada | El siguiente trabajo reversible está claro, y toda acción restringida espera a su verdadero responsable de decisión. |
| Tradeoffs comunicados | Se registran alternativas creíbles, una objeción de una parte interesada, una recomendación y una solicitud explícita de decisión. |
| Interacción probada | El recorrido cubre éxito, fallo, recuperación y esfuerzo de revisión humana. |
| Resultado comparado | Las definiciones de línea base y seguimiento coinciden; muestras, salvaguardas, costos y límites de la comparación son visibles. |
| Revés asumido | La evidencia cambia una decisión de continuar/cambiar/detener y una siguiente acción con responsable. |
| Proceso mejorado | Una mejora del flujo de trabajo tiene un responsable, una fecha de revisión y una decisión de conservar/revisar/retirar basada en evidencia. |

El comportamiento de usuarios reales no observado sigue siendo una brecha incluso cuando todos los pasos simulados pasan. Preserva esa frontera en la afirmación del portafolio e identifica la siguiente observación necesaria para cerrarla.

## Ejercicios

1. Convierte un incidente y una queja de usuario en acciones de trinquete.
2. Nombra la capa más temprana que pueda prevenir cada recurrencia.
3. Añade comandos de verificación u observaciones a la salida del laboratorio.
4. Define una condición de retiro para una regla de política.
5. Retraza una corrección aceptada hasta el siguiente marco de tarea.

## Lecturas complementarias

- [Basili, Caldiera y Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf), para el aprendizaje organizacional mediante medición orientada a objetivos.
- [Fagerholm et al., Building Blocks for Continuous Experimentation](https://doi.org/10.1145/2601248.2601276), para el bucle técnico y organizacional que conecta la evidencia con el desarrollo continuo del producto.
- [Nuseibeh y Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), para tratar los requisitos como algo que evoluciona a lo largo del ciclo de vida del sistema.

## Qué conservas

Conserva `outputs/feedback-backlog.json` como el ejemplo de enrutamiento y tu evidencia de entrega de carrera completada como el registro de tus propias decisiones. Juntos cierran la ruta de Product Judgment and Delivery y orientan el siguiente marco de resultado.