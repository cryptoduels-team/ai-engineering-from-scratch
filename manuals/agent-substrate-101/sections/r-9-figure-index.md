# Índice de figuras

> Cada figura de este manual, en orden, por la única afirmación que hace su caption.

Cada fila enlaza a su figura, y la afirmación es el campo `claim:` del bloque de figura. Un número medido en una figura viene de [nuestras ejecuciones grabadas](manuals/agent-substrate-101/capture/lab), y las figuras de gráfica leen [los archivos de summary](manuals/agent-substrate-101/capture/lab/summary) directamente. Dos gráficas son excepciones: la figura 1.2b y la figura 6.6 leen sus grabaciones directamente. Los colores siguen la paleta de front matter:

- azul es el control plane de Substrate: `ate-api-server`, `ate-controller`, y `ate-idp-server`
- violeta son los workers y las sandboxes: `atelet`, pods worker, gVisor, y microVM
- verde es el actor, el workload que tú ejecutas
- ciruela es el harness del agente y sus llamadas de modelo: kagent y el modelo
- oliva es el cliente y los hosts fuera del cluster
- índigo es el dataplane: `atenet-router`, `atenet-egress`, Envoy, y agentgateway
- ámbar es un estado de lifecycle o un paso entre dos estados
- turquesa es el estado durable: Postgres, el object store, y los snapshots
- rosa es un fallo: un actor crashed, un 500, un 503, o llamadas perdidas
- gris es fuera de Substrate: Kubernetes, el nodo, y el operador

```figure-index
```

Sources: the figure blocks of front.md and of every file under sections/; manual.json (palette)