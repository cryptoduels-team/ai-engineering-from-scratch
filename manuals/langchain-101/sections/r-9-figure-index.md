# Índice de figuras

> Cada figura de este manual, en orden, por el único claim que hace su caption.

Cada fila linkea a su figura, y el claim es el campo `claim:` del bloque de la figura. El build numera las figuras de cada parte en el orden en que aparecen, así que el número de una figura es su lugar en su parte. Un número medido en una figura viene de [nuestros runs registrados](manuals/langchain-101/capture/lab), y cada chart lee un archivo de [la carpeta de summary](manuals/langchain-101/capture/lab/summary). Los charts de la parte 9 leen [los summaries del servicio de producción](manuals/langchain-101/capture/lab/prodapp-mac/summary). Los colores siguen la paleta del front matter:

- violeta es tu código: el llamador, su entrada y su config
- azul es LangChain: `create_agent`, middleware, mensajes y herramientas como objetos
- índigo es LangGraph: el grafo, sus nodos, el bucle de Pregel y sus streams
- plum es el chat model y cada llamada a modelo
- verde son las herramientas y los resultados que devuelven
- oliva es un servicio fuera del proceso, como un proveedor, LangSmith u Ollama
- ámbar es el lifecycle: steps, next nodes, interrupts y reanudaciones
- teal es el estado durable: checkpoints, stores y sus filas
- rosa es una falla: una excepción, un mensaje de error o un efecto secundario repetido
- gris es fuera de LangChain: Python, paquetes, la máquina y el operador

```figure-index
```

Sources: the figure blocks of front.md and of every file under sections/; manual.json (palette)