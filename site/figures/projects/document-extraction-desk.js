window.AIFSProjectFigures.register("pj-document-extraction-desk-1", {
  "title": "Define los campos antes de extraer valores",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "validate_schema(schema)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo resuelto original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'labels',label:'Etiquetas asignadas a dos campos',type:'text',value:'Seats,Attendees'}],calculate(v){const labels=v.labels.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);const unique=new Set(labels);const valid=labels.length===unique.size&&labels.length>0;return {summary:valid?'Cada etiqueta normalizada tiene un destino.':"Rechazo: etiquetas repetidas o vacías crean un esquema ambiguo.",metrics:[{label:'Etiquetas',value:labels.length},{label:'Etiquetas distintas',value:unique.size}],columns:['Etiqueta','Ocurrencias'],rows:[...unique].map(label=>[label,labels.filter(x=>x===label).length])};}}
});

window.AIFSProjectFigures.register("pj-document-extraction-desk-2", {
  "title": "Extrae candidatos sin perder su evidencia",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "extract_candidates(text, schema)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo resuelto original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'source',label:'Texto de origen',type:'text',value:'Seats: 18; revised Seats: 24'},{key:'quote',label:'Cita propuesta',type:'text',value:'24'}],calculate(v){const text=Array.from(v.source),quote=Array.from(v.quote);const matches=[];if(quote.length)for(let i=0;i<=text.length-quote.length;i++)if(quote.every((c,j)=>c===text[i+j]))matches.push(i);return {summary:matches.length===1?'Un fragmento exacto de caracteres respalda esta cita.':matches.length?'Más de un fragmento: mantén la ambigüedad visible.':'Ningún fragmento exacto: rechaza la cita fabricada o faltante.',metrics:[{label:'Coincidencias',value:matches.length}],columns:['Inicio','Fin','Cita'],rows:matches.map(start=>[start,start+quote.length,v.quote])};}}
});

window.AIFSProjectFigures.register("pj-document-extraction-desk-3", {
  "title": "Vincula la aprobación a una versión del documento",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "typed_value(quote, kind); review_document(text, schema, candidates, decisions=None)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo resuelto original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'quote',label:'Propuesta entera',type:'text',value:'18'},{key:'approved',label:'El revisor seleccionó este fragmento',type:'checkbox',value:false},{key:'changed',label:'El origen cambió tras la aprobación',type:'checkbox',value:false}],calculate(v){const valid=/^[+-]?\d+$/.test(v.quote);const state=!valid?'inválido':v.changed&&v.approved?'aprobación obsoleta':v.approved?'aprobado':'propuesto';return {summary:state==='aprobado'?'Un valor válido vinculado al origen puede exportarse.':'Mantén el valor fuera de la salida aprobada hasta resolver el límite que falló.',metrics:[{label:'Estado',value:state},{label:'Valor exportado',value:state==='aprobado'?Number(v.quote):'ninguno'}],columns:['Límite','Resultado'],rows:[['Entero',valid?'válida':'inválida'],['Versión de origen',v.changed?'cambiado':'igual'],['Decisión',v.approved?'seleccionada':'pendiente']]};}}
});

window.AIFSProjectFigures.register("pj-document-extraction-desk-4", {
  "title": "Muestra la evidencia y exporta valores revisados",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "render_review(report)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo resuelto original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'required',label:'Campos obligatorios',type:'range',value:3,min:1,max:6,step:1},{key:'approved',label:'Campos obligatorios aprobados',type:'range',value:2,min:0,max:6,step:1}],calculate(v){const accepted=Math.min(v.approved,v.required),missing=v.required-accepted;return {summary:missing?'La revisión queda incompleta; los campos opcionales no pueden compensar.':'Todos los campos obligatorios tienen decisiones vinculadas al origen.',metrics:[{label:'Estado',value:missing?'requiere revisión':'aprobado'},{label:'Restantes',value:missing}],bars:[{label:'Campos obligatorios',value:v.required},{label:'Campos obligatorios aprobados',value:accepted}]};}}
});
