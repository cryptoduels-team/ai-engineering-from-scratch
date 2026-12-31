# Protocolo de handoff

Toda sesión termina con un paquete de handoff que contiene:

- summary
- changed_files
- commands_run
- failed_attempts
- open_risks (severidad + detalle)
- next_action (un paso concreto)
- verdict_pointer (rutas a los informes de verificación + revisión)

El paquete se entrega como handoff.md (humanos) y handoff.json (siguiente agente).
Si falta algún campo, el gancho de fin de sesión se detiene.
