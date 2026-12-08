# Corre vLLM en Kubernetes

> Una capa por encima de vLLM agrega enrutamiento y escalado, y la eliges por las funciones que necesitas.

Tienes que correr muchos servidores vLLM en un cluster. Al terminar esta sección puedes elegir la capa que corre vLLM en Kubernetes.

## Empieza con lo que te da un Deployment

La documentación de vLLM muestra una configuración de Kubernetes sencilla. Tiene un volumen para los pesos, un secret para el token de Hugging Face, un Deployment que corre `vllm serve`, y un Service. Un chart Helm pequeño en el repositorio de vLLM empaqueta las mismas piezas. Agrega un job que descarga el modelo y un autoscaler de Kubernetes opcional.

Aquí está una versión mínima en nuestra propia forma, para una GPU y un modelo. No la corrimos en un cluster. Necesita un cluster donde el NVIDIA device plugin ofrezca `nvidia.com/gpu`. Para un modelo con acceso restringido, agrega un Secret llamado `hf-token` con una clave `token`. Crea un Secret llamado `vllm-api-key` con una clave `key`, para que las rutas `/v1` necesiten la key.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: vllm-qwen3-8b
spec:
  replicas: 1
  selector:
    matchLabels:
      app: vllm-qwen3-8b
  template:
    metadata:
      labels:
        app: vllm-qwen3-8b
    spec:
      terminationGracePeriodSeconds: 120
      containers:
        - name: vllm
          image: vllm/vllm-openai:v0.31.0
          args: ["Qwen/Qwen3-8B", "--max-model-len", "8192", "--reasoning-parser", "qwen3"]
          ports:
            - containerPort: 8000
          env:
            - name: HF_TOKEN
              valueFrom:
                secretKeyRef:
                  name: hf-token
                  key: token
                  optional: true
            - name: VLLM_API_KEY
              valueFrom:
                secretKeyRef:
                  name: vllm-api-key
                  key: key
          resources:
            limits:
              nvidia.com/gpu: 1
          startupProbe:
            httpGet:
              path: /health
              port: 8000
            periodSeconds: 10
            failureThreshold: 90
          readinessProbe:
            httpGet:
              path: /health
              port: 8000
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: /health
              port: 8000
            periodSeconds: 30
            failureThreshold: 3
          volumeMounts:
            - name: hf-cache
              mountPath: /root/.cache/huggingface
            - name: shm
              mountPath: /dev/shm
      volumes:
        - name: hf-cache
          emptyDir: {}
        - name: shm
          emptyDir:
            medium: Memory
            sizeLimit: 2Gi
---
apiVersion: v1
kind: Service
metadata:
  name: vllm-qwen3-8b
spec:
  selector:
    app: vllm-qwen3-8b
  ports:
    - port: 8000
      targetPort: 8000
```

La imagen arranca `vllm serve`, así que `args` solo contiene el modelo y los flags. La startup probe permite 90 comprobaciones separadas 10 segundos, que son 15 minutos. Nuestro DGX Spark tomó unos 8 minutos en su primer arranque, así que fija el límite desde tu propia medición de arranque en frío. Las probes evitan que Kubernetes envíe tráfico o reinicie el pod mientras cargan los pesos.

Reemplaza la caché `emptyDir` con un PersistentVolumeClaim, para que un pod nuevo no descargue los pesos de nuevo. El volumen de memoria en `/dev/shm` da memoria compartida a los procesos, igual que `--ipc=host` hace con Docker. La API key no protege `/health` ni `/metrics`, así que también limita qué pods pueden llegar al Service con una NetworkPolicy.

Esto basta para unas pocas réplicas de un modelo. Un Service sencillo reparte las peticiones al azar, así que el siguiente turno de un usuario puede ir a una réplica que nunca puso en caché los turnos anteriores. Un autoscaler basado en uso de CPU también escala con la señal equivocada, porque la carga de la GPU no es carga de CPU.

## Elige una capa por las funciones que necesitas

| Capa | Qué agrega | Elígela cuando |
|---|---|---|
| vLLM production stack | un chart Helm, un router que mantiene las sesiones en una réplica, offload de caché KV a través de LMCache, y dashboards de Grafana | quieres la configuración de referencia del proyecto vLLM |
| llm-d | un router que lee métricas de vLLM y eventos de caché KV para elegir una réplica, división de prefill y decode, paralelismo de expertos a gran escala | corres modelos grandes o divides prefill y decode en un cluster |
| KServe | una plataforma de serving de modelos con un runtime de vLLM, y un recurso LLM construido sobre llm-d | tu empresa ya corre KServe para otros modelos |
| AIBrix | un panel de control con enrutamiento, manejo de LoRA, y autoscalado con métricas del engine | necesitas muchos modelos y adaptadores con un solo panel de control |
| Ray Serve LLM | vLLM dentro de Ray Serve, con serving multi-modelo | tu stack ya corre sobre Ray |

llm-d publicó su versión 1.0 el 2026-10-20. Se unió a la CNCF como proyecto sandbox en marzo de 2026. Su router sigue la Gateway API Inference Extension, un proyecto de Kubernetes para enrutamiento a servidores de modelos.

## Sepa qué funciones de vLLM usan las capas

Las capas leen las mismas interfaces de vLLM. Comprueba que tu versión de vLLM soporte las que necesita tu capa:

- **Métricas.** Los routers leen `vllm:num_requests_waiting`, `vllm:num_requests_running`, y `vllm:kv_cache_usage_perc` para elegir una réplica.
- **Eventos de caché KV.** Con `--kv-events-config`, vLLM publica cada bloque que guarda y elimina. Un router usa estos eventos para mandar una petición a la réplica que contiene su prefijo.
- **KV connectors.** La división de prefill y decode y la caché compartida usan `--kv-transfer-config`.
- **Salud.** `/health` sirve las probes de arranque, liveness, y readiness.

Sin medir en nuestro hardware. No tenemos ningún run en cluster, y no aplicamos el manifest de arriba.

```takeaways
- Empieza con un Deployment, un límite de GPU, y una startup probe más larga que tu arranque en frío.
- Un Deployment sencillo funciona para unas pocas réplicas, pero enruta al azar y escala con la señal equivocada.
- Elige la capa por la función que necesitas: enrutamiento de sesiones, la división de prefill y decode, o muchos adaptadores.
- Comprueba que tu versión de vLLM soporte las métricas, los eventos, y los connectors que lee tu capa.
```

Sources: vLLM documentation at v0.31.0 (docs/deployment/k8s.md, docs/deployment/frameworks/helm.md, docs/deployment/integrations/), the llm-d v1.0.0 release notes and architecture documents (2026-10-20), the CNCF announcement of llm-d (2026-03-24), the production-stack, AIBrix, and KServe documentation (accessed 2026-10-21), our GB10 start log capture/gpu/out-gb10/server-load-vllm.log (arguments at 10:53:02, server ready at 11:00:59), vLLM source at v0.31.0 vllm/entrypoints/serve/middleware/authenticate.py (the key guards only paths under /v1, /v2, /inference and /cohere).