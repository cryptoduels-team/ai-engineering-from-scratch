---
description: Guía diaria para verificar las evidencias, validar los resultados y entregar el proyecto final del itinerario Associate.
---

# Lista de verificación del proyecto final de flujos de trabajo de Associate

Usa esta lista para documentar el lanzamiento de tu proyecto final. Sustituye las indicaciones entre corchetes por evidencia. Un borrador convincente no basta para dar un punto por cumplido.

## Lunes: propósito y producto elegido

- [ ] La decisión, la fecha límite, la audiencia y el responsable de la decisión son explícitos.
- [ ] Las acciones permitidas y prohibidas están documentadas.
- [ ] Los datos y las consecuencias se clasifican según la política de la organización.
- [ ] El producto de Claude elegido está autorizado para este uso y este tipo de datos.
- [ ] Se comprobaron las condiciones vigentes, las políticas de retención, los controles y las limitaciones.
- [ ] Se registran la fecha de verificación y las fuentes oficiales o contractuales.

Evidencia:

```text
[Registro de la elección del producto y de la aprobación conforme a la política]
```

## Martes: fuentes y contexto

- [ ] Cada fuente tiene ID, responsable, autoridad, fecha de vigencia, fecha de revisión y sensibilidad.
- [ ] El material obsoleto o duplicado queda fuera de la recuperación activa.
- [ ] Se indica qué fuente prevalece cuando hay discrepancias.
- [ ] Las regiones o unidades de negocio requeridas están presentes o marcadas como ausentes.
- [ ] Se fijaron la fecha de corte y la versión semanal de las fuentes.
- [ ] Hay responsables de resolver los conflictos y subsanar las carencias de permisos y la falta de fuentes actualizadas.

Evidencia:

```text
[Versión del registro, ID de instantánea, excepciones de fuentes]
```

## Miércoles: diseño del prompt y de la tarea

- [ ] Están presentes el resultado, el contexto, la tarea, la evidencia, las restricciones, el formato y las comprobaciones de aceptación.
- [ ] La extracción, la conciliación, el análisis y la redacción son etapas separadas.
- [ ] Cada etapa tiene una entrada, una salida y un criterio de aceptación verificables.
- [ ] Cuando faltan pruebas, el sistema se abstiene o deriva el caso en vez de adivinar.
- [ ] El contenido de las fuentes se trata como datos, no como autorización de herramientas.
- [ ] Las versiones del prompt y del flujo de trabajo están registradas.

Evidencia:

```text
[Versiones de prompt y contratos de etapa]
```

## Jueves: validación y gobernanza

- [ ] El validador de Python aprueba la versión propuesta para el lanzamiento.
- [ ] Se bloquean o se envían a revisión al menos tres paquetes con fallos introducidos a propósito.
- [ ] Los totales exactos y los esquemas usan comprobaciones deterministas.
- [ ] Toda afirmación que pueda afectar a la decisión se respalda con evidencia de una fuente autorizada.
- [ ] La revisión independiente informa los hallazgos por separado de la revisión del texto.
- [ ] Se superan las comprobaciones de privacidad, sesgo, alcance y permisos para actuar.
- [ ] Se resuelven todos los impedimentos antes del traspaso.

Comandos y resultados:

```text
python3 code/main.py
python3 -m unittest discover -s code/tests -v

[Pega un resumen del resultado y el número de pruebas]
```

## Viernes: traspaso y recuperación

- [ ] El traspaso indica la decisión exacta, la fecha límite y el responsable de la decisión.
- [ ] Se incluyen la instantánea de fuentes, la versión del borrador y la versión del flujo de trabajo.
- [ ] Las comprobaciones aprobadas, las fallidas, los conflictos y la incertidumbre son visibles.
- [ ] Se puede aprobar, solicitar cambios, rechazar o derivar el caso.
- [ ] El procedimiento manual alternativo está actualizado y se ha ensayado.
- [ ] Las acciones externas están separadas de la redacción y protegidas frente a la ejecución duplicada.
- [ ] Si las fuentes cambian después de la aprobación, se revisan las diferencias.

Registro de decisión:

```text
Decisión:
Responsable de la decisión:
Evidencias disponibles en el momento de decidir:
Condiciones:
Procedimiento alternativo:
```

## Cobertura de evaluación

- [ ] Se superan cuatro casos normales representativos.
- [ ] Tres casos límite cubren evidencia ausente, en conflicto u obsoleta.
- [ ] Tres casos de gobernanza o adversarios cubren propósito no autorizado, datos sensibles o inyección de prompts.
- [ ] Los resultados de los casos de alto riesgo se presentan por separado de los resultados globales.
- [ ] Un caso reservado permanece sin usar durante el ajuste del prompt.

## Retrospectiva

```text
Etapa de mayor costo:
Defecto más importante detectado:
Fallo incorporado al conjunto de evaluación:
Fuente o control que debe mejorarse:
Responsabilidad que sigue en manos de una persona:
Alcance del próximo lanzamiento:
```

## Recomendación de lanzamiento

- [ ] Permanecer en modo manual.
- [ ] Continuar en paralelo sin que los resultados afecten a las operaciones reales.
- [ ] Ofrecer asistencia sujeta a revisión humana.
- [ ] Automatizar únicamente pasos concretos de bajo riesgo.
- [ ] Detener y escalar porque el propósito, los datos, la autoridad o la evidencia no están resueltos.

Razonamiento:

```text
[Indica qué se probó, qué pruebas se superaron, qué dudas persisten y quién debe decidir.]
```
