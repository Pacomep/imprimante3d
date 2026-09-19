const express = require('express');
const WebSocket = require('ws');
const http = require('http');

const app = express();
const PORT = 3000;
const PRINTER_WS_URL = 'ws://192.168.1.26:9999';
const PRINTER_HTTP_HOST = '192.168.1.26';
const PRINTER_TIMEOUT = 5000;

class PrinterError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'PrinterError';
    this.code = code;
    this.cause = cause;
  }
}

function sendToPrinter(requestBody) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(PRINTER_WS_URL);
    let settled = false;
    const isObjectsRequest = requestBody.params && requestBody.params.reqPrintObjects;
    const isFilesRequest = requestBody.params && requestBody.params.reqGcodeFile;
    const isActionRequest = requestBody.method === 'set';

    const finish = (callback, value) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timeout);
      socket.close();
      callback(value);
    };

    const timeout = setTimeout(() => {
      socket.terminate();
      finish(reject, new PrinterError(
        'PRINTER_TIMEOUT',
        'L’imprimante est peut-être éteinte, déconnectée ou ne répond pas dans le délai imparti. Vérifiez son alimentation et le réseau.'
      ));
    }, PRINTER_TIMEOUT);

    socket.once('open', () => {
      socket.send(JSON.stringify(requestBody));
    });

    socket.on('message', (message) => {
      try {
        const response = JSON.parse(message.toString());

        if (response.err && Number(response.err.errcode) > 0) {
          return finish(reject, new PrinterError(
            'PRINTER_FIRMWARE_ERROR',
            `Erreur firmware ${response.err.errcode} (${response.err.key || 'inconnue'})`
          ));
        }

        const isStateResponse = typeof response.nozzleTemp !== 'undefined' && typeof response.curPosition !== 'undefined';
        const isObjectsResponse = typeof response.objects !== 'undefined' || typeof response.excluded_objects !== 'undefined';
        const isFilesResponse = typeof response.retGcodeFileInfo !== 'undefined';

        if ((isObjectsRequest && !isObjectsResponse) || (isFilesRequest && !isFilesResponse) || (!isObjectsRequest && !isFilesRequest && !isActionRequest && !isStateResponse)) {
          return;
        }

        finish(resolve, response);
      } catch (error) {
        finish(reject, new PrinterError(
          'PRINTER_PROTOCOL',
          'Le firmware de l’imprimante a envoyé une réponse JSON invalide.'
        ));
      }
    });

    socket.once('error', (error) => {
      const message = error.code === 'ECONNREFUSED'
        ? 'L’imprimante est éteinte ou le service WebSocket est inaccessible sur 192.168.1.26:9999.'
        : `Connexion impossible à l’imprimante : ${error.message}`;
      finish(reject, new PrinterError('PRINTER_OFFLINE', message, error));
    });
  });
}

function uploadToPrinter(filename, contentType, body) {
  return new Promise((resolve, reject) => {
    const request = http.request({
      hostname: PRINTER_HTTP_HOST,
      port: 80,
      path: `/upload/${encodeURIComponent(filename)}`,
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        'Content-Length': body.length
      },
      timeout: PRINTER_TIMEOUT
    }, (response) => {
      const chunks = [];

      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode || 502,
        contentType: response.headers['content-type'] || 'application/json',
        body: Buffer.concat(chunks)
      }));
    });

    request.on('timeout', () => request.destroy(new Error('Délai dépassé pendant l’upload')));
    request.on('error', reject);
    request.end(body);
  });
}

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

app.post('/upload/:filename', express.raw({ type: 'multipart/form-data', limit: '100mb' }), async (req, res) => {
  const filename = req.params.filename;

  if (!/^[-\w .()[\]+]+\.gcode$/i.test(filename) || filename.includes('..')) {
    return res.status(400).json({
      error: 'Nom de fichier G-code invalide',
      code: 'UPLOAD_INVALID_FILENAME'
    });
  }

  try {
    const printerResponse = await uploadToPrinter(filename, req.headers['content-type'], req.body);
    res.status(printerResponse.status);
    res.setHeader('Content-Type', printerResponse.contentType);
    return res.send(printerResponse.body);
  } catch (error) {
    return res.status(503).json({
      error: 'Impossible d’envoyer le fichier à l’imprimante',
      code: 'UPLOAD_PRINTER_OFFLINE',
      details: error.message
    });
  }
});

app.use(express.json());

app.post('/api', async (req, res) => {
  try {
    const responseJson = await sendToPrinter(req.body);
    return res.status(200).json(responseJson);
  } catch (error) {
    console.error(`Erreur de communication avec l’imprimante : ${error.message}`);
    return res.status(error.code === 'PRINTER_FIRMWARE_ERROR' ? 409 : 503).json({
      error: error.message,
      code: error.code || 'PRINTER_UNKNOWN',
      details: error.message
    });
  }
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Le corps de la requête doit être un JSON valide'
    });
  }

  return next(error);
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Proxy imprimante disponible sur http://127.0.0.1:${PORT}`);
});
