# Providers y modelos

> Cada id de provider que conoce docker-agent 1.149.0, la credencial que lee, la forma de referencia `provider/model`, el orden de endpoints de DMR, la regla de `auto` y las claves que afinan un modelo.

`docker-agent doctor` imprimió 20 providers con sus variables de credencial en la máquina de la captura, todas `not set` ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/probes/docker-agent-doctor.txt)). Las docs nombran 31 ids, y la descripción de `provider` en el esquema lista los aliases integrados {{schema ProviderConfig}}. La tabla de abajo es la unión, en el orden del output del doctor y luego el de las docs. El doctor imprime ids canónicos como `fireworks-ai`, y los ids heredados siguen aceptados como aliases ([el conflicto C58](#s-ref-sources-and-the-conflicts-register)).

## Los ids de provider

| Id de provider | Id heredado | Credencial |
| --- | --- | --- |
| `anthropic` | ninguno | `ANTHROPIC_API_KEY`, o `auth.type: workload_identity_federation` |
| `openai` | ninguno | `OPENAI_API_KEY` |
| `chatgpt` | ninguno | ninguno. Un inicio de sesión de navegador a través de `docker agent setup`, mostrado como `CHATGPT_OAUTH_TOKEN` |
| `github-copilot` | ninguno | `GITHUB_TOKEN` o `GH_TOKEN`, un PAT con el scope `copilot` |
| `google` | ninguno | `GOOGLE_API_KEY` o `GEMINI_API_KEY`. Vertex AI usa `GOOGLE_GENAI_USE_VERTEXAI`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION` |
| `mistral` | ninguno | `MISTRAL_API_KEY` |
| `openrouter` | ninguno | `OPENROUTER_API_KEY` |
| `baseten` | ninguno | `BASETEN_API_KEY` |
| `ovhcloud` | ninguno | `OVH_AI_ENDPOINTS_ACCESS_TOKEN` |
| `groq` | ninguno | `GROQ_API_KEY` |
| `fireworks-ai` | `fireworks` | `FIREWORKS_API_KEY` |
| `deepseek` | ninguno | `DEEPSEEK_API_KEY` |
| `cerebras` | ninguno | `CEREBRAS_API_KEY` |
| `togetherai` | `together` | `TOGETHER_API_KEY` |
| `huggingface` | ninguno | `HF_TOKEN` |
| `moonshotai` | `moonshot` | `MOONSHOT_API_KEY` |
| `vercel` | ninguno | `AI_GATEWAY_API_KEY` |
| `amazon-bedrock` | ninguno | `AWS_BEARER_TOKEN_BEDROCK`, o la cadena de credenciales de AWS, que el doctor cuenta como tres variables más |
| `opencode` | `opencode-zen` | `OPENCODE_API_KEY` |
| `opencode-go` | ninguno | `OPENCODE_API_KEY` |
| `dmr` | ninguno | ninguno. Un Docker Model Runner local |
| `ollama` | ninguno | ninguno. Un `base_url` opcional |
| `xai` | ninguno | `XAI_API_KEY` |
| `nebius` | ninguno | `NEBIUS_API_KEY` |
| `nvidia` | ninguno | `NVIDIA_API_KEY` |
| `minimax` | ninguno | `MINIMAX_API_KEY` |
| `cloudflare-workers-ai` | ninguno | `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` |
| `cloudflare-ai-gateway` | ninguno | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_GATEWAY_ID` |
| `requesty` | ninguno | `REQUESTY_API_KEY` |
| `azure` | ninguno | `AZURE_API_KEY` y un `base_url` |
| un nombre bajo `providers` | ninguno | la variable en `token_key` |

El doctor lista once ids que las tablas de las docs no cuentan como providers, y las docs listan diez que el doctor no imprimió. Una credencial también puede venir de `~/.config/cagent/.env`, de un comando `credential_helper` en la config de usuario, de Docker Desktop o de una referencia `op://` de 1Password {{docs-agent Secrets}}.

## La referencia de modelo

| Forma | Ejemplo | Significado | Fuente |
|---|---|---|---|
| `provider/model` | `dmr/ai/qwen3`, `anthropic/claude-sonnet-4-5` | Un modelo inline en un provider conocido | {{docs-agent Models}} |
| un nombre de `models` | `model: local` | Un modelo con nombre con sus propias claves | {{docs-agent Models}} |
| `name/model` | `my_gateway/gpt-4o` | Un modelo en un provider definido bajo `providers` | {{docs-agent Provider Definitions}} |
| `a,b` | `anthropic/claude-sonnet-4-5,openai/gpt-5` | Un alloy. El runtime alterna entre los modelos en una conversación | {{docs-agent Models}} |
| `auto` | `model: auto` | El primer provider en la nube con una credencial, o si no un modelo DMR ya traído | {{docs-agent Set up a model}} |
| `first_available: [...]` | una lista de referencias | El primer candidato cuyas credenciales están configuradas, resuelto en tiempo de carga | {{docs-agent Models}} |
| `--model [agent=]provider/model` | `--model root=dmr/ai/qwen3` | Un override de CLI, repetible por agente | {{help-agent docker-agent run}} |

## La regla de auto

`auto` elige el primer provider en la nube con una credencial configurada y luego un modelo de Docker Model Runner traído localmente {{docs-agent Set up a model}}. Del lado de DMR prefiere el modelo nombrado en `model:` cuando ese modelo ya está traído. Si no, toma el primer modelo no-embedding disponible, en lugar de pedir traer `ai/qwen3:latest` {{docs-agent Docker Model Runner}}. Nunca elige un provider definido bajo `providers` {{docs-agent Provider Definitions}}. `DOCKER_AGENT_DEFAULT_MODEL` fija el modelo usado cuando no se da ninguno {{docs-agent User settings}}. En la máquina de la captura, sin credencial y con el runner inalcanzable, el doctor imprimió igual `auto -> dmr/ai/qwen3:latest` y reportó un problema ([nuestro registro de fuente](manuals/docker-sandboxes-101/research/sources/probes/docker-agent-doctor.txt)).

## El endpoint de DMR

| Paso | Endpoint |
| --- | --- |
| 1 | `base_url` en el modelo o el provider, cuando está fijado |
| 2 | el endpoint que reporta el plugin `docker model`. El doctor ejecuta `docker model status --json` a través del contexto de Desktop |
| 3 | el defecto `http://127.0.0.1:12434/engines/llama.cpp/v1` cuando no se encuentra el plugin |
| en un contenedor | `http://model-runner.docker.internal/engines/v1`, con `unload_api: /engines/_unload` en el provider |
| unload | el `base_url` con el `/v1` final reemplazado por `_unload`, llamado por el builtin `unload` en `on_agent_switch` |

El runner no necesita API key, y la API no está autenticada ([el conflicto C84](#s-ref-sources-and-the-conflicts-register)). Las docs afirman solo que la URL por defecto se usa cuando no se encuentra el plugin. El orden de arriba pone ese defecto tercero, después de `base_url` y el plugin, como lee el archivo de investigación.

## El gateway de modelos

`--models-gateway` y `DOCKER_AGENT_MODELS_GATEWAY` enrutan tráfico de modelo por una sola dirección, y `bypass_models_gateway: true` o un `base_url` personalizado envía un modelo directamente a su provider {{docs-agent Model Configuration}}. `docker agent models` pregunta primero `/v1/models` al gateway y usa los providers con credenciales cuando el gateway no responde nada utilizable {{docs-agent features/cli}}. El gateway de Docker necesita un token de Docker. Desktop reparte uno que dura 15 minutos. Cuando Desktop no tiene ninguno, docker-agent intercambia el access token de `docker login` por uno nuevo por HTTPS {{docs-agent Secrets}}. El intercambio se cachea bajo el directorio de caché, `DOCKER_AGENT_NO_TOKEN_EXCHANGE=1` lo apaga, y `docker agent debug auth` muestra el token en uso.

## Claves que afinan un modelo

| Clave | Aplica a | Valores | Fuente |
|---|---|---|---|
| `temperature`, `top_p`, `frequency_penalty`, `presence_penalty` | todo provider | parámetros de muestreo, enviados por petición | {{schema ModelConfig}} |
| `max_tokens` | todo provider | tokens de salida por respuesta, no la ventana de contexto | {{schema ModelConfig}} |
| `thinking_budget` | OpenAI | `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. `xhigh` necesita gpt-5.2 o posterior, `none` y `max` necesitan gpt-5.6 o posterior | {{schema ModelConfig}} |
| `thinking_budget` | Anthropic | un entero de 1024 a 32768, `adaptive`, `adaptive/<effort>` o un nivel de esfuerzo | {{schema ModelConfig}} |
| `thinking_budget` | Amazon Bedrock con Claude | un entero, o `low`, `medium`, `high` | {{schema ModelConfig}} |
| `thinking_budget` | Gemini 2.5 | un entero, `-1` dinámico, `0` apagado, 24576 como máximo | {{schema ModelConfig}} |
| `thinking_budget` | Gemini 3 | `minimal` solo en Flash, `low`, `medium`, `high` | {{schema ModelConfig}} |
| `thinking_budget` | DMR en llama.cpp | enviado como `llamacpp.reasoning-budget` a través de `_configure`. En vLLM como `thinking_token_budget` por petición. Ignorado en MLX y SGLang | {{docs-agent Docker Model Runner}} |
| `task_budget` | Anthropic | un entero o `{type: tokens, total: N}`, enviado como `output_config.task_budget` | {{schema ModelConfig}} |
| `provider_opts.context_size` | DMR | la ventana de contexto, enviada a través de `_configure`. `max_tokens` nunca es la ventana | {{docs-agent Docker Model Runner}} |
| `provider_opts.runtime_flags`, `raw_runtime_flags` | DMR | flags para el runtime de inferencia, como una lista o una cadena. Exclusivas entre sí | {{docs-agent Docker Model Runner}} |
| `provider_opts.keep_alive` | DMR | una Go duration, `0` descarga al instante, `-1` nunca descarga | {{docs-agent Docker Model Runner}} |
| `provider_opts.mode` | DMR | `completion`, `embedding`, `reranking`, `image-generation` | {{docs-agent Docker Model Runner}} |
| `provider_opts.speculative_draft_model`, `speculative_num_tokens`, `speculative_acceptance_rate` | DMR | decodificación especulativa con un modelo draft | {{docs-agent Docker Model Runner}} |
| `provider_opts.gpu_memory_utilization`, `hf_overrides` | DMR en vLLM | ajustes de engine enviados a través de `_configure` | {{docs-agent Docker Model Runner}} |
| `provider_opts.supports_images`, `supports_pdf` | DMR | declara tipos de adjunto, porque los modelos DMR no están en el catálogo models.dev | {{schema ModelConfig}} |
| `provider_opts.http_headers` | providers compatibles con OpenAI | headers en cada petición, como el id de integración de Copilot | {{schema ModelConfig}} |
| `fallback.models`, `retries` (`2`), `cooldown` (`1m`) | todo provider | modelos probados tras un fallo, con backoff | {{schema FallbackConfig}} |
| `capabilities`, `output_capabilities`, `cost` | todo provider | flags de adjunto, output de imagen y precios USD que sobrescriben el catálogo | {{schema ModelConfig}} |
| `title_model`, `compaction_model`, `compaction_threshold` (`0.9`) | todo provider | modelos más baratos para títulos y resúmenes, y el punto de compactación | {{schema ModelConfig}} |
| defectos de `providers.<name>` | todo provider | `temperature`, `max_tokens`, `thinking_budget`, `task_budget` y los demás defectos que hereda un modelo | {{docs-agent Provider Definitions}} |

Las docs dan un esfuerzo de razonamiento por defecto por provider {{docs-agent Models}}. Es `medium` en los modelos OpenAI de razonamiento permanente, apagado en Anthropic, `-1` en Gemini 2.5 y dependiente del modelo en Gemini 3.

Sources: research/sources/probes/docker-agent-doctor.txt, docker-agent-models-list.txt; research/sources/agent-schema.json (`ModelConfig`, `ProviderConfig`, `FallbackConfig`); research/sources/docs-docker-agent.md (pages concepts/models, configuration/models, providers/overview, providers/custom, providers/dmr, getting-started/set-up-a-model, guides/secrets, configuration/user-settings, features/cli); research/sources/help-docker-agent.md (`run`, `models`, `doctor`); /Users/rohitghumare/.cache/aiefs-manuals-wip/docker-research/03-stack.md note 14; research/conflicts-register.md rows C58, C84