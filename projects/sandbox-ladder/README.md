# Planificador de políticas de sandbox

Un planificador de evidencia de sandbox que asigna capacidades solicitadas a sondas observadas en tiempo de ejecución.

Escribe el requisito de amenaza como booleanos antes de elegir un entorno de ejecución. Aquí network=true significa que se exige denegación de red, y host_kernel=true significa que se exige un núcleo separado. Ninguno de los nombres concede acceso.

## Empieza con un espacio de trabajo de aprendiz

[Docker para IA](../../phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md), [Auditoría de seguridad y secretos](../../phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md). Base del lenguaje: [propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html).

Instala Rust (`rustc`) y Python 3.10+. El núcleo usa la biblioteca estándar de Rust; los adaptadores de Python compilan en directorios temporales privados.

```bash
python3 scripts/project_test.py sandbox-ladder --init learning-artifacts/sandbox-ladder
python3 scripts/project_test.py sandbox-ladder --stage 1 --path learning-artifacts/sandbox-ladder
```

## Ruta de construcción

1. [Analiza la solicitud de capacidades](stages/01-parse-the-capability-request/docs/en.md)
2. [Define los perfiles de control modelados](stages/02-define-modeled-control-profiles/docs/en.md)
3. [Selecciona el perfil suficiente de menor costo](stages/03-select-the-least-costly-sufficient-profile/docs/en.md)
4. [Informa las suposiciones residuales](stages/04-report-residual-assumptions/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/sandbox-ladder/cli.py untrusted=true,secrets=true,network=true,host_kernel=false --budget 3
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/sandbox-ladder` por `projects/sandbox-ladder/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

La salida predeterminada es una simulación de política. --docker-image previsualiza una invocación; --execute requiere una imagen local ya disponible y Docker. Solo se prueban las sondas de escritura de raíz y de ruta predeterminada. El adaptador nunca implementa ni verifica un límite de microVM.

```bash
python3 scripts/project_test.py sandbox-ladder --all --solution --strict
python3 scripts/project_test.py sandbox-ladder --all --path learning-artifacts/sandbox-ladder --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Referencia oficial](https://docs.docker.com/engine/security/)
