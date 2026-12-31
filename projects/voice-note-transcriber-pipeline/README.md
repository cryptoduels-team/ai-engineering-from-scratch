# Pipeline de transcripción de notas de voz

Convierte un WAV seleccionado en una transcripción, subtítulos WebVTT y una página de revisión de audio. Construyes decodificación PCM, detección de actividad acústica, un adaptador real de reconocimiento HTTP y exportaciones portables con hashes del audio.

Python 3.10 o posterior. El núcleo requerido usa la biblioteca estándar. Aprende primero bytes y gestores de contexto, después frecuencia de muestreo, canales y un llamable de proveedor inyectado.

```bash
python3 scripts/project_test.py voice-note-transcriber-pipeline --init my-voice-pipeline
python3 scripts/project_test.py voice-note-transcriber-pipeline --stage 1 --path my-voice-pipeline --strict
python3 scripts/project_test.py voice-note-transcriber-pipeline --all --solution --strict
cd projects/voice-note-transcriber-pipeline/solution
python3 pipeline.py --input fixtures/repair-note.wav --transcript-file fixtures/reference.json --out voice-output
```

Abre voice-output/index.html para reproducir el audio integrado y saltar a una señal. El directorio también contiene audio.wav, captions.vtt y transcript.json. Conserva el VTT junto a la página para su enlace de descarga.

La nota de reparación original se sintetizó localmente con la voz genérica del sistema operativo. Su transcripción acompañante es texto de autor suministrado, vinculado al SHA256 del WAV. La demostración sin conexión comprueba el pipeline con ese fixture de habla; no realiza ni afirma reconocimiento de voz.

## Transcribe tu propio audio

Usa un endpoint explícito de audio/transcriptions compatible con OpenAI que acepte los campos multipart file y model:

```bash
python3 pipeline.py --input YOUR_NOTE.wav --endpoint http://127.0.0.1:8080/v1/audio/transcriptions --model YOUR_MODEL --out voice-output
```

El audio seleccionado se sube solo en modo endpoint. TRANSCRIPTION_API_KEY suministra la autenticación si tu endpoint la requiere. Los reconocedores remotos requieren HTTPS; HTTP se acepta solo para localhost y direcciones IP de loopback explícitas. Se rechazan las credenciales en la URL y las redirecciones. El adaptador envía bytes WAV reales, comprueba el texto de la respuesta, acota el tiempo de solicitud y el tamaño de la respuesta, y propaga los fallos que no son de tiempo de espera. Las pruebas inspeccionan su solicitud multipart con respuestas controladas; no miden la precisión de un reconocedor en vivo.

El núcleo acepta WAV PCM mono de 16 bits con signo, hasta 20 MB mediante la CLI. Si ya usas FFmpeg, convierte explícitamente una grabación de teléfono antes de ejecutarlo:

```bash
ffmpeg -i YOUR_NOTE.m4a -ac 1 -ar 16000 -c:a pcm_s16le YOUR_NOTE.wav
```

FFmpeg es opcional y este proyecto no lo instala. El reconocimiento de todo el clip es el comportamiento predeterminado. --segment opta por la división de actividad basada en RMS, que puede omitir habla tenue o incluir ruido de fondo fuerte. Estas marcas de tiempo describen los segmentos seleccionados, no alineaciones palabra por palabra.

## Revisa y corrige

Edita los campos de texto de un transcript.json exportado conservando su hash de audio, y después vuelve a renderizar sin contactar un reconocedor:

```bash
python3 pipeline.py --input YOUR_NOTE.wav --review-file EDITED_TRANSCRIPT.json --out corrected-output
```

Las señales finitas y ordenadas deben permanecer dentro de la duración del audio. Las codificaciones no admitidas, los tramos superpuestos, el texto vacío y un hash de audio no coincidente fallan de forma visible.

1. [Decodifica el reloj del audio](stages/01-pcm/docs/en.md)
2. [Mide la actividad acústica](stages/02-activity/docs/en.md)
3. [Envía el WAV a través de un reconocedor](stages/03-transcribe/docs/en.md)
4. [Exporta y revisa los subtítulos](stages/04-captions/docs/en.md)

[API WAV de Python](https://docs.python.org/3/library/wave.html) y [especificación WebVTT](https://www.w3.org/TR/webvtt1/). Las implementaciones, la oración hablada y las pruebas son originales.
