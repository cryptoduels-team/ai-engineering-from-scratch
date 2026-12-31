# Escritorio de organización de descargas

Ayuda a alguien a organizar sus descargas locales combinando metadatos de archivo, hashes de contenido y una puntuación de categoría explicable. Genera propuestas de destino sin colisiones y grupos de duplicados, y después exporta un escritorio de revisión en HTML y un plan de movimiento JSON que otro gestor de archivos puede consumir.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para conocer los contratos exactos de entrada, salida y errores.

## Construye tu versión

```bash
python3 scripts/project_test.py download-folder-sort-desk --init learning-artifacts/download-folder-sort-desk
python3 scripts/project_test.py download-folder-sort-desk --stage 1 --path learning-artifacts/download-folder-sort-desk --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py download-folder-sort-desk --all --path learning-artifacts/download-folder-sort-desk --strict
cd learning-artifacts/download-folder-sort-desk
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py download-folder-sort-desk --all --solution --strict
cd projects/download-folder-sort-desk/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

La entrada JSON contiene la carpeta relativa al archivo JSON y cadenas opcionales de destinos ocupados. Salidas: moves.json, duplicates.json, review.html. Descarga y edita decisions.json con la huella retenida y un arreglo `approved` de rutas fuente; después vuelve a ejecutar con `--decisions decisions.json`. Un gestor de archivos importa `review_plan(folder, json.load(open("moves.json")), decisions)` y ejecuta solo sus movimientos aprobados tras comprobar la disponibilidad del destino.

## Ejemplo resuelto y límites

handout.txt y duplicate.txt contienen los mismos bytes. Sus nombres de archivo difieren mientras sus valores SHA-256 coinciden.

En este proyecto no se mueve ningún archivo. Los gestores de archivos deben reservar los destinos y volver a comprobar la identidad justo antes de mover; esta puerta de planificación no es una transacción ni un sandbox del sistema operativo.

## Etapas

1. [Inventaría archivos y calcula identidades de contenido](stages/01-inventory/docs/en.md)
2. [Puntúa categorías a partir de características visibles del archivo](stages/02-score/docs/en.md)
3. [Planifica destinos y saca a la luz conflictos de nombres](stages/03-destinations/docs/en.md)
4. [Exporta un plan de archivo revisado para un gestor de archivos](stages/04-review/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)
