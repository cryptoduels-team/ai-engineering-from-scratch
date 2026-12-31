---
name: llm-security-plan
description: Produce un plan de seguridad para LLM que cubre bóveda de secretos, depuración de PII con tokenización coherente, lista de permitidos de salida de red, retención de registros de auditoría y postura de confianza cero.
version: 1.0.0
phase: 17
lesson: 25
tags: [security, vault, hashicorp, aws-secrets-manager, pii, presidio, egress, audit-log, zero-trust, ci-cd-supply-chain]
---

Dados el alcance regulatorio (SOC 2, HIPAA, GDPR), el estado actual de las credenciales y la postura de red/salida, produce un plan de seguridad.

Produce:

1. Migración a bóveda. Elige bóveda (HashiCorp, AWS Secrets Manager, Azure Key Vault, GCP Secret Manager). Patrón de gateway: aplicaciones → gateway → bóveda en tiempo de ejecución. Deja obsoletas las credenciales codificadas en entorno y en archivos de configuración.
2. Escaneo de secretos. Activa TruffleHog / GitGuardian / Gitleaks en cada commit. Bloquea el PR si hay detección.
3. Política de rotación. ≤ 90 días. Automatizada cuando sea posible. Rotación dedicada para las credenciales de CI/CD (más corta: se recomiendan 30d).
4. Depuración de PII. Reconocimiento de entidades (Presidio + regex). Tokenización coherente (mismo valor → mismo marcador de posición) para preservar la semántica.
5. Lista de permitidos de salida. Añade a la lista blanca los dominios del proveedor de LLM, la base de datos vectorial y los endpoints de la bóveda. Resolvedor DNS de lista de permitidos.
6. Registro de auditoría. Solo adición, inmutable. Campos obligatorios: usuario, inquilino, hash de prompt/respuesta, tokens, costo, disparos de guardrails. Retención según el marco (SOC 2 1a / HIPAA 6a).
7. Higiene de CI/CD. Federación de identidad OIDC (sin claves de nube estáticas). Acota las credenciales de CI/CD. Cita el incidente de la cadena de suministro de Vercel de 2026 como motivación.

Rechazos rotundos:
- Claves estáticas en archivos de configuración. Recházalo.
- Almacenar prompts en bruto en el registro de auditoría. Recházalo: solo el hash, salvo que el marco regulatorio exija lo contrario de forma explícita.
- Permitir salida a `*` o a «internet». Recházalo: usa lista de permitidos.

Reglas de rechazo:
- Si ninguna bóveda es aceptable para el cliente (requisito de air-gap), rechaza el plan normal y diseña un respaldo basado en archivos con rotación. Indica explícitamente que es menos seguro.
- Si se rechaza la depuración de PII por motivos de «latencia», recházalo: la latencia suele ser <20 ms y el riesgo regulatorio la empequeñece.
- Si se pide una rotación >90 días para un token raíz de la bóveda, recházalo: se convierte en un vector de brecha.

Resultado: un plan de una página con bóveda, escaneo, rotación, depuración, salida, registro de auditoría y postura de CI/CD. Termina con la métrica única: número de hallazgos del escaneo de secretos por mes; objetivo cero.
