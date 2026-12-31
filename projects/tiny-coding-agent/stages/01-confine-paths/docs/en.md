# Confina las herramientas de archivo a un espacio de trabajo

**Etapa 1 de 4.** Python. Planifica unas 2 horas.

Una herramienta de archivos de un agente debe interpretar las rutas relativas al espacio de trabajo y después resolver los enlaces simbólicos antes de comprobar la contención. Los prefijos de cadena no bastan: `/tmp/work-other` empieza con `/tmp/work` pero es un directorio distinto.

Esto protege las rutas de la herramienta de archivos en un espacio de trabajo local confiable de enseñanza. No aísla las pruebas de Python, no evita una carrera concurrente de enlaces simbólicos ni aísla código hostil. En este proyecto solo ejecuta fixtures confiables.

```figure
pj-tiny-coding-agent-1
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/subprocess.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [El bucle del agente](../../../../../phases/14-agent-engineering/01-the-agent-loop/docs/en.md).

La reparación del cesto de Orchard se ejecuta en una copia desechable de un espacio de trabajo Python confiable. Resuelve cada archivo solicitado bajo esa raíz antes de abrirlo. Una ruta puede parecer local mientras un enlace simbólico la redirige fuera del espacio de trabajo.

```text
basket.py -> contained existing file
../basket.py -> reject
symlink to external file -> reject
```

## Construye e inspecciona

Compara componentes de ruta resueltos, no prefijos de cadena. Quien llama elige el espacio de trabajo; una respuesta de modelo no debe elegir una raíz nueva.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py tiny-coding-agent --init learning-artifacts/tiny-coding-agent
python3 scripts/project_test.py tiny-coding-agent --stage 1 --path learning-artifacts/tiny-coding-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué copiar un repositorio confiable no convierte sus pruebas en código aislado?
