# Mide la actividad sin afirmar que detectas voz

> A 1000 Hz, cuarenta muestras de amplitud 0.5, veinte muestras en silencio y cuarenta muestras activas se fusionan en [0,100] cuando gap_ms es 40. El intervalo fusionado dura 100 ms. Una ráfaga aislada de 20 ms se descarta cuando min_ms es 40.

**Tipo:** Construcción
**Etapa:** 2 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Calcula la energía cuadrática media (root-mean-square) de cada frame. Marca los frames que superan el umbral, fusiona los intervalos activos vecinos separados por un hueco lo bastante corto y descarta los intervalos más cortos que el mínimo. Devuelve intervalos de muestras semiabiertos para que el corte y las marcas de tiempo compartan un mismo sistema de coordenadas.

```figure
pj-voice-note-transcriber-pipeline-2
```

## Resuelve el ejemplo

A 1000 Hz, cuarenta muestras de amplitud 0.5, veinte muestras en silencio y cuarenta muestras activas se fusionan en [0,100] cuando gap_ms es 40. El intervalo fusionado dura 100 ms. Una ráfaga aislada de 20 ms se descarta cuando min_ms es 40.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `activity(samples, rate, frame_ms=20, threshold=0.02, min_ms=40, gap_ms=40) in activity.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

Rechaza muestras o parámetros no finitos y cotas negativas inválidas. La energía acústica no identifica palabras, idioma ni hablantes: un ventilador puede pasar y un habla bajita puede fallar. La CLI envía el clip completo por defecto; --segment opta explícitamente por esta división con pérdida basada en energía.

## Pistas

Dibuja los índices de los frames activos antes de fusionar. Separa la condición de hueco del filtro de duración mínima. Prueba un umbral justo por encima y justo por debajo del RMS de un frame y explica cómo cambia la salida.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-note-transcriber-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --stage 2 --path my-voice-note-transcriber-pipeline --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Qué información se pierde al eliminar las regiones silenciosas? ¿Cómo evaluarías este detector en tus propias condiciones de grabación?

El proyecto completo produce audio.wav, captions.vtt, transcript.json y una página HTML con reproducción incrustada y botones para saltar a cada cue.

```bash
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/wave.html). La implementación, las decisiones de política y los ejemplos son originales.
