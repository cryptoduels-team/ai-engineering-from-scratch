window.AIFSProjectFigures.register("pj-feedback-theme-board-1", {
  "title": "Importa feedback con identidades estables",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "parseFeedback(text); validateThemes(value)"
    },
    {
      "label": "Comprobar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'ids',label:'IDs de registro (separados por coma)',type:'text',value:'f-1,f-2,f-3'}],calculate(v){const ids=v.ids.split(',').map(x=>x.trim());const unique=new Set(ids);const valid=ids.every(Boolean)&&ids.length===unique.size;return {summary:valid?'Identidades de registro estables y únicas listas para el emparejamiento de evidencia.':'Rechaza identidades de registro vacías o duplicadas.',metrics:[{label:'Registros',value:ids.length},{label:'IDs distintos',value:unique.size}],columns:['ID','Ocurrencias'],rows:[...unique].map(id=>[id,ids.filter(x=>x===id).length])};}}
});

window.AIFSProjectFigures.register("pj-feedback-theme-board-2", {
  "title": "Empareja frases preservando los spans originales",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "findEvidence(row, phrase)"
    },
    {
      "label": "Comprobar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'text',label:'Texto de feedback',type:'text',value:'Las búsquedas muestran páginas antiguas después de las actualizaciones.'},{key:'phrase',label:'Frase de tema',type:'text',value:'páginas antiguas'}],calculate(v){const tokens=[...v.text.matchAll(/[\p{L}\p{N}]+/gu)],needle=[...v.phrase.matchAll(/[\p{L}\p{N}]+/gu)].map(x=>x[0].toLowerCase());let found=null;if(needle.length)for(let i=0;i<=tokens.length-needle.length;i++)if(needle.every((word,j)=>word===tokens[i+j][0].toLowerCase())){found=[tokens[i].index,tokens[i+needle.length-1].index+tokens[i+needle.length-1][0].length];break;}return {summary:found?'Una regla emparejó palabras exactas de la fuente; la interpretación aún necesita revisión.':'Sin match de palabras consecutivas. Mantén este registro sin emparejar.',metrics:[{label:'Match',value:found?'sí':'no'}],columns:['Inicio','Fin','Cita'],rows:found?[[found[0],found[1],v.text.slice(...found)]]:[]};}}
});

window.AIFSProjectFigures.register("pj-feedback-theme-board-3", {
  "title": "Cuenta evidencia sin inflar el soporte de origen",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "buildBoard(rows, themes)"
    },
    {
      "label": "Comprobar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'sources',label:'Fuentes de los registros emparejados',type:'text',value:'interview-a,interview-a,support-b'}],calculate(v){const sources=v.sources.split(',').map(x=>x.trim()).filter(Boolean),unique=new Set(sources);return {summary:'El feedback repetido de una fuente no crea otra etiqueta de fuente.',metrics:[{label:'Registros emparejados',value:sources.length},{label:'Fuentes distintas',value:unique.size}],bars:[{label:'Conteo de registros',value:sources.length},{label:'Conteo de fuentes distintas',value:unique.size}],columns:['Fuente','Registros'],rows:[...unique].map(s=>[s,sources.filter(x=>x===s).length])};}}
});

window.AIFSProjectFigures.register("pj-feedback-theme-board-4", {
  "title": "Publica evidencia y borradores de investigación revisables",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "draftIssue(theme); renderBoard(board)"
    },
    {
      "label": "Comprobar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'matched',label:'Registros con evidencia',type:'range',value:4,min:0,max:20,step:1},{key:'unmatched',label:'Registros sin emparejar',type:'range',value:2,min:0,max:20,step:1}],calculate(v){const total=v.matched+v.unmatched,coverage=total?v.matched/total:0;return {summary:total?'Publica los registros sin emparejar junto a los temas para que la cobertura faltante siga visible.':'Sin registros: no reportes cobertura perfecta.',metrics:[{label:'Cobertura',value:(coverage*100).toFixed(1)+'%'},{label:'Necesita revisión',value:v.unmatched}],bars:[{label:'Emparejados',value:v.matched},{label:'Sin emparejar',value:v.unmatched}]};}}
});
