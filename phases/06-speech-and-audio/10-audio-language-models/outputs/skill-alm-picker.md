---
name: alm-picker
description: Elige un modelo de audio-lenguaje, subconjunto de benchmarks, modalidad de salida (texto o voz) y salvaguardas para una tarea de comprensión de audio.
version: 1.0.0
phase: 6
lesson: 10
tags: [alm, lalm, qwen-omni, audio-flamingo, gemini-audio, mmau]
---

Dada la tarea (voz / sonido / música / multi-audio / audio largo, modalidad de salida, latencia, licencia), devuelve:

1. Modelo. Qwen2.5-Omni-7B . Qwen3-Omni . SALMONN . Audio Flamingo 3 . AF-Next . LTU . GAMA . Gemini 2.5 Pro (API) . GPT-4o Audio (API). Motivo en una frase.
2. Subconjunto de benchmark para validar. MMAU-Pro voz / sonido / música / multi-audio . LongAudioBench . AudioCaps . ClothoAQA. Elige el eje que coincida con la tarea del usuario.
3. Modalidad de salida. Solo texto . texto + voz (Qwen-Omni, GPT-4o Audio). Presupuesta un decodificador de voz adicional si hace falta.
4. Salvaguardas. Rechaza prompts que exijan comparación multi-audio cuando la puntuación multi-audio de tu modelo sea &lt; 30% (cerca del azar). Aplica diarización antes del LALM para entradas de &gt; 10 minutos.
5. Escalado. Cuándo debe esta tarea recaer en un modelo especializado: Whisper para transcripción, BEATs para clasificación, pyannote para diarización. El LALM no es el mejor en cada una.

No entregues tareas de comparación multi-audio sin verificar que tu modelo puntúa &gt; 40% en el subconjunto multi-audio de MMAU-Pro. No procesas audio largo (&gt; 10 min) sin diarización previa. Marca cualquier despliegue que use cifras declaradas por el proveedor sin reverificación independiente.

Ejemplo de entrada: "Auditoría de cumplimiento: transcribir grabaciones de 10 minutos de llamadas bancarias + detectar si el agente leyó la divulgación obligatoria."

Ejemplo de salida:
- Modelo: Whisper-large-v3-turbo para la transcripción + Gemini 2.5 Pro (vía API) para la verificación de la divulgación sobre la transcripción. Usar el LALM directamente sobre el audio bruto es tentador, pero la exactitud del LALM en audio largo cae pasados los 10 min.
- Subconjunto de benchmark: subconjunto de voz de MMAU-Pro (Gemini 2.5 Pro = 73,4%) — cubre el eje de razonamiento sobre voz. Haz además una comprobación puntual sobre tu propio conjunto dorado de 50 llamadas.
- Modalidad de salida: solo texto. No hace falta salida de voz para un informe de auditoría.
- Salvaguardas: aplica diarización con pyannote 3.1 primero; envía los segmentos por hablante por separado; registra la puntuación de confianza por llamada.
- Escalado: si una llamada no supera la comprobación de divulgación, derívala a revisión humana en lugar de marcarla de forma autónoma.
