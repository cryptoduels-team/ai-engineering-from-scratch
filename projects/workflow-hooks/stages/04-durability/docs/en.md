# Persiste reglas entre sesiones

**Etapa 4 de 4.** TypeScript. Planifica unas 2 horas.

Escribe una instantánea JSON versionada en un archivo temporal hermano único con permisos solo para el propietario y después renómbralo a su sitio. Quien lee ve el archivo completo anterior o el nuevo. Si falta el almacén, la colección está vacía; si está mal formado, es un error. Este almacén de instantáneas admite un solo proceso escritor; la fusión y el bloqueo entre procesos son una extensión aparte.

La frontera de esta etapa es `save, load`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

```figure
pj-workflow-hooks-4
```

## Caso Orchard resuelto

Antes de programar, repasa [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Memoria y estado del repositorio](../../../../../phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md). Completa primero la [etapa 3](../../03-policy/docs/en.md).

La CLI captura correcciones JSONL, guarda un almacén versionado, lo recarga en otro proceso y emite una carga de hook JSON neutra. Conserva la evidencia, admite el retiro y preserva `API_KEY` exactamente a través del reinicio.

```text
capture -> store.json
approve -> stored state approved
emit -> additional_context plus evidence locators
malformed store -> error, not empty success
```

## Construye e inspecciona

Escribe un archivo temporal hermano único y renómbralo. Este almacén tiene un contrato de escritor único; agrega bloqueo antes de usar escritores simultáneos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py workflow-hooks --stage 4 --path learning-artifacts/workflow-hooks
```

Cuando aprueben las etapas acumulativas, ejecuta tu artefacto con la muestra original desde la raíz del repositorio:

```bash
node learning-artifacts/workflow-hooks/cli.ts capture orchard-rules.json projects/workflow-hooks/examples/corrections.jsonl
node learning-artifacts/workflow-hooks/cli.ts inspect orchard-rules.json
```

`capture`, `inspect`, `approve`, `retire` y `emit` son comandos basados en archivos. `emit` devuelve JSON neutro con `additional_context` y evidencia resoluble; una integración de agente debe mapear ese campo a su interfaz de hook documentada. La aprobación exige el resumen actual. Los almacenes están versionados, son atómicos y de escritor único.

## Investiga a continuación

¿Cómo mapearía tu integración de agente `additional_context` a su formato de cable de hook documentado?
