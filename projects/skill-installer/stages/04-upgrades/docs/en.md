# Protege las ediciones durante las actualizaciones

**Etapa 4 de 4.** Typescript. Calcula unas 2 horas.

Antes de reemplazar una instalación, verifica que cada archivo rastreado siga coincidiendo con el digest anterior y que no haya aparecido ningún archivo no gestionado. Rechaza las actualizaciones cuando el usuario editó un archivo rastreado o añadió uno propio. El usuario puede trasladar esos cambios al paquete de origen de forma deliberada. Las instalaciones repetidas correctas no dejan directorios de preparación ni de copia de seguridad.

El límite de esta etapa es `install`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-installer-4
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 3](../../03-install/docs/en.md).

Una actualización debe preservar las ediciones locales. Compara los archivos actuales con el digest instalado anterior y rechaza los archivos modificados o no gestionados. La demostración edita la lista de verificación, reintenta la instalación y conserva la edición.

```text
installed checklist hash=A
local edit -> current hash=B
upgrade -> modified installation; local text remains
```

## Construye y revisa el resultado

Lee el recibo existente y verifica su lista de archivos antes de mover el destino. Restaura la copia de seguridad movida si el renombrado final falla.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-installer --stage 4 --path learning-artifacts/skill-installer
```

Cuando las etapas acumuladas pasen, ejecuta tu artefacto con la entrada de ejemplo original desde la raíz del repositorio:

```bash
node learning-artifacts/skill-installer/cli.ts inspect projects/skill-installer/examples/orchard-release.json codex
```

inspect es una ejecución de prueba sin escritura. install necesita bundle, agent, root y un digest de origen esperado de confianza. Los mapeos de destino admitidos son codex=.agents/skills, claude=.claude/skills y cursor=.cursor/skills. Las rutas de descubrimiento se configuran localmente; una instalación correcta no demuestra que un agente que se ejecuta aparte haya activado la habilidad.

## Qué investigar a continuación

¿Qué tendría que mostrar una fusión revisable antes de reemplazar una lista de verificación editada localmente?
