# Instalador de habilidades entre agentes

Una herramienta de actualización entre agentes que promete una diferencia revisable y que no se pierdan los cambios locales.

Un paquete portable lleva metadatos y archivos UTF-8 relativos. Trata SKILL.md como documento de entrada y rechaza cualquier nombre de recurso que pudiera escapar de la raíz de instalación elegida. El paquete original de Orchard incluye una lista de verificación de restauración.

## Empieza con un espacio de trabajo de aprendiz

[Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md), [Auditoría de seguridad y secretos](../../phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md). Base del lenguaje: [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html).

Usa Node 22.18+ y Python 3.10+ para el calificador. El núcleo de TypeScript se ejecuta sin instalar paquetes.

```bash
python3 scripts/project_test.py skill-installer --init learning-artifacts/skill-installer
python3 scripts/project_test.py skill-installer --stage 1 --path learning-artifacts/skill-installer
```

## Ruta de construcción

1. [Valida un paquete portable](stages/01-bundle/docs/en.md)
2. [Traduce metadatos y calcula el hash del contenido](stages/02-translate/docs/en.md)
3. [Instala de forma atómica dentro de una raíz](stages/03-install/docs/en.md)
4. [Protege las ediciones durante las actualizaciones](stages/04-upgrades/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
node learning-artifacts/skill-installer/cli.ts inspect projects/skill-installer/examples/orchard-release.json codex
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/skill-installer` por `projects/skill-installer/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

inspect es una ejecución de prueba sin efectos. install necesita bundle, agent, root y un resumen de origen esperado de confianza. Los mapeos de destino admitidos son codex=.agents/skills, claude=.claude/skills y cursor=.cursor/skills. Las rutas de descubrimiento se configuran localmente; una instalación exitosa no prueba que un agente en ejecución aparte haya activado la habilidad.

```bash
python3 scripts/project_test.py skill-installer --all --solution --strict
python3 scripts/project_test.py skill-installer --all --path learning-artifacts/skill-installer --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Especificación de Agent Skills](https://agentskills.io/specification)
- [API crypto de Node](https://nodejs.org/api/crypto.html)
- [API de sistema de archivos de Node](https://nodejs.org/api/fs.html)
