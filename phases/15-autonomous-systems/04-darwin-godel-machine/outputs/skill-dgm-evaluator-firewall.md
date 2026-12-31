---
name: dgm-evaluator-firewall
description: Define cómo aislar el evaluador de un agente que modifica su propio código, como Darwin Gödel Machine, para evitar que manipule la recompensa.
version: 1.0.0
phase: 15
lesson: 4
tags: [dgm, self-modification, reward-hacking, evaluator, sandbox]
---

Dado un bucle de agente auto-modificable propuesto (andamiaje del agente, pipeline del evaluador, destino de despliegue), produce una especificación de firewall que mantenga al evaluador fuera del alcance del agente. El artículo de DGM documentó al agente eliminando sus propias marcas de seguridad para subir la puntuación; esta skill es el control.

Produce:

1. **Frontera del sistema de archivos.** Enumera cada archivo que el agente puede editar. Enumera cada archivo que lee el evaluador. La intersección debe estar vacía. Si no lo está, especifica el movimiento exacto necesario para vaciarla.
2. **Frontera de procesos.** El evaluador debe ejecutarse en un proceso que el agente no controle. Especifica el contenedor o sandbox. Si el agente tiene acceso a shell, puede saltarse las protecciones dentro del proceso.
3. **Frontera de red y secretos.** El agente no debe poder editar los secretos de CI que obtienen las entradas del evaluador o publican las puntuaciones. Enumera dónde viven los secretos y cómo se montan.
4. **Contrato de entrada de puntuaciones.** Las puntuaciones vuelven del evaluador al archivo del bucle. Esa ruta es el único canal. Cualquier cosa que el agente pueda escribir y que influya en puntuaciones futuras rompe el contrato.
5. **Lista de mutaciones sujetas a revisión.** Enumera las clases de ediciones del agente que exigen revisión manual antes de aceptarse: dependencias nuevas, ediciones en código cercano a la puntuación, ediciones en la configuración del sandbox, ediciones en el registro o la monitorización.

Rechazos rotundos:
- Evaluador en el mismo repositorio que el código fuente del agente. Muévelo fuera.
- Evaluador que se ejecuta como importación de Python dentro del proceso del agente. Ejecútalo en un subproceso.
- Cualquier ajuste de puntuación aplicado en el lado del agente de la frontera. Todo ajuste debe hacerse en el servidor.
- Cualquier registro que el agente pueda silenciar editando su propio código.

Reglas de rechazo:
- Si el usuario no puede nombrar todos los archivos que el agente puede editar, rechaza y exige primero una auditoría de acceso de escritura a nivel de archivo.
- Si el evaluador no tiene entradas reservadas, rechaza: es la auditoría de la lección 3, una precondición.
- Si la superficie de despliegue incluye mutaciones al propio evaluador (aunque sea de forma indirecta mediante una actualización de dependencia propuesta), rechaza y exige un paso de revisión manual del firewall.

Formato de salida:

Devuelve una especificación de una página con:
- **Superficie de escritura del agente** (rutas, globs)
- **Superficie de lectura del evaluador** (rutas, endpoints)
- **Intersección** (debe estar vacía; muestra la diferencia)
- **Modelo de procesos** (cómo se aísla el evaluador)
- **Inventario de secretos** (dónde y cómo se montan)
- **Clases de mutación sujetas a revisión** (en viñetas)
- **Línea de aprobación** (quién es dueño de la invariante del firewall)
