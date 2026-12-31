'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const read = name => fs.readFileSync(path.join(__dirname, '../../capture/out', name), 'utf8');
const retrieval = read('39-retrieval.txt');
const dimsMatch = retrieval.match(/"dims": (\d+)/);
if (!dimsMatch) throw new Error('fig-7-1: no dims in 39-retrieval.txt');
const dims = Number(dimsMatch[1]);
const agentText = read('47-retrieval-agent.txt');
const hitMatch = agentText.match(/"type": "ToolMessage",\n\s+"content": "(\[[^\]]+\] [^"]*)"/);
const chunkMatch = agentText.match(/the hit is chunk (\d+) of (\d+)/);
if (!hitMatch || !chunkMatch) throw new Error('fig-7-1: no ToolMessage or hit line in 47-retrieval-agent.txt');
const hit = hitMatch[1];
const shown = hit.length > 74 ? hit.slice(0, hit.lastIndexOf('. ', 72) + 1) : hit;
const chunks = Number(chunkMatch[2]);

module.exports = figure('fig-7-1', {
  height: 330,
  title: 'Tiempo de indexado y de consulta de la captura de retrieval',
  desc: `Dos filas. En el tiempo de indexado, tres archivos Markdown van a RecursiveCharacterTextSplitter de langchain-text-splitters, que hace ${chunks} fragmentos de máximo 80 caracteres. OllamaEmbeddings de langchain-ollama, con el modelo nomic-embed-text, convierte cada fragmento en ${dims} números, e InMemoryVectorStore de langchain-core los guarda como doc-0 a doc-${chunks - 1}. En el tiempo de consulta, create_agent le pregunta al modelo, el modelo llama la herramienta search_docs, la herramienta llama un retriever de as_retriever con k igual a 1, el retriever busca en el store, y el ToolMessage lleva el fragmento doc-${chunkMatch[1]} de vuelta al modelo, que empieza con "${shown}"`,
}, f => {
  f.kicker(20, 20, 'tiempo de indexado: una vez');
  const files = f.box({ x: 20, y: 32, w: 128, h: 58, hue: 'violet', title: '3 archivos', sub: ['checkpoints.md', 'y dos más'] });
  const split = f.box({ x: 176, y: 32, w: 136, h: 58, hue: 'blue', title: 'TextSplitter', sub: ['Recursive, size 80', `${chunks} fragmentos`] });
  const embed = f.box({ x: 340, y: 32, w: 130, h: 58, hue: 'plum', title: 'embedding', sub: ['nomic-embed-text', `${dims} números`] });
  const store = f.box({ x: 498, y: 32, w: 122, h: 58, hue: 'blue', title: 'vector store', sub: ['InMemory', `doc-0 a doc-${chunks - 1}`] });
  f.arrow(files.right(), [split.x - 1, files.cy], { style: 'call' });
  f.arrow(split.right(), [embed.x - 1, split.cy], { style: 'call' });
  f.arrow(embed.right(), [store.x - 1, embed.cy], { style: 'call' });
  f.text(176, 108, 'langchain-text-splitters', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(340, 108, 'langchain-ollama', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(498, 108, 'langchain-core', { size: 11, serif: true, hue: 'ink-soft' });
  f.kicker(20, 146, 'tiempo de consulta: cada llamada a herramienta');
  const agent = f.box({ x: 20, y: 160, w: 128, h: 58, hue: 'indigo', title: 'create_agent', sub: ['nodo model', 'nodo tools'] });
  const tool = f.box({ x: 176, y: 160, w: 136, h: 58, hue: 'green', title: 'search_docs', sub: ['@tool, un', 'argumento: query'] });
  const retr = f.box({ x: 340, y: 160, w: 130, h: 58, hue: 'blue', title: 'retriever', sub: ['as_retriever', 'k=1'] });
  f.arrow(agent.right(agent.h / 2 - 12), [tool.x - 1, agent.cy - 12], { style: 'call' });
  f.arrow([tool.x - 1, agent.cy + 14], [agent.x + agent.w + 1, agent.cy + 14], { style: 'reply' });
  f.arrow(tool.right(), [retr.x - 1, tool.cy], { style: 'call' });
  f.path(`M${retr.x + retr.w} ${retr.cy} H604 V${store.y + store.h + 1}`, { style: 'call' });
  f.text(562, 160, 'busca', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 246, 'El inicio del ToolMessage de vuelta al modelo:', { size: 11, serif: true, hue: 'ink-soft' });
  f.box({ x: 20, y: 256, w: 600, h: 34, hue: 'green', title: shown, titleSize: 11.5, weight: 400, align: 'left' });
  f.text(20, 316, `nomic-embed-text en Ollama eligió el fragmento ${chunkMatch[1]} de ${chunks} para la pregunta del modelo.`, { size: 11, serif: true, hue: 'ink-soft' });
});
