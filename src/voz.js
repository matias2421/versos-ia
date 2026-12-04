// src/voz.js
// Responsabilidad: enviar el verso al modelo de voz (texto a voz) y devolver
// los BYTES del audio, mas guardarlo en la carpeta audios/.

const fs = require('fs');
const path = require('path');

const RUTA_AUDIOS = path.join(__dirname, '..', 'audios');
const MAXIMO_CARACTERES = 200;

function rutaAudio(id) {
  return path.join(RUTA_AUDIOS, `mundo_${id}.wav`);
}

// Crea el error con los datos del fallo. Traducirlo al espanol es trabajo de
// index.js, que lee estas propiedades.
function fallo(mensaje, datos = {}) {
  const error = new Error(mensaje);
  error.code = datos.code;
  error.status = datos.status;
  error.retryAfter = datos.retryAfter;
  return error;
}

// paso 3.1: cada servicio pide campos distintos. Cloudflare lleva el modelo
// dentro de la URL; Groq usa el formato compatible con OpenAI.
function cuerpoDePeticion(verso) {
  const voz = process.env.VOZ_NOMBRE;
  return (process.env.VOZ_URL || '').includes('cloudflare.com')
    ? { text: verso, speaker: voz, encoding: 'linear16', container: 'wav' }
    : { model: process.env.VOZ_MODELO, input: verso, voice: voz, response_format: 'wav' };
}

// paso 3.2: saca el audio de un JSON, donde viaja como texto base64.
// base64 es una forma de escribir bytes binarios como texto ASCII.
function sacarBase64(datos) {
  const texto = datos?.result?.audio || datos?.audio || datos?.result;
  if (typeof texto !== 'string' || texto === '') {
    throw fallo('La respuesta del servicio de voz no trae el audio.', { code: 'SIN_AUDIO' });
  }
  return texto;
}

// paso 3.3: pedir el audio. Un audio es binario: no se lee como texto.
async function generarVoz(verso) {
  const url = process.env.VOZ_URL;
  const clave = (process.env.VOZ_API_KEY || '').trim();

  if (!url || !clave || clave.includes('pega_aqui')) {
    throw fallo('Falta la configuracion del servicio de voz. Revisa VOZ_URL y VOZ_API_KEY en el archivo .env.', { code: 'CONFIGURACION' });
  }
  if (verso.length > MAXIMO_CARACTERES) {
    throw fallo(`El verso supera los ${MAXIMO_CARACTERES} caracteres que admite el servicio de voz.`, { status: 400 });
  }

  const respuesta = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
    body: JSON.stringify(cuerpoDePeticion(verso)),
    signal: AbortSignal.timeout(60000), // generar audio tarda mas que generar texto
  });

  if (!respuesta.ok) {
    // Se lee el cuerpo del error para distinguir el caso de los terminos del
    // modelo, que Groq exige aceptar una vez antes del primer uso.
    const detalle = await respuesta.text();
    throw detalle.includes('terms')
      ? fallo('El modelo de voz exige aceptar sus terminos antes del primer uso. Entra en la consola del servicio, abre el modelo y acepta los terminos.', { code: 'TERMINOS' })
      : fallo(`El servicio de voz respondio ${respuesta.status}.`, {
          status: respuesta.status,
          retryAfter: respuesta.headers.get('retry-after'),
        });
  }

  // paso 3.4: el audio llega como bytes o, segun el servicio, como texto
  // base64 dentro de un JSON. El content-type dice cual de los dos casos es.
  const esJson = (respuesta.headers.get('content-type') || '').startsWith('application/json');
  const bytes = esJson
    ? Buffer.from(sacarBase64(await respuesta.json()), 'base64')
    : Buffer.from(await respuesta.arrayBuffer());

  // paso 3.5: validar que sean bytes de audio y no un mensaje de error.
  if (bytes.length === 0) {
    throw fallo('El servicio de voz devolvio un audio vacio.', { code: 'AUDIO_VACIO' });
  }
  if (bytes.toString('ascii', 0, 4) !== 'RIFF') {
    throw fallo('Lo recibido no es un archivo WAV valido (no empieza por la marca RIFF). No se guardo nada.', { code: 'AUDIO_INVALIDO' });
  }

  return bytes;
}

// paso 3.6: guardar los bytes TAL CUAL, sin pasar 'utf-8'.
function guardarAudio(id, bytes) {
  fs.mkdirSync(RUTA_AUDIOS, { recursive: true });
  const ruta = rutaAudio(id);
  fs.writeFileSync(ruta, bytes);
  return ruta;
}

module.exports = { generarVoz, guardarAudio, rutaAudio, RUTA_AUDIOS };
