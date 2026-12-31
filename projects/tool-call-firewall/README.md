# Firewall de llamadas a herramientas

Un recibo de aprobación que prueba exactamente qué operación se autorizó y se ejecutó.

La aplicación llamadora suministra la identidad; el modelo suministra solo una operación propuesta. El sobre compacto de Rust lleva un id de solicitud estable, rol, herramienta y argumento relativo sin delimitadores ni controles ambiguos.

## Empieza con un espacio de trabajo de aprendiz

[Diseño de esquemas de herramientas](../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md), [Auditoría de seguridad y secretos](../../phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md). Base del lenguaje: [propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html).

Instala Rust (`rustc`) y Python 3.10+. El núcleo usa la biblioteca estándar de Rust; los adaptadores de Python compilan en directorios temporales privados.

```bash
python3 scripts/project_test.py tool-call-firewall --init learning-artifacts/tool-call-firewall
python3 scripts/project_test.py tool-call-firewall --stage 1 --path learning-artifacts/tool-call-firewall
```

## Ruta de construcción

1. [Valida un sobre de llamada sin ambigüedades](stages/01-validate-an-unambiguous-call-envelope/docs/en.md)
2. [Evalúa la política de rol y ruta](stages/02-evaluate-role-and-path-policy/docs/en.md)
3. [Consume una vez una aprobación vinculada a la solicitud](stages/03-consume-a-request-bound-approval-once/docs/en.md)
4. [Registra evidencia de auditoría acotada](stages/04-record-bounded-audit-evidence/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
rustc --edition=2021 learning-artifacts/tool-call-firewall/cli.rs -o learning-artifacts/tool-call-firewall/firewall
learning-artifacts/tool-call-firewall/firewall projects/tool-call-firewall/examples/workspace reader r1 read notes.md
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/tool-call-firewall` por `projects/tool-call-firewall/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

La CLI nativa exige un rol de confianza de la aplicación que la invoca. Las lecturas y escrituras pasan por el despacho, que valida la contención canónica y ata las escrituras al contenido exacto. Las aprobaciones son de un solo uso en memoria dentro de una invocación. El código es un ejemplo de aplicación de políticas para herramientas de archivo, no una autoridad persistente entre procesos ni una sandbox del sistema operativo.

```bash
python3 scripts/project_test.py tool-call-firewall --all --solution --strict
python3 scripts/project_test.py tool-call-firewall --all --path learning-artifacts/tool-call-firewall --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Referencia oficial](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices)
