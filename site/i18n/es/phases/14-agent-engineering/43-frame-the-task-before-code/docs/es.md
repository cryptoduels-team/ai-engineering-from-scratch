# Enmarcar la tarea antes de que el agente escriba código

> Un agente de programación puede implementar una tarea clara con rapidez. También puede implementar una tarea poco clara con rapidez. La velocidad es la misma. El costo no.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lecciones 31 y 36
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Convertir una solicitud en un marco de tarea acotado antes de editar.
- Separar los hechos del repositorio de las suposiciones y las preguntas abiertas.
- Definir rutas permitidas, rutas prohibidas y evidencia de aceptación.
- Decidir cuándo el reconocimiento es suficiente para comenzar el trabajo.

## El fallo costoso

“Añadir protección contra correos duplicados” suena específico. No lo es. ¿La unicidad pertenece a la API, al servicio de dominio o a la base de datos? ¿La comparación distingue mayúsculas de minúsculas? ¿Qué forma de error ya es pública? ¿Se permite una migración? ¿Qué test demuestra el comportamiento?

Un agente capaz llenará esos vacíos con decisiones plausibles. Ese es el caso peligroso, porque la implementación puede ser limpia, probada y aun así incompatible con el sistema.

La primera unidad de trabajo de un agente de programación no es, por lo tanto, una edición. Es un marco de tarea respaldado por evidencia del repositorio.

## El marco de tarea

Un marco útil tiene seis campos:

| Campo | Pregunta |
|---|---|
| Objetivo | ¿Qué comportamiento observable debe cambiar? |
| Hechos del repositorio | ¿Qué verificaste en código, tests, configuración o historial? |
| Rutas permitidas | ¿Dónde puede aterrizar el cambio? |
| Rutas prohibidas | ¿Qué debe permanecer intacto? |
| Evidencia de aceptación | ¿Qué comandos u observaciones prueban el objetivo? |
| Incógnitas | ¿Qué decisiones aún necesitan evidencia o juicio humano? |

Los hechos necesitan recibos. “La API usa el 409 para los duplicados” no es un hecho hasta que puedas señalar el test existente o el manejador. Una ruta de archivo y una línea bastan. El resultado de un comando es mejor cuando el comportamiento importa.

```mermaid
flowchart LR
  R[Solicitud] --> I[Inspeccionar el repositorio]
  I --> F[Hechos con evidencia]
  F --> B[Marco acotado de la tarea]
  B --> D{¿Lo desconocido bloquea el diseño?}
  D -->|Sí| Q[Preguntar o investigar]
  D -->|No| P[Planificar el cambio]
```

## El reconocimiento es una búsqueda de restricciones

No leas el repositorio completo. Busca las superficies que restringen el cambio:

1. El comportamiento actual y su invocador.
2. El test existente más cercano.
3. El contrato público o la forma serializada.
4. Las instrucciones del proyecto que rigen la ruta.
5. Los comandos de compilación y verificación.
6. Cambios similares ya completados que revelen los patrones locales.

Detente cuando cada decisión planificada esté respaldada por evidencia, delegada explícitamente o registrada como incógnita. Leer más después de ese punto suele ser evasión.

## Las incógnitas no son fallos

Una incógnita es un vacío controlado. Una suposición es una respuesta no controlada a ese vacío.

Clasifica cada incógnita:

- **Descubrible:** el repositorio o el sistema en ejecución puede responderla.
- **Decidible:** el contrato de la tarea le da al agente la autoridad para elegir.
- **Humana:** la elección cambia el comportamiento del producto, el costo, el riesgo o la compatibilidad pública.
- **Aplazada:** la elección queda fuera de esta porción y pertenece a los no objetivos.

El agente debe continuar a través de las incógnitas descubribles y delegadas. Debe pausar ante las incógnitas humanas antes de que la elección quede enterrada en el código.

## Aceptación antes de la implementación

Escribe la prueba antes del parche. La prueba puede ser:

- un comando de test unitario o de integración enfocado;
- un recorrido de navegador con un viewport con nombre y un estado esperado;
- una solicitud a nivel de red y un contrato de respuesta exacto;
- una medición de rendimiento con un umbral;
- una verificación de alcance que confirme que ningún archivo no relacionado cambió.

“Los tests pasan” no es un plan de prueba. Nombra el test autoritativo y la afirmación que respalda.

## Constrúyelo

El laboratorio crea `TaskFrame`, valida sus límites y su evidencia, y escribe `outputs/task-frame.md`.

Ejecuta desde este directorio de la lección:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Rompe el ejemplo de cuatro maneras: elimina el objetivo, elimina un recibo de un hecho, haz que una ruta permitida y una prohibida se superpongan y elimina el comando de aceptación. El validador debería rechazar cada marco por una razón distinta.

## Úsalo en un repositorio real

Antes de pedirle a un agente que edite:

1. Escribe el objetivo como un comportamiento, no como un cambio de archivo.
2. Registra dos o tres hechos con evidencia exacta.
3. Nombra el conjunto más pequeño de rutas permitidas.
4. Nombra explícitamente el espacio negativo.
5. Escribe el comando u observación que cierra la tarea.
6. Enumera las decisiones que aún no te has ganado.

El marco debería caber en una sola pantalla. Si no puede, la tarea puede contener varios cambios verificables de forma independiente.

## Ejercicios

1. Enmarca un bug real de uno de tus repositorios sin proponer una solución.
2. Encuentra en el marco una afirmación que en realidad sea una suposición. Reemplázala con evidencia.
3. Añade una incógnita humana cuya respuesta cambiaría el contrato público.
4. Divide una ruta permitida amplia en el conjunto seguro más pequeño.
5. Añade un recibo de alcance a la evidencia de aceptación.

## Lecturas adicionales

- [Nuseibeh y Easterbrook, Requirements Engineering: A Roadmap](https://www.cs.toronto.edu/~sme/papers/2000/ICSE2000.pdf), para anclar la implementación a objetivos del mundo real y a restricciones en evolución.
- [Yang et al., SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering](https://arxiv.org/abs/2405.15793), como evidencia de que la interfaz que rodea a un agente de programación cambia su eficacia.

## Lo que conservas

Conserva `outputs/task-frame.md`. Es la entrada de la siguiente lección, donde el marco se convierte en un plan de ejecución respaldado por evidencia.