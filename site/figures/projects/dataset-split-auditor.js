(function () {
  "use strict";
  // Generated from Python 3.14 str.casefold(), Unicode 16.0.0.
  // Ranges encode [first, last, stride, delta]; exceptions include full folds.
  const foldRanges = [[65,90,1,32],[192,214,1,32],[216,222,1,32],[256,302,2,1],[306,310,2,1],[313,327,2,1],[330,374,2,1],[377,381,2,1],[416,420,2,1],[459,475,2,1],[478,494,2,1],[504,542,2,1],[546,562,2,1],[582,590,2,1],[904,906,1,37],[913,929,1,32],[931,939,1,32],[984,1006,2,1],[1021,1023,1,-130],[1024,1039,1,80],[1040,1071,1,32],[1120,1152,2,1],[1162,1214,2,1],[1217,1229,2,1],[1232,1326,2,1],[1329,1366,1,48],[4256,4293,1,7264],[5112,5117,1,-8],[7312,7354,1,-3008],[7357,7359,1,-3008],[7680,7828,2,1],[7840,7934,2,1],[7944,7951,1,-8],[7960,7965,1,-8],[7976,7983,1,-8],[7992,7999,1,-8],[8008,8013,1,-8],[8025,8031,2,-8],[8040,8047,1,-8],[8136,8139,1,-86],[8544,8559,1,16],[9398,9423,1,26],[11264,11311,1,48],[11367,11371,2,1],[11392,11490,2,1],[42560,42604,2,1],[42624,42650,2,1],[42786,42798,2,1],[42802,42862,2,1],[42878,42886,2,1],[42902,42920,2,1],[42932,42946,2,1],[42966,42970,2,1],[43888,43967,1,-38864],[65313,65338,1,32],[66560,66599,1,40],[66736,66771,1,40],[66928,66938,1,39],[66940,66954,1,39],[66956,66962,1,39],[68736,68786,1,64],[68944,68965,1,32],[71840,71871,1,32],[93760,93791,1,32],[125184,125217,1,34]];
  const foldExceptions = {"181":"μ","223":"ss","304":"i̇","329":"ʼn","376":"ÿ","383":"s","385":"ɓ","386":"ƃ","388":"ƅ","390":"ɔ","391":"ƈ","393":"ɖ","394":"ɗ","395":"ƌ","398":"ǝ","399":"ə","400":"ɛ","401":"ƒ","403":"ɠ","404":"ɣ","406":"ɩ","407":"ɨ","408":"ƙ","412":"ɯ","413":"ɲ","415":"ɵ","422":"ʀ","423":"ƨ","425":"ʃ","428":"ƭ","430":"ʈ","431":"ư","433":"ʊ","434":"ʋ","435":"ƴ","437":"ƶ","439":"ʒ","440":"ƹ","444":"ƽ","452":"ǆ","453":"ǆ","455":"ǉ","456":"ǉ","458":"ǌ","496":"ǰ","497":"ǳ","498":"ǳ","500":"ǵ","502":"ƕ","503":"ƿ","544":"ƞ","570":"ⱥ","571":"ȼ","573":"ƚ","574":"ⱦ","577":"ɂ","579":"ƀ","580":"ʉ","581":"ʌ","837":"ι","880":"ͱ","882":"ͳ","886":"ͷ","895":"ϳ","902":"ά","908":"ό","910":"ύ","911":"ώ","912":"ΐ","944":"ΰ","962":"σ","975":"ϗ","976":"β","977":"θ","981":"φ","982":"π","1008":"κ","1009":"ρ","1012":"θ","1013":"ε","1015":"ϸ","1017":"ϲ","1018":"ϻ","1216":"ӏ","1415":"եւ","4295":"ⴧ","4301":"ⴭ","7296":"в","7297":"д","7298":"о","7299":"с","7300":"т","7301":"т","7302":"ъ","7303":"ѣ","7304":"ꙋ","7305":"ᲊ","7830":"ẖ","7831":"ẗ","7832":"ẘ","7833":"ẙ","7834":"aʾ","7835":"ṡ","7838":"ss","8016":"ὐ","8018":"ὒ","8020":"ὔ","8022":"ὖ","8064":"ἀι","8065":"ἁι","8066":"ἂι","8067":"ἃι","8068":"ἄι","8069":"ἅι","8070":"ἆι","8071":"ἇι","8072":"ἀι","8073":"ἁι","8074":"ἂι","8075":"ἃι","8076":"ἄι","8077":"ἅι","8078":"ἆι","8079":"ἇι","8080":"ἠι","8081":"ἡι","8082":"ἢι","8083":"ἣι","8084":"ἤι","8085":"ἥι","8086":"ἦι","8087":"ἧι","8088":"ἠι","8089":"ἡι","8090":"ἢι","8091":"ἣι","8092":"ἤι","8093":"ἥι","8094":"ἦι","8095":"ἧι","8096":"ὠι","8097":"ὡι","8098":"ὢι","8099":"ὣι","8100":"ὤι","8101":"ὥι","8102":"ὦι","8103":"ὧι","8104":"ὠι","8105":"ὡι","8106":"ὢι","8107":"ὣι","8108":"ὤι","8109":"ὥι","8110":"ὦι","8111":"ὧι","8114":"ὰι","8115":"αι","8116":"άι","8118":"ᾶ","8119":"ᾶι","8120":"ᾰ","8121":"ᾱ","8122":"ὰ","8123":"ά","8124":"αι","8126":"ι","8130":"ὴι","8131":"ηι","8132":"ήι","8134":"ῆ","8135":"ῆι","8140":"ηι","8146":"ῒ","8147":"ΐ","8150":"ῖ","8151":"ῗ","8152":"ῐ","8153":"ῑ","8154":"ὶ","8155":"ί","8162":"ῢ","8163":"ΰ","8164":"ῤ","8166":"ῦ","8167":"ῧ","8168":"ῠ","8169":"ῡ","8170":"ὺ","8171":"ύ","8172":"ῥ","8178":"ὼι","8179":"ωι","8180":"ώι","8182":"ῶ","8183":"ῶι","8184":"ὸ","8185":"ό","8186":"ὼ","8187":"ώ","8188":"ωι","8486":"ω","8490":"k","8491":"å","8498":"ⅎ","8579":"ↄ","11360":"ⱡ","11362":"ɫ","11363":"ᵽ","11364":"ɽ","11373":"ɑ","11374":"ɱ","11375":"ɐ","11376":"ɒ","11378":"ⱳ","11381":"ⱶ","11390":"ȿ","11391":"ɀ","11499":"ⳬ","11501":"ⳮ","11506":"ⳳ","42873":"ꝺ","42875":"ꝼ","42877":"ᵹ","42891":"ꞌ","42893":"ɥ","42896":"ꞑ","42898":"ꞓ","42922":"ɦ","42923":"ɜ","42924":"ɡ","42925":"ɬ","42926":"ɪ","42928":"ʞ","42929":"ʇ","42930":"ʝ","42931":"ꭓ","42948":"ꞔ","42949":"ʂ","42950":"ᶎ","42951":"ꟈ","42953":"ꟊ","42955":"ɤ","42956":"ꟍ","42960":"ꟑ","42972":"ƛ","42997":"ꟶ","64256":"ff","64257":"fi","64258":"fl","64259":"ffi","64260":"ffl","64261":"st","64262":"st","64275":"մն","64276":"մե","64277":"մի","64278":"վն","64279":"մխ","66964":"𐖻","66965":"𐖼"};

  function casefold(text) {
    return Array.from(text, character => {
      const point = character.codePointAt(0);
      if (Object.prototype.hasOwnProperty.call(foldExceptions, point)) return foldExceptions[point];
      const range = foldRanges.find(entry => point >= entry[0] && point <= entry[1] && (point - entry[0]) % entry[2] === 0);
      return range ? String.fromCodePoint(point + range[3]) : character;
    }).join("");
  }
  function textStages(text) {
    if (typeof text !== "string") throw new Error("El texto debe ser un string.");
    if (Array.from(text).some(c => c.codePointAt(0) >= 0xd800 && c.codePointAt(0) <= 0xdfff)) {
      throw new Error("Un surrogate desaparejado no se puede codificar como texto UTF-8 de Python.");
    }
    const nfkc = text.normalize("NFKC"), folded = casefold(nfkc);
    // Python split includes U+001C..U+001F and U+0085, but excludes U+FEFF.
    const normalized = folded.replace(/[\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/gu, " ").replace(/^ | $/g, "");
    return { raw: text, nfkc, folded, normalized };
  }
  async function sha256(text) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("SHA-256 requiere Web Crypto. Abre esta página en HTTPS o localhost.");
    }
    const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  }
  async function fingerprint(record) {
    const stages = textStages(record.text);
    return { ...record, ...stages, fingerprint: await sha256(stages.normalized) };
  }
  function sorted(values) {
    return Array.from(values).sort((left, right) => {
      const a = Array.from(left, c => c.codePointAt(0)), b = Array.from(right, c => c.codePointAt(0));
      for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
        if (a[i] !== b[i]) return a[i] - b[i];
      }
      return a.length - b.length;
    });
  }
  function validate(records) {
    const seen = new Set();
    records.forEach(record => {
      if (!["id", "group", "text"].every(key => typeof record[key] === "string" && record[key].length > 0)) {
        throw new Error("Cada registro visible necesita un id, group y text no vacíos.");
      }
      if (seen.has(record.id)) {
        throw new Error("Id de registro duplicado " + JSON.stringify(record.id) + ". Dale a cada fila su propia identidad antes de auditar.");
      }
      seen.add(record.id);
    });
  }
  function rowItem(record, value, detail, tone = "neutral") {
    return { id: "record:" + record.id, label: record.id, value, detail, tone };
  }
  function rawItem(record) {
    return rowItem(record, JSON.stringify(record.text), "Grupo: " + JSON.stringify(record.group));
  }
  function partitions(train, test, render = rawItem) {
    return [{ id: "train", label: "Train", items: train.map(render) }, { id: "test", label: "Test", items: test.map(render) }];
  }
  async function inspect(train, test) {
    validate(train.concat(test));
    const trainDetails = await Promise.all(train.map(fingerprint)), testDetails = await Promise.all(test.map(fingerprint));
    function intersections(key) {
      const trainKeys = new Set(trainDetails.map(record => record[key])), testKeys = new Set(testDetails.map(record => record[key]));
      return sorted(Array.from(trainKeys).filter(value => testKeys.has(value)));
    }
    const content = intersections("fingerprint"), groups = intersections("group");
    function evidence(values, key) {
      return values.map(value => ({
        value,
        train_ids: trainDetails.filter(record => record[key] === value).map(record => record.id),
        test_ids: testDetails.filter(record => record[key] === value).map(record => record.id),
      }));
    }
    return {
      train: trainDetails, test: testDetails,
      audit: { content_leaks: content, group_leaks: groups, clean: content.length === 0 && groups.length === 0 },
      contentEvidence: evidence(content, "fingerprint"), groupEvidence: evidence(groups, "group"),
    };
  }
  function auditView(details) {
    const links = [];
    [["contentEvidence", "Mismo contenido normalizado"], ["groupEvidence", "Mismo grupo original"]].forEach(([kind, label]) => {
      details[kind].forEach(entry => entry.train_ids.forEach(trainId => entry.test_ids.forEach(testId => {
        links.push({ from: "record:" + trainId, to: "record:" + testId, label, tone: "bad" });
      })));
    });
    return {
      lanes: partitions(details.train, details.test, record => {
        const content = details.audit.content_leaks.includes(record.fingerprint), group = details.audit.group_leaks.includes(record.group);
        return rowItem(record, JSON.stringify(record.text),
          "Grupo: " + JSON.stringify(record.group) + ". " + (content ? "El contenido se solapa. " : "") + (group ? "El grupo se solapa." : ""),
          content || group ? "bad" : "good");
      }),
      links,
      metrics: [
        { label: "Fingerprint compartidos", value: details.audit.content_leaks.length },
        { label: "Grupos compartidos", value: details.audit.group_leaks.length },
        { label: "Auditoría limpia", value: details.audit.clean },
      ],
      columns: ["Evidencia", "Clave exacta", "Ids de registro train", "Ids de registro test"],
      rows: details.contentEvidence.map(entry => ["Contenido", entry.value, entry.train_ids.join(", "), entry.test_ids.join(", ")])
        .concat(details.groupEvidence.map(entry => ["Grupo", JSON.stringify(entry.value), entry.train_ids.join(", "), entry.test_ids.join(", ")])),
    };
  }
  const field = (key, label, value) => ({ key, label, type: "text", value });
  const count = (key, label, value, max) => ({ key, label, type: "range", value, min: 0, max, step: 1 });
  function rowCount(value) {
    if (!Number.isInteger(value) || value < 0 || value > 12) throw new Error("Los conteos de fila deben ser números enteros entre cero y doce.");
    return value;
  }

  window.AIFSProjectFigures.register("pj-dataset-split-auditor-1", {
    title: "Observa cómo dos registros se vuelven fingerprints",
    caption: "Sigue el texto real a través de la normalización, el casefolding Unicode, el colapso de espacios y SHA-256.",
    lab: {
      question: "¿Estos dos strings de texto diferentes producirán el mismo fingerprint de contenido?",
      controls: [field("textA", "Texto del registro A", "  Straße\t"), field("textB", "Texto del registro B", "STRASSE")],
      scenarios: [
        { label: "Casefold alemán", values: { textA: "  Straße\t", textB: "STRASSE" } },
        { label: "Sigma griego", values: { textA: "ΟΣ", textB: "ος" } },
        { label: "Formas compatibles", values: { textA: "Ａ  ﬃ", textB: "a ffi" } },
        { label: "Significado diferente", values: { textA: "despliegue aprobado", textB: "despliegue fallido" } },
      ],
      calculate: async values => {
        const records = await Promise.all([fingerprint({ id: "record-a", text: values.textA }), fingerprint({ id: "record-b", text: values.textB })]);
        records.forEach(record => {
          record.utf8 = Array.from(new TextEncoder().encode(record.normalized), byte => byte.toString(16).padStart(2, "0")).join(" ");
        });
        const operations = [
          ["Texto crudo", "raw", "Empieza con dos ids de registro independientes. Las comillas hacen visibles los espacios y los caracteres de control."],
          ["Normalizar formas compatibles", "nfkc", "NFKC reemplaza formas Unicode compatibles, como letras de ancho completo, antes de comparar el contenido."],
          ["Aplicar casefold Unicode", "folded", "El casefold de Python puede expandir caracteres: ß se vuelve ss, y ambas formas de sigma griego se vuelven σ."],
          ["Colapsar espacios", "normalized", "El split/join de Python reduce las secuencias de espacios a un solo espacio y elimina los espacios iniciales y finales."],
          ["Codificar UTF-8", "utf8", "Hashea estos bytes UTF-8 reales. Los valores de byte son hexadecimales; las secuencias de bytes iguales producen digestos iguales."],
          ["Calcular SHA-256", "fingerprint", "Los digestos SHA-256 completos de abajo los calcula Web Crypto desde los bytes UTF-8 normalizados."],
        ];
        const frames = operations.map(([label, key, explanation], index) => ({
          label, explanation,
          lanes: [{ id: "records", label, items: records.map(record => rowItem(record,
            index < 4 ? JSON.stringify(record[key]) : record[key] || "(cero bytes)",
            "La identidad del registro se mantiene " + record.id, index === 5 ? "good" : "active")) }],
        }));
        const same = records[0].fingerprint === records[1].fingerprint;
        Object.assign(frames.at(-1), {
          summary: same ? "Dos identidades de registro comparten un fingerprint de contenido." : "Los registros tienen fingerprints de contenido diferentes.",
          metrics: [{ label: "Mismo contenido normalizado", value: same }],
          formula: "SHA-256(UTF-8(collapse_whitespace(casefold(NFKC(text)))))",
          receipt: { records },
        });
        return { frames };
      },
    },
  });

  window.AIFSProjectFigures.register("pj-dataset-split-auditor-2", {
    title: "Encuentra los registros detrás de un solapamiento",
    caption: "La igualdad de contenido y la igualdad de grupo son comprobaciones separadas. Cada conexión nombra los dos registros implicados.",
    lab: {
      question: "¿Estas particiones comparten contenido normalizado, una identidad de grupo, ambas, o ninguna?",
      controls: [
        field("trainId", "Id de registro train", "train-a"), field("trainGroup", "Grupo train", "incident-A"),
        field("trainText", "Texto train", "Tiempo de espera tras el despliegue"), field("testId", "Id de registro test", "test-b"),
        field("testGroup", "Grupo test", "incident-B"), field("testText", "Texto test", " tiempo de espera TRAS EL DESPLIEGUE "),
      ],
      scenarios: [
        { label: "Solo contenido", values: {} },
        { label: "Solo grupo", values: { testGroup: "incident-A", testText: "Caché calentada" } },
        { label: "Ambas", values: { testGroup: "incident-A" } },
        { label: "Limpia", values: { testText: "Caché calentada" } },
        { label: "Id duplicado", values: { testId: "train-a" } },
      ],
      calculate: async values => {
        const train = [{ id: values.trainId, group: values.trainGroup, text: values.trainText }];
        const test = [{ id: values.testId, group: values.testGroup, text: values.testText }];
        const details = await inspect(train, test);
        return { frames: [
          {
            label: "Validar identidades de registro",
            explanation: "Ambos registros tienen ids, grupos y textos no vacíos. Sus ids son únicos a través de los arreglos combinados de train y test.",
            lanes: partitions(train, test), metrics: [{ label: "Ids de registro validados", value: train.length + test.length }],
          },
          {
            label: "Indexar contenido normalizado",
            explanation: "Cada partición indexa fingerprints SHA-256 completos. Los ids de registro permanecen separados incluso cuando sus claves de contenido coinciden.",
            lanes: partitions(details.train, details.test, record => rowItem(record, record.fingerprint, "Texto normalizado: " + JSON.stringify(record.normalized), "active")),
            columns: ["Partición", "Id de registro", "Texto normalizado", "Clave de contenido"],
            rows: details.train.map(record => ["train", record.id, record.normalized, record.fingerprint])
              .concat(details.test.map(record => ["test", record.id, record.normalized, record.fingerprint])),
          },
          {
            label: "Indexar grupos originales",
            explanation: "Las claves de grupo usan los strings originales. A diferencia de los fingerprints de texto, los ids de grupo nunca se casefolden ni se recortan.",
            lanes: partitions(details.train, details.test, record => rowItem(record, JSON.stringify(record.group), "Membresía de grupo para " + record.id, "active")),
          },
          {
            label: "Intersecar los dos índices",
            explanation: "Solo las claves presentes en ambas particiones son fugas. Sigue cada conexión para inspeccionar los registros nombrados.",
            summary: details.audit.clean ? "Ambas intersecciones están vacías." : "Las claves compartidas identifican los registros a investigar.",
            ...auditView(details),
            receipt: { audit: details.audit, content_evidence: details.contentEvidence, group_evidence: details.groupEvidence },
          },
        ] };
      },
    },
  });

  function groupRecords(values) {
    const rows = [];
    [["incident-A", "A", rowCount(values.groupASize)], ["incident-B", "B", rowCount(values.groupBSize)]].forEach(([group, prefix, size]) => {
      for (let index = 1; index <= size; index += 1) {
        rows.push({ id: prefix + "-" + String(index).padStart(2, "0"), group, text: "Mensaje " + index + " de " + group });
      }
    });
    return values.reverseRows ? rows.reverse() : rows;
  }
  function groupItem(group, detail, value = group.records.length + " registros", tone = "neutral") {
    return {
      id: "group:" + group.id, label: group.id, value,
      detail: "Miembros: " + group.records.map(record => record.id).join(", ") + ". " + detail, tone,
    };
  }

  window.AIFSProjectFigures.register("pj-dataset-split-auditor-3", {
    title: "Mueve grupos completos a través del split",
    caption: "Un hash estable elige una partición para cada grupo. El tamaño del grupo cambia el balance de filas resultante, no su bucket.",
    lab: {
      question: "¿A dónde irá cada grupo de incidente, y por qué el split de filas puede diferir del umbral solicitado?",
      controls: [
        field("seed", "Seed del split", "course"),
        { key: "testFraction", label: "Umbral de test solicitado", type: "range", value: 0.5, min: 0.01, max: 0.99, step: 0.01 },
        count("groupASize", "Filas en incident-A", 9, 12), count("groupBSize", "Filas en incident-B", 1, 12),
        { key: "reverseRows", label: "Invertir el orden de filas de entrada", type: "checkbox", value: false },
      ],
      scenarios: [
        { label: "Nueve más uno", values: {} }, { label: "Cambia la seed", values: { seed: "experiment-1" } },
        { label: "Tamaños de grupo iguales", values: { groupASize: 5, groupBSize: 5 } },
        { label: "Invertir filas", values: { reverseRows: true } }, { label: "Sin registros", values: { groupASize: 0, groupBSize: 0 } },
      ],
      calculate: async values => {
        if (typeof values.seed !== "string") throw new Error("La seed debe ser texto.");
        if (!Number.isFinite(values.testFraction) || values.testFraction <= 0 || values.testFraction >= 1) {
          throw new Error("La fracción de test debe estar estrictamente entre cero y uno.");
        }
        textStages(values.seed);
        const rows = groupRecords(values);
        validate(rows);
        const groups = await Promise.all(sorted(new Set(rows.map(record => record.group))).map(async id => {
          const key = values.seed + "\u0000" + id, digest = await sha256(key);
          const bucket = Number(BigInt("0x" + digest)) / (2 ** 256);
          return { id, records: rows.filter(record => record.group === id), key, digest, bucket, partition: bucket < values.testFraction ? "test" : "train" };
        }));
        const frames = [
          {
            label: "Leer las filas de entrada",
            explanation: "Estos son los registros de fixture sintéticos reales. El orden de filas puede cambiar, pero cada id y grupo viaja junto.",
            lanes: [{ id: "input", label: "Filas de entrada", items: rows.map(rawItem) }], metrics: [{ label: "Registros de entrada", value: rows.length }],
          },
          {
            label: "Recolectar grupos completos",
            explanation: "Recolecta todos los ids de registro con la misma clave de incidente. El split hará una decisión para cada grupo completo.",
            lanes: [{ id: "pending", label: "Grupos en espera de una decisión", items: groups.map(group => groupItem(group, "")) }],
            metrics: [{ label: "Grupos distintos", value: groups.length }],
          },
          {
            label: "Hashear seed, NUL y grupo",
            explanation: "El separador es un byte NUL real, mostrado escapado abajo. Interpreta el digesto completo como un entero y divide por 2^256.",
            formula: 'bucket = int(SHA-256(UTF-8(seed + "\\u0000" + group)), 16) / 2^256',
            lanes: [{ id: "pending", label: "Buckets de grupo estables", items: groups.map(group => groupItem(group, "SHA-256: " + group.digest, String(group.bucket), "active")) }],
            columns: ["Grupo", "Entrada de hash exacta", "SHA-256 completo", "Bucket"],
            rows: groups.map(group => [group.id, JSON.stringify(group.key), group.digest, group.bucket]),
          },
          {
            label: "Comparar con el umbral",
            explanation: "Un grupo entra en test solo cuando su bucket es estrictamente menor que el umbral solicitado. La igualdad va a train.",
            formula: "test si bucket < " + values.testFraction + "; si no train",
            lanes: [{ id: "pending", label: "Decisiones calculadas", items: groups.map(group => groupItem(group,
              group.bucket + " < " + values.testFraction + " is " + (group.bucket < values.testFraction), group.partition, "active")) }],
          },
        ];
        groups.forEach((movedGroup, movedIndex) => {
          const assigned = groups.slice(0, movedIndex + 1);
          frames.push({
            label: "Mueve " + movedGroup.id,
            explanation: movedGroup.records.length + " registros se mueven juntos a " + movedGroup.partition + ". Ninguna fila se mueve por separado para forzar un conteo balanceado.",
            lanes: ["pending", "train", "test"].map(partition => {
              const members = partition === "pending" ? groups.slice(movedIndex + 1) : assigned.filter(group => group.partition === partition);
              return {
                id: partition, label: partition === "pending" ? "Aún no movido" : partition === "train" ? "Train" : "Test",
                items: members.map(group => groupItem(group, "Bucket: " + group.bucket, undefined, group.id === movedGroup.id ? "active" : "neutral")),
              };
            }),
          });
        });
        const testGroups = new Set(groups.filter(group => group.partition === "test").map(group => group.id));
        const train = rows.filter(record => !testGroups.has(record.group)), test = rows.filter(record => testGroups.has(record.group));
        const observed = rows.length ? test.length / rows.length : null;
        const trainGroups = new Set(train.map(record => record.group));
        const overlap = Array.from(testGroups).filter(group => trainGroups.has(group));
        frames.push({
          label: "Medir las filas resultantes",
          explanation: "El umbral controla la decisión de cada grupo, no una cuota exacta de filas. Una partición vacía es un resultado de split válido y debe reportarse honestamente.",
          summary: rows.length ? test.length + " de " + rows.length + " filas están en test (" + Math.round(observed * 10000) / 100 + "%)." : "No se suministraron registros; no hay una fracción de filas observada.",
          lanes: ["train", "test"].map(partition => ({
            id: partition, label: partition === "train" ? "Train" : "Test",
            items: groups.filter(group => group.partition === partition).map(group => groupItem(group, "Bucket: " + group.bucket, undefined, "good")),
          })),
          metrics: [{ label: "Filas train", value: train.length }, { label: "Filas test", value: test.length }, { label: "Grupos cruzando particiones", value: overlap.length }],
          bars: [{ label: "Umbral de test solicitado", value: values.testFraction * 100, max: 100, unit: "%" }]
            .concat(observed === null ? [] : [{ label: "Proporción observada de filas test", value: observed * 100, max: 100, unit: "%" }]),
          receipt: {
            seed: values.seed, test_fraction: values.testFraction,
            groups: groups.map(group => ({ group: group.id, record_ids: group.records.map(record => record.id), hash_input: group.key, sha256: group.digest, bucket: group.bucket, partition: group.partition })),
            train, test, observed_test_fraction: observed,
          },
        });
        return { frames };
      },
    },
  });

  window.AIFSProjectFigures.register("pj-dataset-split-auditor-4", {
    title: "Decide si el split es utilizable",
    caption: "Cuenta los registros visibles, inspecciona la evidencia de fuga, y requiere dos particiones no vacías más una auditoría limpia.",
    lab: {
      question: "¿Puede una auditoría limpia aún producir un split de evaluación no utilizable?",
      controls: [
        count("trainRows", "Conteo de registros train", 1, 5), count("testRows", "Conteo de registros test", 1, 5),
        field("trainGroup", "Grupo train", "incident-A"), field("testGroup", "Grupo test", "incident-B"),
        field("trainText", "Texto en cada registro train", "Despliegue completado"), field("testText", "Texto en cada registro test", "Caché calentada"),
      ],
      scenarios: [
        { label: "Limpia y no vacía", values: {} }, { label: "Test vacío", values: { testRows: 0 } },
        { label: "Fuga de contenido", values: { testText: "DESPLIEGUE COMPLETADO" } },
        { label: "Fuga de grupo", values: { testGroup: "incident-A" } }, { label: "Ambas vacías", values: { trainRows: 0, testRows: 0 } },
      ],
      calculate: async values => {
        const records = (partition, size, group, text) => Array.from({ length: rowCount(size) }, (_, index) => ({ id: partition + "-" + (index + 1), group, text }));
        const train = records("train", values.trainRows, values.trainGroup, values.trainText);
        const test = records("test", values.testRows, values.testGroup, values.testText);
        const details = await inspect(train, test);
        const receipt = {
          train_rows: train.length, test_rows: test.length,
          train_groups: new Set(train.map(record => record.group)).size,
          test_groups: new Set(test.map(record => record.group)).size,
          audit: details.audit, usable: train.length > 0 && test.length > 0 && details.audit.clean,
        };
        const counts = [
          { label: "Filas train", value: receipt.train_rows }, { label: "Filas test", value: receipt.test_rows },
          { label: "Grupos train", value: receipt.train_groups }, { label: "Grupos test", value: receipt.test_groups },
        ];
        const lanes = partitions(train, test);
        const checks = [
          { id: "check:train", label: "Train no está vacío", value: receipt.train_rows > 0, detail: receipt.train_rows + " > 0" },
          { id: "check:test", label: "Test no está vacío", value: receipt.test_rows > 0, detail: receipt.test_rows + " > 0" },
          { id: "check:audit", label: "La auditoría está limpia", value: details.audit.clean, detail: details.audit.content_leaks.length + " fugas de contenido; " + details.audit.group_leaks.length + " fugas de grupo" },
        ].map(check => ({ ...check, tone: check.value ? "good" : "bad" }));
        return { frames: [
          { label: "Leer los registros visibles", explanation: "Solo estas filas entran al reporte. Poner un conteo en cero elimina esos registros por completo.", lanes },
          { label: "Contar filas y grupos", explanation: "Cuenta las filas directamente, luego cuenta los strings de grupo originales únicos en cada partición. Las particiones vacías tienen cero grupos.", lanes, metrics: counts },
          { label: "Inspeccionar evidencia cruzada de particiones", explanation: "Ejecuta las intersecciones de contenido y grupo solo contra las filas visibles. Las particiones vacías no pueden contribuir con un solapamiento.", ...auditView(details) },
          {
            label: "Requerir las tres condiciones",
            explanation: "Una auditoría limpia sola es insuficiente. Ambas particiones deben contener registros, y ningún tipo de fuga puede estar presente.",
            lanes: [{ id: "conditions", label: "Condiciones requeridas", items: checks }],
            formula: "usable = (train_rows > 0) && (test_rows > 0) && audit.clean",
          },
          {
            label: "Escribir el recibo de auditoría",
            explanation: "Este es el reporte completo producido desde los registros visibles. El campo usable es la conjunción Booleana de las tres condiciones.",
            summary: receipt.usable ? "Este split pasa las tres condiciones de usabilidad." : "Este split no es utilizable; inspecciona la condición fallida.",
            lanes: [{ id: "conditions", label: "Condiciones requeridas", items: checks }], metrics: counts.concat([{ label: "Utilizable", value: receipt.usable }]), receipt,
          },
        ] };
      },
    },
  });
})();
