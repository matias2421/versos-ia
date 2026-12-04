// src/voz.js
// Responsabilidad: enviar el verso al modelo de voz (texto a voz) y devolver
// los BYTES del audio, mas guardarlo en la carpeta audios/.

const fs = require('fs');
const path = require('path');

const RUTA_AUDIOS = path.join(__dirname, '..', 'audios');

function rutaAudio(id) {
  return path.join(RUTA_AUDIOS, `mundo_${id}.wav`);
}

// paso 3.1: armar el cuerpo segun el servicio elegido en el .env.
// Groq (Orpheus) y Cloudflare (Aura-2) piden campos distintos.
function cuerpoDePeticion(verso) {
  const url = process.env.VOZ_URL || '';
  const nombreVoz = process.env.VOZ_NOMBRE;

  if (url.includes('cloudflare.com')) {
    // Cloudflare Workers AI - Deepgram Aura-2 (el modelo va en la URL).
    return {
      text: verso,
      speaker: nombreVoz,
      encoding: 'linear16',
      container: 'wav',
    };
  }

  // Groq - Orpheus V1 English (formato compatible con OpenAI).
  return {
    model: process.env.VOZ_MODELO,
    input: verso,
    voice: nombreVoz,
    response_format: 'wav',
  };
}

// paso 3.2: pedir el audio. Un audio es binario: no se lee como texto.
async function generarVoz(verso) {
  const url = process.env.VOZ_URL;
  const clave = process.env.VOZ_API_KEY;

  if (!url || !clave || clave.trim() === '' || clave.includes('pega_aqui')) {
    const error = new Error(
      'Falta la configuracion del servicio de voz. Revisa VOZ_URL y VOZ_API_KEY en el archivo .env.'
    );
    error.code = 'CONFIGURACION';
    throw error;
  }

  if (verso.length > 200) {
    const error = new Error('El verso supera los 200 caracteres que admite el servicio de voz.');
    error.status = 400;
    throw error;
  }

  const respuesta = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${clave.trim()}`,
    },
    body: JSON.stringify(cuerpoDePeticion(verso)),
    // Generar audio tarda mas que generar texto.
    signal: AbortSignal.timeout(60000),
  });

  if (!respuesta.ok) {
    // Se lee el cuerpo del error para distinguir el caso de los terminos del
    // modelo, que Groq exige aceptar una vez antes del primer uso.
    const detalle = await respuesta.text();
    const error = new Error(`El servicio de voz respondio ${respuesta.status}.`);
    error.status = respuesta.status;
    error.retryAfter = respuesta.headers.get('retry-after');
    if (detalle.includes('terms')) {
      error.code = 'TERMINOS';
      error.message =
        'El modelo de voz exige aceptar sus terminos antes del primer uso. ' +
        'Entra en la consola del servicio, abre el modelo y acepta los terminos.';
    }
    throw error;
  }

  // paso 3.3: el audio puede llegar de dos formas. Se mira el content-type.
  const tipo = respuesta.headers.get('content-type') || '';
  let bytes;

  if (tipo.startsWith('application/json')) {
    // Caso alternativo: el audio viene como texto base64 dentro de un JSON.
    const datos = await respuesta.json();
    const textoBase64 =
      datos?.result?.audio || datos?.audio || datos?.result?.audio_base64 || datos?.result;
    if (typeof textoBase64 !== 'string' || textoBase64 === '') {
      const error = new Error('La respuesta del servicio de voz no trae el audio.');
      error.code = 'SIN_AUDIO';
      throw error;
    }
    // base64 es una forma de escribir bytes binarios como texto ASCII.
    bytes = Buffer.from(textoBase64, 'base64');
  } else {
    // Caso habitual: la API responde directamente con los bytes del audio.
    bytes = Buffer.from(await respuesta.arrayBuffer());
  }

  // paso 3.4: validar que sean bytes de audio y no un mensaje de error.
  if (!bytes || bytes.length === 0) {
    const error = new Error('El servicio de voz devolvio un audio vacio.');
    error.code = 'AUDIO_VACIO';
    throw error;
  }
  if (bytes.toString('ascii', 0, 4) !== 'RIFF') {
    const error = new Error(
      'Lo recibido no es un archivo WAV valido (no empieza por la marca RIFF). No se guardo nada.'
    );
    error.code = 'AUDIO_INVALIDO';
    throw error;
  }

  return bytes;
}

// paso 3.5: guardar los bytes TAL CUAL, sin pasar 'utf-8'.
function guardarAudio(id, bytes) {
  if (!fs.existsSync(RUTA_AUDIOS)) {
    fs.mkdirSync(RUTA_AUDIOS, { recursive: true });
  }
  const ruta = rutaAudio(id);
  fs.writeFileSync(ruta, bytes);
  return ruta;
}

module.exports = { generarVoz, guardarAudio, rutaAudio, RUTA_AUDIOS };
