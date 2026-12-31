# Valida un paquete portátil

**Etapa 1 de 4.** Typescript. Calcula unas 2 horas.

Acepta un paquete con nombre que contiene un SKILL.md y archivos de referencia opcionales. Valida cada ruta relativa antes de tocar el disco. Rechaza segmentos de punto, rutas absolutas, prefijos de unidad, barras invertidas y metadatos de instalación reservados. Limita cada archivo de texto a 100 KB. El instalador lee un paquete en memoria y deja la descarga por red y la confianza en la firma como responsabilidades separadas.

El límite de esta etapa es `safePath, validate`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-installer-1
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

Un paquete portable lleva metadatos y archivos UTF-8 relativos. Trata SKILL.md como documento de entrada y rechaza cualquier nombre de recurso que pueda escapar de la raíz de instalación elegida. El paquete original Orchard incluye una lista de verificación para restaurar.

```text
name=orchard-release
files: SKILL.md, references/checklist.md
../settings.json -> rejected
```

## Construye y revisa el resultado

Valida cada ruta de archivo antes de crear directorios. Reserva .installed.json para el recibo del instalador.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-installer --init learning-artifacts/skill-installer
python3 scripts/project_test.py skill-installer --stage 1 --path learning-artifacts/skill-installer
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué hay que rechazar una barra invertida de Windows aunque la máquina actual use rutas con barra diagonal?
