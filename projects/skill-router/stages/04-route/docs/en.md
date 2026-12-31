# Abstente de actuar ante solicitudes ambiguas o bloqueadas

**Etapa 4 de 4.** Typescript. Calcula unas 2 horas.

Combina la puntuación y la planificación de dependencias y conserva cuatro resultados distintos: ready, no-match, ambiguous y blocked. Una diferencia de puntuación inferior al margen es ambigua aunque el desempate produzca un primer resultado. Un ganador del ranking puede seguir bloqueado por permisos. Devuelve las explicaciones del ranking en todos los resultados para que quien llama pueda mostrar la decisión.

El límite de esta etapa es `route`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta cada etapa contra el mismo espacio de trabajo.

```figure
pj-skill-router-4
```

## Caso resuelto de Orchard

Antes de programar, revisa [Objetos y tipos en TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Completa primero la [etapa 3](../../03-dependencies/docs/en.md).

Abstente cuando dos habilidades obtienen puntuaciones demasiado cercanas o el plan elegido necesita permisos no disponibles. Una explicación de por qué se detuvo el enrutamiento resulta más útil que una habilidad ganadora arbitraria.

```text
publish request -> release-publish score 2
allowed=[read]; publish requires network
status=blocked, no execution plan
```

## Construye y revisa el resultado

Aplica el margen de puntuación antes de planificar las dependencias. Trata el ranking como evidencia para la selección, no como autoridad para ejecutar una herramienta.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-router --stage 4 --path learning-artifacts/skill-router
```

Cuando las etapas acumuladas pasen, ejecuta tu artefacto con la entrada de ejemplo original desde la raíz del repositorio:

```bash
node learning-artifacts/skill-router/cli.ts projects/skill-router/examples/skills projects/skill-router/examples/request.json
```

SKILL.md aporta el name y la description estándar; routing.json es la extensión local documentada de este proyecto. El enrutador emite planes y explicaciones y nunca ejecuta la habilidad seleccionada. La tokenización de palabras clave es una línea base léxica ASCII; un modelo de enrutamiento multilingüe es una ampliación.

## Qué investigar a continuación

¿Cómo ajustarías una palabra clave ambigua sin sobreajustarla a la petición de ejemplo?
