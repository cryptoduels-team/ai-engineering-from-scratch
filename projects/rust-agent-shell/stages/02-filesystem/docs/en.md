# Confina las herramientas de archivo a una raíz acotada

**Etapa 2 de 4.** Rust. Calcula unas 2 horas.

Canonicaliza la raíz del espacio de trabajo y los objetivos solicitados, rechaza las rutas absolutas y las que atraviesan el directorio padre, y verifica que los enlaces simbólicos permanezcan dentro de la raíz. Limita las lecturas de texto a 16 KiB, los resultados de directorio a 100 entradas y las búsquedas a 50 líneas coincidentes. Son restricciones de la aplicación para un espacio de trabajo local de confianza; reemplazar enlaces simbólicos de forma concurrente y hostil exige primitivas del sistema operativo o aislamiento más fuertes.

```figure
pj-rust-agent-shell-2
```

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 1](../../01-grammar/docs/en.md).

Resuelve release.md bajo la raíz del espacio de trabajo antes de leerlo. Una ruta léxica puede parecer inofensiva mientras un enlace simbólico apunta a un archivo fuera del espacio de trabajo. El resultado es una contención a nivel de aplicación, no una caja de arena de proceso.

```text
workspace=/work/orchard
release.md -> /work/orchard/release.md -> allowed
link.md -> /outside/credentials -> rejected
```

## Construye y revisa el resultado

Canonicaliza la raíz y el objetivo, y después compara los componentes de la ruta. Acota los bytes leídos igual que la longitud de los metadatos iniciales.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py rust-agent-shell --stage 2 --path learning-artifacts/rust-agent-shell
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué carrera permanece si otro proceso reemplaza una ruta después de la canonicalización?
