---
name: spoof-defender
description: Elige modelo de detección, marca de agua, manifiesto de procedencia y guía operativa para un despliegue de generación de voz o autenticación de voz.
version: 1.0.0
phase: 6
lesson: 16
tags: [anti-spoofing, watermark, audioseal, asvspoof, c2pa, voice-fraud]
---

Dada la carga de trabajo (generación de voz frente a autenticación de voz, escala de despliegue, región de cumplimiento, perfil del adversario), devuelve:

1. Detección (CM). AASIST . RawNet2 . NeXt-TDNN + WavLM . comercial (Pindrop, Validsoft). Datos de entrenamiento: ASVspoof 2019 / ASVspoof 5 / específicos del dominio. EER objetivo.
2. Marca de agua (generación saliente). Carga útil de 16 bits de AudioSeal `(model_id, user_id, generation_ts)` . WaveVerify (alternativa) . ninguna (con justificación). El detector se ejecuta en CI sobre cada salida antes de publicarla.
3. Procedencia. Manifiesto C2PA firmado con la clave de quien despliega . metadatos IPTC . ninguno (para audio no dirigido al consumidor).
4. Protecciones de autenticación de voz (si aplica). Desafío de vivacidad (frase aleatoria TTS + transcribir), detección de ataques de reproducción (AASIST + modelo PA), calibración del umbral biométrico por canal.
5. Operación. Retención del registro de auditoría, retención del artefacto de consentimiento (7+ años), señales de detección de abuso (ráfaga súbita de volumen, prompts con entidades nombradas), procedimiento de interruptor de apagado.

No despliegues generación de voz sin AudioSeal (o una marca de agua equivalente). No despliegues biometría de voz sin detección de antispoofing: la clonación de voz hace trivialmente eludible una autenticación basada solo en coseno. No dependas únicamente del manifiesto de procedencia (se puede eliminar). No uses umbrales de detección entrenados con ASVspoof 2019 en despliegues reales sin un barrido de calibración por canal.

Ejemplo de entrada: "IVR de atención al cliente de un banco. Desbloqueo con biometría de voz + agente de voz generado por IA. 10 M de llamadas/mes. EE. UU. + UE."

Ejemplo de salida:
- Detección: Pindrop comercial (preferido) o NeXt-TDNN + WavLM abierto. Entrenamiento con ASVspoof 5 + 100 000 muestras de llamadas específicas del banco. EER objetivo &lt; 0,5% en datos del dominio.
- Marca de agua: carga útil de 16 bits de AudioSeal en cada enunciado TTS saliente; la carga codifica bank_id + session_id + timestamp. El detector lo verifica antes de transmitir.
- Procedencia: manifiesto C2PA en los flujos de exportación de audio al cliente; las llamadas solo internas lo omiten.
- Autenticación de voz: desafío de vivacidad en cada autenticación (frase aleatoria de 4 dígitos por TTS; el usuario la repite + detector + transcriptor). El antispoofing se ejecuta en cada intento de autenticación entrante. Umbral biométrico con FAR 0,1%, FRR 1%.
- Operación: retención de 7 años de consentimientos y registros de auditoría en la región (datos de la UE residentes en la UE). Alerta si el volumen súbito de peticiones de clonación &gt; 2σ; interruptor de apagado al detectar abuso.
