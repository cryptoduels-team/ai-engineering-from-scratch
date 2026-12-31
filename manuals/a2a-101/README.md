# A2A 101

El protocolo Agent2Agent en v1.0.1, desde su propósito hasta cada petición y cada respuesta. La edición web está en [aiengineeringfromscratch.com/manual-a2a-101.html](https://aiengineeringfromscratch.com/manual-a2a-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-a2a-101.pdf`.

## Qué contiene

- 28 secciones en 7 partes: el protocolo en una página, AgentCard, el modelo de datos, las operaciones, los bindings, seguridad y extensiones, e implementar A2A. Siete secciones de referencia a continuación.
- 31 figuras, dibujadas con el kit de figuras a partir de los archivos de captura. Se animan en la web y quedan quietas en impresión.
- Un kit de captura en `capture/`: tres agentes y un planificador, en Python sin dependencias. Cada listado del manual proviene de un archivo en `capture/out/`.
- Un registro de 40 conflictos entre la especificación, el proto, la documentación y el SDK de referencia, con el estado de cada uno río arriba, más 20 discrepancias adicionales encontradas al escribir.
- Una comparación de 14 comportamientos entre los SDK de Python, JavaScript, Java, Go, .NET y Rust, y una ejecución del kit de pruebas oficial contra el kit de captura.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/` | el kit, y su salida grabada en `capture/out/` |
| `research/sources/` | la especificación, el proto y las páginas de documentación incluidas en v1.0.1, con su licencia |
| `research/*.md` | los informes de hechos y las notas de investigación que citan las secciones |

## Ejecutar el kit

```bash
cd manuals/a2a-101
python3 capture/run.py --check
```

La comprobación inicia los tres agentes en los puertos 41241 a 41243, reproduce cada intercambio grabado e informa si cada archivo en `capture/out/` sigue coincidiendo. Ejecuta `python3 capture/run.py` para grabar los archivos de nuevo. `capture/README.md` explica cada agente y en qué se diferencia el kit del SDK de referencia.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/a2a-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual a2a-101
```

La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
