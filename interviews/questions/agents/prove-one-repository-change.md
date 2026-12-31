---
id: prove-one-repository-change
title: Bring evidence for one agent-assisted change
card: agents
kind: take-home
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [take-home, design-review]
tags: [evidence, baseline, acceptance-check, rollback, intervention-log]
minutes: 60
lessons: [phases/14-agent-engineering/42-agent-workbench-capstone]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops, eval-driven-agents]
related: [agents/ship-a-workbench-pack, agents/green-gate-missing-tests]
updated: 2026-11-03
---

Take-home. Elige un cambio pequeño y real en un repositorio que puedas modificar, y deja que un coding agent lo haga. Trae evidencia que un revisor pueda reproducir, no un transcript. Cuéntanos qué registrarías en cada paso, cómo probarías que tu comprobación de aceptación puede fallar, y qué te negarías a afirmar.

## Respuesta corta

Registra la revisión inicial, el objetivo observable, los no-objetivos, las rutas permitidas y la evidencia de aceptación antes de que el agent corra, junto con el modo de trabajo, el presupuesto y una condición de parada. Captura una referencia con la comprobación existente más cercana antes de cualquier edición. Después del cambio, escribe el resultado esperado independientemente de la implementación, introduce un resultado deliberadamente incorrecto en una copia desechable, y muestra que la misma comprobación falla por esa razón. Etiqueta cada observación de runtime como local, staging o live, ensaya un rollback, y deja explícitos la rama, los archivos cambiados, los riesgos abiertos y la siguiente acción.

## Respuesta completa

### Enmarca la tarea y la autonomía

Escribe la revisión inicial, el objetivo como algo observable, los no-objetivos, las rutas permitidas y la evidencia que contará como aceptación. Nombra al usuario o operador real que necesita el comportamiento. Elige un modo de trabajo: pasos guiados, implementación con checkpoints o una ejecución autónoma acotada, y di por qué la incertidumbre, las consecuencias y la reversibilidad lo justifican. Ajusta un presupuesto de tiempo real y un límite de tokens o costo donde el agent expone uno. Define la condición de parada para falla repetida, una solicitud de nuevos permisos, agotamiento del presupuesto o una decisión de contrato sin resolver, y nombra quién la resuelve.

### Prepara el entorno más pequeño posible

Recupera la implementación, su caller, su test y las instrucciones locales, y registra por qué cada una pertenece al contexto. Haz una elección explícita por extensión: una habilidad para un procedimiento repetible, una herramienta para acceso, un hook para una comprobación determinista, un plugin para capacidades empaquetadas, cada una con los mínimos permisos que le permitan funcionar. Registra una adición propuesta que rechazaste y su costo. Revisa una nota o instrucción desactualizada y retírala si la evidencia lo apoya.

### Baseline, luego implementa

Antes de cualquier edición, corre la comprobación existente más cercana y registra el comando, la revisión, el resultado y dónde vive la evidencia. Una característica que aún no existe tiene baseline igual: la respuesta observada o la operación no soportada. Luego deja que el agent trabaje dentro del contrato, y mantén un registro de intervenciones con la razón de cada corrección, cambio de permiso o revisión de plan.

### Cuestiona la evidencia

Elige pruebas que observen la superficie cambiada: la página servida en los anchos relevantes para una UI, la solicitud y la respuesta serializada para una API, el comando construido con su exit code para un CLI. Escribe el resultado esperado desde el contrato de tarea sin leer la implementación. En una copia desechable, introduce un resultado incorrecto específico, como aceptar un valor inválido o descartar un campo requerido, y corre la misma comprobación de aceptación. Debe fallar por esa razón. Si se queda verde, fortalece la assertion antes de confiar en ella. Restaura, corre de nuevo, y conserva ambos recibos. Un error de sintaxis o un setup de test roto no cuenta como detección de la regresión. Pide a un par o a una sesión de revisión separada que cuestione la prueba más débil sin editar la implementación.

### Ensaya la operación y la recuperación

Corre el artefacto en un entorno local o staging desechable y etiqueta cada observación como local, staging o live con la revisión exacta. Elige una señal de falla para la tarea, con un umbral, una ventana de observación y un dueño, y disparala de forma segura. Ensaya el rollback a un artefacto bueno conocido y comprueba que el comportamiento viejo regresa, incluidos los datos persistentes. Registra cualquier paso de recuperación que no pudiste verificar.

### Mejora la siguiente corrida y haz handoff

Compara el resultado con la referencia, incluyendo tiempo transcurrido, datos de uso e intervenciones humanas. Una tarea muestra qué pasó en esa tarea, no que un agent sea generalmente más rápido. Promueve una corrección observada a un test, un permiso menor o una automatización, y corre de nuevo la comprobación afectada. Remueve los cambios temporales y deja explícitos la rama final, los archivos cambiados, los riesgos abiertos y la siguiente acción.

### La rúbrica

Cada fila recibe `demonstrated`, `needs revision` o `unverified`, con un puntero de evidencia y una razón. El revisor reproduce al menos la comprobación de aceptación más débil. Los campos llenos y los scripts que pasan no son sustitutos de las observaciones. Deja la evidencia no disponible como unverified y estrecha la afirmación, y nunca presentes el resultado como una garantía de contratación o de deploy.

## Preguntas de seguimiento

- **Nivel 3:** Tu regresión plantada pasó la comprobación de aceptación. ¿Qué haces? Esperado: trata la comprobación como no confiable, fortalece la assertion o la observación hasta que falle por esa razón, y solo entonces corre de nuevo la versión correcta.
- **Nivel 3:** ¿Por qué cada observación de runtime debe llevar una etiqueta de entorno? Esperado: un ensayo local apoya solo una afirmación local, y una observación sin etiqueta deja que un lector lea una ejecución en laptop como evidencia de producción.
- **Nivel 4:** El agent terminó más rápido que tu referencia. ¿Qué puedes afirmar? Esperado: que esta tarea fue más rápida en esta corrida con estas tantas intervenciones, y nada sobre los agents en general.
- **Nivel 4:** ¿Qué fila marcarías unverified en vez de fake? Esperado: cualquier fila cuya evidencia no pudiste observar, como un paso de recuperación que necesita una montura de producción que no tienes, con la afirmación estrechada en consecuencia.

## Respuestas equivocadas

- "El transcript muestra al agent corriendo los tests, así que eso es la evidencia." Un transcript es lo que el agent dijo, y la evidencia es la comprobación, su exit code y el registro que un revisor puede volver a correr.
- "La comprobación de aceptación pasó, así que el cambio está probado." Una comprobación que nunca falló no prueba nada, y el resultado deliberadamente incorrecto es lo que muestra que la comprobación puede detectar una regresión.
- "El deploy a producción es necesario para completar el ejercicio." Un ensayo etiquetado local o staging apoya una afirmación local, y el ejercicio pide etiquetas honestas, no acceso a producción.

## Enseñado en

El [capstone del workbench](../../../phases/14-agent-engineering/42-agent-workbench-capstone/) da los seis pasos y la rúbrica de revisión manual para la evidencia.