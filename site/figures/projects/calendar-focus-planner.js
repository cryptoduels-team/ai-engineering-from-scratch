window.AIFSProjectFigures.register("pj-calendar-focus-planner-1", {
  "title": "Lee intervalos de calendario explícitos",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "parseCalendar(text)"
    },
    {
      "label": "Verificar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'start',label:'Inicio: minutos después de las 09:00',type:'range',value:30,min:0,max:180,step:15},{key:'end',label:'Fin: minutos después de las 09:00',type:'range',value:75,min:0,max:240,step:15}],calculate(v){const duration=v.end-v.start;return {summary:duration>0?'Un evento válido semiabierto ocupa [start, end).':'Rechaza el evento invertido o de longitud cero.',metrics:[{label:'Duración',value:duration+' min'},{label:'Frontera',value:duration>0?'válido':'inválido'}],bars:[{label:'Offset de inicio',value:v.start},{label:'Offset de fin',value:v.end}]};}}
});

window.AIFSProjectFigures.register("pj-calendar-focus-planner-2", {
  "title": "Fusiona superposiciones antes de buscar huecos",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "availableSlots(events, window, bufferMinutes=0)"
    },
    {
      "label": "Verificar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'second',label:'La segunda reunión inicia: minutos después de las 09:00',type:'range',value:60,min:0,max:180,step:5},{key:'buffer',label:'Búfer a cada lado (minutos)',type:'range',value:10,min:0,max:30,step:5}],calculate(v){const intervals=[[Math.max(0,30-v.buffer),75+v.buffer],[Math.max(0,v.second-v.buffer),v.second+60+v.buffer]].sort((a,b)=>a[0]-b[0]);const overlap=Math.max(0,Math.min(intervals[0][1],intervals[1][1])-Math.max(intervals[0][0],intervals[1][0]));const sum=intervals.reduce((n,x)=>n+x[1]-x[0],0),busy=sum-overlap;return {summary:'La unión elimina '+overlap+' minutos contados dos veces.',metrics:[{label:'Unión ocupada',value:busy+' min'},{label:'Libre en 8 horas',value:480-busy+' min'}],bars:[{label:'Suma ingenua de duración',value:sum},{label:'Tiempo ocupado real',value:busy}],columns:['Offset de inicio','Offset de fin'],rows:intervals};}}
});

window.AIFSProjectFigures.register("pj-calendar-focus-planner-3", {
  "title": "Programa prioridades sin pretender que todo cabe",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "schedule(tasks, events, window, bufferMinutes=0)"
    },
    {
      "label": "Verificar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'gap',label:'Hueco contiguo libre (minutos)',type:'range',value:100,min:15,max:180,step:5},{key:'first',label:'Tarea de alta prioridad (minutos)',type:'range',value:75,min:15,max:150,step:5},{key:'second',label:'Segunda tarea (minutos)',type:'range',value:45,min:15,max:120,step:5}],calculate(v){let left=v.gap;const rows=[['Alta prioridad',v.first],['Segunda tarea',v.second]].map(([label,minutes])=>{const fits=minutes<=left;if(fits)left-=minutes;return [label,minutes,fits?'programada':'no cabe'];});return {summary:'Nunca acortes una tarea para que el plan parezca completo.',metrics:[{label:'Hueco restante',value:left+' min'}],columns:['Tarea','Minutos','Decisión'],rows,bars:[{label:'Disponible',value:v.gap},{label:'Usado',value:v.gap-left}]};}}
});

window.AIFSProjectFigures.register("pj-calendar-focus-planner-4", {
  "title": "Exporta una propuesta de calendario revisable",
  "steps": [
    {
      "label": "Observar la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcular el estado",
      "detail": "exportCalendar(plan, createdAt); renderPlan(plan)"
    },
    {
      "label": "Verificar el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'title',label:'Título del evento de calendario',type:'text',value:'Lee, luego escribe'}],calculate(v){const escaped=v.title.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');const bytes=new TextEncoder().encode('SUMMARY:'+escaped).length;return {summary:bytes>75?'Pliega la línea de contenido en un límite UTF-8 antes de exportar.':'Este SUMMARY cabe en una línea de contenido iCalendar.',metrics:[{label:'UTF-8 bytes',value:bytes},{label:'Necesita plegado',value:bytes>75?'sí':'no'}],columns:['Capa','Valor'],rows:[['Título de display',v.title],['Propiedad de contenido','SUMMARY:'+escaped]]};}}
});
