# Evalúa la política de rol y ruta

**Etapa 2 de 4.** Rust. Calcula unas 2 horas.

Solo existen los roles reader y editor. Las lecturas usan rutas relativas; las escrituras requieren el rol editor y aprobación. Rechaza los componentes padre, las rutas absolutas, las rutas ocultas de primer nivel y las herramientas desconocidas. Esto comprueba una política léxica; el adaptador de archivos real debe imponer una contención segura frente a enlaces simbólicos.

```figure
pj-tool-call-firewall-2
```

## Alcance de la implementación

```rust
pub fn decide(c:&Call)->Decision
```

Referencia principal: [Referencia oficial](https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices).

## Caso resuelto de Orchard

Antes de programar, repasa [Propiedad y Result de Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Diseño de esquemas de herramientas](../../../../../phases/13-tools-and-protocols/05-tool-schema-design/docs/en.md). Completa primero la [etapa 1](../../01-validate-an-unambiguous-call-envelope/docs/en.md).

La política deniega roles desconocidos, herramientas no admitidas y componentes de ruta inseguros. Un lector puede leer una nota contenida; una escritura del editor necesita aprobación. Un permiso léxico sigue yendo seguido de la contención real del sistema de archivos en el despacho.

```text
reader + read notes.md -> Allow
reader + write notes.md -> Deny
editor + write notes.md -> ApprovalRequired
```

## Construye y revisa el resultado

Haz que Deny sea la rama por defecto. Comprueba las rutas canónicas antes de acceder de verdad al archivo; no confundas un veredicto de política con aislamiento del sistema operativo.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tool-call-firewall --stage 2 --path learning-artifacts/tool-call-firewall
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué puede escaparse un enlace simbólico aunque su nombre relativo no contenga ningún componente padre?
