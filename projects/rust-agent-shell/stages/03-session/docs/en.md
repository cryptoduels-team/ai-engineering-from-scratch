# Controla presupuestos y estado terminal

**Etapa 3 de 4.** Rust. Calcula unas 2 horas.

Envuelve las herramientas en una sesión que posee su raíz, su recuento de solicitudes y su estado cerrado. Cada solicitud analizada, incluidos los comandos rechazados, consume una ranura de acción. Quit es terminal. Una solicitud que supera el presupuesto emite un error terminal. Distingue el rechazo del análisis de un error de ejecución para que quien llama pueda reparar un comando sin confundirlo con un archivo ausente.

```figure
pj-rust-agent-shell-3
```

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 2](../../02-filesystem/docs/en.md).

La sesión posee un presupuesto de solicitudes y un estado terminal. Las solicitudes inválidas también consumen un intento. Expón el presupuesto mediante el argumento del ejecutable y el --limit del adaptador para que quien llama pueda razonar sobre un trabajo acotado.

```text
limit=2
request 1: list -> step 1
request 2: rejected grammar -> step 2
request 3 -> terminal budget_exhausted
```

## Construye y revisa el resultado

Incrementa una vez por cada solicitud recibida, antes del despacho. Una vez cerrada, la sesión no debe leer más archivos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rust-agent-shell --stage 3 --path learning-artifacts/rust-agent-shell
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Cómo debería manejar un cliente una salida que termina antes de que su identificador de solicitud reciba un evento?
