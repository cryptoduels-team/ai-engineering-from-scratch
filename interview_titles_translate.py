# -*- coding: utf-8 -*-
"""Traducción de títulos de interviews (541) con qdiv0 GLM, batches de 12, log incremental."""
import json, time, os, urllib.request

src = json.load(open('interview-titles-en.json', encoding='utf-8'))
keys = list(src.keys())
done = {}
if os.path.exists('interview-titles-es.progress.json'):
    done = json.load(open('interview-titles-es.progress.json', encoding='utf-8'))
todo = [k for k in keys if k not in done]
print('total', len(keys), 'pendiente', len(todo), flush=True)

BASE = os.environ['OPENAI_BASE_URL']
KEY = os.environ['QDIV0_API_KEY']
MODEL = 'unlimited:z.ai/glm-5.3-flash'

def call(batch):
    items = [{'id': str(i), 'text': k} for i, k in enumerate(batch)]
    sys = ('Translate these interview question titles to neutral Spanish (universal tuteo, no regional marks). '
           'Keep product names, tool names and technical acronyms unchanged (vLLM, SGLang, KV cache, LoRA, RLHF, DPO, '
           'GRPO, A2A, MCP, FP8, BF16, GQA, EAGLE3, etc). Keep meaning exact; these are interview question titles for a '
           'machine learning course. Reply ONLY with a JSON object mapping id -> spanish title.')
    body = json.dumps({'model': MODEL, 'temperature': 0.2, 'max_tokens': 6000, 'messages': [
        {'role': 'system', 'content': sys},
        {'role': 'user', 'content': json.dumps(items, ensure_ascii=False)}]}).encode()
    req = urllib.request.Request(BASE + '/chat/completions', data=body, headers={
        'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                data = json.load(r)
            text = data['choices'][0]['message']['content']
            text = text[text.index('{'):text.rindex('}') + 1]
            m = json.loads(text)
            if len(m) >= len(batch) - 2:
                return m
        except Exception as e:
            print('retry', attempt, type(e).__name__, str(e)[:80], flush=True)
            time.sleep(2 + attempt * 3)
    return None

B = 12
for i in range(0, len(todo), B):
    batch = todo[i:i + B]
    m = call(batch)
    if not m:
        print('BATCH FAILED', batch[0], flush=True)
        continue
    for j, k in enumerate(batch):
        v = m.get(str(j))
        if v: done[k] = v
    json.dump(done, open('interview-titles-es.progress.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print('%d/%d' % (len(done), len(keys)), flush=True)
print('DONE', len(done), flush=True)
