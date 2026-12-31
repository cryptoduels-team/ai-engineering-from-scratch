# Agent Substrate 101

Agent Substrate v1.0.0 sobre Kubernetes, desde el primer actor hasta un clúster que puedes dimensionar, actualizar y depurar. Cada decisión tiene una respuesta medida. La documentación te dice qué hace cada objeto y cada bandera. Este manual te dice qué pasó cuando lo ejecutamos, lo rompimos y lo recuperamos. La edición web está en [aiengineeringfromscratch.com/manual-agent-substrate-101.html](https://aiengineeringfromscratch.com/manual-agent-substrate-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-agent-substrate-101.pdf`.

## Qué contiene

- 40 secciones en 9 partes, y luego diez secciones de referencia. La parte 1 pone todo el sistema en una página. Las partes 2 a 6 cubren la instalación, los actores, los workers y la capacidad, la identidad y el acceso, y la red. La parte 7 conecta kagent 1.0, agentgateway v1.7.0 y Agent Executor. La parte 8 cubre operación, fallos y actualización. La parte 9 construye cuatro agentes que puedes ejecutar.
- Cada número medido nombra su máquina y el número de ejecuciones. Las páginas que esta edición todavía no mide lo dicen, y la sección 8.5 enumera las ejecuciones que vienen en la próxima edición.
- 75 figuras y una lámina de portada, dibujadas con el kit de figuras. Los gráficos leen los archivos de resumen, y la mayoría muestra cada ejecución, no solo una mediana.
- 177 listados. Cada uno se corta de un archivo grabado o del código en el tag fijado, y la auditoría lo comprueba línea por línea.
- La sección 1.1 pone cada afirmación destacada del sitio del proyecto junto al resultado que medimos.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes, la lámina de portada |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/lab/` | 24 experimentos grabados, de `A-quickstart` a `Z-bursts`. Cada uno guarda sus scripts, su salida cruda y un README que nombra las filas que no deben usarse |
| `capture/lab/summary/` | 38 archivos de resumen que leen las tablas y los gráficos |
| `capture/lab/REDACTIONS.txt` | cada archivo que se cortó, acortó o limpió antes de confirmarse, y por qué |
| `capture/run.py` | reconstruye los resúmenes a partir de las grabaciones y los comprueba, sin red |
| `capture/demos/` | cuatro demos con sus ejecuciones grabadas: un suspensor por inactividad, un agente con estado, un sandbox de herramientas y un simulacro de fallos |
| `research/brief.md` | el informe de investigación con el que se escribió el manual |

## El pin

| Elemento | Valor |
|---|---|
| Agent Substrate | v1.0.0, commit `b34fbee742906494b5eb4f1f36987176bf8770a4`, publicado el 2026-11-05 |
| kagent | v1.0.0 |
| agentgateway | v1.7.0 |
| Agent Executor | commit `a72b8ca4`, y release v0.3.1 para una comparación |
| Verificado | 2026-11-12 a 2026-11-13 |

## Las máquinas de grabación

| Nombre en el manual | Máquina |
|---|---|
| la invitada de servidor x86 | una invitada KVM con 24 vCPU y 47 GB, con KVM anidado |
| una segunda invitada de servidor x86 | una invitada KVM con 16 vCPU y 23 GB, o una con 16 vCPU y 31 GB. El manual nombra cada una por su memoria |
| la Mac | una laptop Apple silicon bajo Docker Desktop, con las imágenes de release arm64 |

Los clústeres son clústeres kind de uno a tres nodos. Las ejecuciones de kagent y de Agent Executor usaron un modelo abierto pequeño en CPU, de 1 a 2 GB, a 7 a 14 tokens por segundo. No se usó GPU. `capture/README.md` asigna cada experimento a su máquina. No compares un número de una máquina con un número de otra.

## Cómo leerlo

Empieza por la apertura, "Cómo leer este manual". Instala Agent Substrate a partir de las imágenes de release y activa un actor. Lee la parte 1 una vez y por completo. Después, ve a la página que responde tu pregunta. Cuando algo se rompe, empieza por la tabla de síntomas de la sección 8.3.

## Ejecutar las grabaciones de nuevo

Las grabaciones necesitan un clúster de Kubernetes, así que no pueden correr en CI. Los scripts de cada experimento están en su carpeta bajo `capture/lab/`, y `capture/README.md` enumera las máquinas, las versiones y el método. Cada uno de los cuatro demos en `capture/demos/` tiene un README y un `run.sh`.

Los resúmenes se reconstruyen sin conexión:

```bash
cd manuals/agent-substrate-101
python3 capture/run.py --check
```

La comprobación reconstruye cada resumen en una carpeta temporal y lo compara con el archivo confirmado. Imprime una línea `skipped:` para las grabaciones, porque no inicia un clúster.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/agent-substrate-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual agent-substrate-101
```

La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
