# Instala de forma atómica dentro de una raíz

**Etapa 3 de 4.** Typescript. Calcula unas 2 horas.

Comprueba el digest esperado antes de crear directorios. Inspecciona cada directorio de agente con lstat y rechaza los enlaces simbólicos. Prepara el paquete traducido completo junto al destino y luego renómbralo. Una instalación gestionada existente se mueve a una copia de seguridad temporal para que un renombrado final fallido pueda restaurarla. Esta transacción didáctica supone un único escritor local de confianza; el reemplazo hostil y concurrente del sistema de archivos requiere aislamiento a nivel del sistema operativo.

El límite de esta etapa es `install`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-installer-3
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 2](../../02-translate/docs/en.md).

Instala dentro de una raíz desechable que pertenece a quien llama. El instalador escribe cada archivo en un directorio hermano privado y lo renombra a la ruta de descubrimiento del agente solo cuando el paquete está completo.

```text
root/.agents/skills/orchard-release/
SKILL.md + references/checklist.md + .installed.json
```

## Construye y revisa el resultado

Comprueba si los directorios padre contienen enlaces simbólicos antes de preparar el paquete. Mantén el mapeo de directorios de agente separado del contenido portable de la habilidad.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-installer --stage 3 --path learning-artifacts/skill-installer
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué debería observar quien lee si una escritura falla antes del renombrado?
