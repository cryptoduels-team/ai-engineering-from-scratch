# Decodifica el reloj del audio antes de procesarlo

> Las muestras enteras 0, 16384 y -16384 se convierten en 0, 0.5 y -0.5. Un índice de muestra de 800 a 16000 Hz equivale a 0.05 segundos. Interpretar el mismo índice a 8000 Hz duplicaría la marca de tiempo sin cambiar un solo byte.

**Tipo:** Construcción
**Etapa:** 1 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Lee la cabecera WAV antes de interpretar los bytes. El núcleo acepta PCM mono con signo de 16 bits sin comprimir y normaliza las muestras dividiéndolas por 32768. Conserva la tasa de muestreo real: toda marca de tiempo posterior es un índice de muestra dividido por esa tasa. La entrada estéreo o comprimida no admitida debe fallar de forma visible.

```figure
pj-voice-note-transcriber-pipeline-1
```

## Resuelve el ejemplo

Las muestras enteras 0, 16384 y -16384 se convierten en 0, 0.5 y -0.5. Un índice de muestra de 800 a 16000 Hz equivale a 0.05 segundos. Interpretar el mismo índice a 8000 Hz duplicaría la marca de tiempo sin cambiar un solo byte.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `decode_wav(data), encode_wav(samples, rate=16000) in pcm.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

La fixture original repair-note.wav es una frase hablada de 5,685 segundos sintetizada localmente con la voz del sistema operativo. Su reference.json acompañante contiene texto proporcionado por el autor y un hash del WAV original. Es una fixture de habla, no una prueba de que el proyecto reconozca voz. No hace falta la herramienta de generación para ejecutar la fixture versionada.

## Pistas

Comprueba los canales, el ancho de muestra y el tipo de compresión antes de desempaquetar. Verifica que el número de bytes sea igual al número de frames declarado multiplicado por dos. Prueba muestras negativas y la saturación en el mayor valor positivo con signo.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-note-transcriber-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --stage 1 --path my-voice-note-transcriber-pipeline --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Por qué pueden dar subtítulos incorrectos unas muestras válidas si se adivina la tasa de muestreo? ¿Qué conversión debería hacerse antes de procesar una nota de voz de teléfono?

El proyecto completo produce audio.wav, captions.vtt, transcript.json y una página HTML con reproducción incrustada y botones para saltar a cada cue.

```bash
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/wave.html). La implementación, las decisiones de política y los ejemplos son originales.
