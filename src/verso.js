// src/verso.js
// Responsabilidad: pedirle el verso al modelo de lenguaje (API de texto),
// validarlo y guardarlo/leerlo en la carpeta versos/.

const fs = require('fs');
const path = require('path');

const RUTA_VERSOS = path.join(__dirname, '..', 'versos');

// Limite del servicio de voz: 200 caracteres por peticion.
const MAXIMO_CARACTERES = 200;

function rutaVerso(id) {
  return path.join(RUTA_VERSOS, `mundo_${id}.txt`);
}

// paso 2.1: mensaje de sistema. Se arma con un template literal para
// insertar el idioma del .env, que debe ser el mismo de la voz.
function mensajeDeSistema(idioma) {
  return (
    `Eres un poeta. Escribe UN SOLO verso literario en ${idioma}, de 2 a 4 lineas. ` +
    'Reglas estrictas: ' +
    '1) Es poesia, no una explicacion, ni un cuento, ni un resumen. ' +
    '2) Muy breve: maximo 180 caracteres en total, unas 25 palabras. No cuentes los ' +
    'caracteres en tu respuesta, simplemente escribe lineas cortas. ' +
    '3) Evoca la situacion y el mundo con imagenes y metaforas concretas. ' +
    '4) Expresa los tres sentimientos sugiriendolos con imagenes, nunca nombrandolos como una lista. ' +
    '5) Separa las lineas con un salto de linea real. ' +
    '6) Responde solo con el verso: sin titulo, sin markdown, sin asteriscos, sin comillas, ' +
    'sin corchetes, sin emojis y sin notas aclaratorias. ' +
    'Todo lo que escribas sera leido en voz alta por una voz sintetica.'
  );
}

// paso 2.2: limpieza defensiva. Aunque el mensaje de sistema lo prohibe, a
// veces el modelo devuelve comillas o asteriscos: la voz los leeria.
function limpiarVerso(texto) {
  let verso = texto.trim();
  verso = verso.replace(/[*_`#>\[\]]/g, '');
  verso = verso.replace(/^["'\u00ab\u201c]+|["'\u00bb\u201d]+$/g, '');
  verso = verso
    .split('\n')
    .map((linea) => linea.trim())
    .filter((linea) => linea !== '')
    .join('\n');
  return verso.trim();
}

// paso 2.3: recortar si el verso supera el limite del servicio de voz.
function recortarVerso(verso) {
  if (verso.length <= MAXIMO_CARACTERES) {
    return { verso, recortado: false };
  }
  const corte = verso.lastIndexOf('\n', MAXIMO_CARACTERES);
  const recorte = corte > 0 ? verso.slice(0, corte) : verso.slice(0, MAXIMO_CARACTERES);
  return { verso: recorte.trim(), recortado: true };
}

// paso 2.4: consultar el modelo de lenguaje con el fetch nativo.
async function escribirVerso(mundo) {
  const url = process.env.TEXTO_URL;
  const modelo = process.env.TEXTO_MODELO;
  const clave = process.env.TEXTO_API_KEY;
  const idioma = process.env.VERSO_IDIOMA || 'espanol';

  if (!url || !modelo) {
    const error = new Error('Faltan TEXTO_URL o TEXTO_MODELO en el archivo .env.');
    error.code = 'CONFIGURACION';
    throw error;
  }

  const cabeceras = { 'Content-Type': 'application/json' };
  // Pollinations no pide clave; Groq y NVIDIA si. Solo se envia si existe.
  if (clave && clave.trim() !== '') {
    cabeceras.Authorization = `Bearer ${clave.trim()}`;
  }

  const respuesta = await fetch(url, {
    method: 'POST',
    headers: cabeceras,
    body: JSON.stringify({
      model: modelo,
      messages: [
        { role: 'system', content: mensajeDeSistema(idioma) },
        // El mensaje del usuario es el contenido del JSON leido del archivo.
        { role: 'user', content: JSON.stringify(mundo) },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!respuesta.ok) {
    const error = new Error(`El servicio de texto respondio ${respuesta.status}.`);
    error.status = respuesta.status;
    error.retryAfter = respuesta.headers.get('retry-after');
    throw error;
  }

  const datos = await respuesta.json();
  const contenido = datos?.choices?.[0]?.message?.content;

  // paso 2.5: validar que la respuesta no venga vacia.
  if (!contenido || contenido.trim() === '') {
    const error = new Error('El modelo de texto devolvio una respuesta vacia.');
    error.code = 'RESPUESTA_VACIA';
    throw error;
  }

  const limpio = limpiarVerso(contenido);
  if (limpio === '') {
    const error = new Error('El modelo de texto devolvio una respuesta vacia.');
    error.code = 'RESPUESTA_VACIA';
    throw error;
  }

  return recortarVerso(limpio);
}

// paso 2.6: guardar y leer el verso en versos/mundo_<id>.txt.
function guardarVerso(id, verso) {
  if (!fs.existsSync(RUTA_VERSOS)) {
    fs.mkdirSync(RUTA_VERSOS, { recursive: true });
  }
  const ruta = rutaVerso(id);
  fs.writeFileSync(ruta, verso, 'utf-8');
  return ruta;
}

function leerVerso(ruta) {
  return fs.readFileSync(ruta, 'utf-8').trim();
}

module.exports = {
  escribirVerso,
  guardarVerso,
  leerVerso,
  rutaVerso,
  RUTA_VERSOS,
  MAXIMO_CARACTERES,
};
