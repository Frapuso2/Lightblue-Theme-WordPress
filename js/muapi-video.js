/**
 * muapi.ai – Video generation integration (free tier)
 *
 * Flow:
 *  1. POST /api/v1/{model}  → { request_id }
 *  2. Poll GET /api/v1/request/{id} every 5 s until status === "completed"
 *  3. Render the video URL from outputs[0]
 */

const MUAPI_BASE = 'https://api.muapi.ai/api/v1';
const POLL_INTERVAL_MS = 5000;
const POLL_MAX_ATTEMPTS = 120; // 10 min max

function saveApiKey(key) {
  if (key) localStorage.setItem('muapi_key', key);
}

function loadApiKey() {
  return localStorage.getItem('muapi_key') || '';
}

// Pre-fill API key from localStorage on page load
document.addEventListener('DOMContentLoaded', function () {
  var input = document.getElementById('api-key');
  if (input) input.value = loadApiKey();
});

function setStatus(message, type, showSpinner) {
  var box = document.getElementById('status-box');
  box.style.display = 'block';
  box.className = 'info'; // reset
  box.className = type || 'info';
  box.innerHTML = (showSpinner ? '<span class="spinner"></span>' : '') + message;
}

function clearStatus() {
  var box = document.getElementById('status-box');
  box.style.display = 'none';
  box.innerHTML = '';
}

function showVideo(url) {
  var result = document.getElementById('video-result');
  var player = document.getElementById('video-player');
  var link = document.getElementById('download-link');
  player.src = url;
  link.href = url;
  result.style.display = 'block';
  player.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function pollRequest(requestId, apiKey, attempt) {
  attempt = attempt || 0;
  if (attempt >= POLL_MAX_ATTEMPTS) {
    setStatus('Timeout: il video impiega troppo tempo. Riprova più tardi.', 'error', false);
    document.getElementById('btn-generate').disabled = false;
    return;
  }

  var elapsed = Math.round((attempt * POLL_INTERVAL_MS) / 1000);
  setStatus('Generazione in corso… ' + elapsed + 's', 'info', true);

  try {
    var res = await fetch(MUAPI_BASE + '/request/' + requestId, {
      headers: { 'x-api-key': apiKey }
    });

    if (!res.ok) {
      var err = await res.json().catch(function () { return {}; });
      setStatus('Errore durante il polling: ' + (err.message || res.status), 'error', false);
      document.getElementById('btn-generate').disabled = false;
      return;
    }

    var data = await res.json();

    if (data.status === 'completed') {
      var videoUrl = (data.outputs && data.outputs[0]) ? data.outputs[0] : null;
      if (!videoUrl) {
        setStatus('Completato, ma nessun URL video trovato nella risposta.', 'error', false);
      } else {
        setStatus('Video generato con successo!', 'ok', false);
        showVideo(videoUrl);
      }
      document.getElementById('btn-generate').disabled = false;
      return;
    }

    if (data.status === 'failed') {
      setStatus('Generazione fallita: ' + (data.error || 'errore sconosciuto'), 'error', false);
      document.getElementById('btn-generate').disabled = false;
      return;
    }

    // Still pending/processing – schedule next poll
    setTimeout(function () {
      pollRequest(requestId, apiKey, attempt + 1);
    }, POLL_INTERVAL_MS);

  } catch (e) {
    setStatus('Errore di rete durante il polling: ' + e.message, 'error', false);
    document.getElementById('btn-generate').disabled = false;
  }
}

async function generateVideo() {
  var apiKey = document.getElementById('api-key').value.trim();
  var prompt  = document.getElementById('prompt').value.trim();
  var model   = document.getElementById('model').value;
  var aspect  = document.getElementById('aspect').value;
  var duration = parseInt(document.getElementById('duration').value, 10);

  if (!apiKey) {
    setStatus('Inserisci la tua API key muapi per continuare.', 'error', false);
    return;
  }
  if (!prompt) {
    setStatus('Scrivi una descrizione per il video prima di generare.', 'error', false);
    return;
  }

  saveApiKey(apiKey);

  document.getElementById('btn-generate').disabled = true;
  document.getElementById('video-result').style.display = 'none';
  setStatus('Invio della richiesta…', 'info', true);

  var body = {
    prompt: prompt,
    aspect_ratio: aspect,
    duration: duration
  };

  try {
    var res = await fetch(MUAPI_BASE + '/' + model, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey
      },
      body: JSON.stringify(body)
    });

    var data = await res.json();

    if (!res.ok) {
      setStatus('Errore API: ' + (data.message || data.error || res.status), 'error', false);
      document.getElementById('btn-generate').disabled = false;
      return;
    }

    var requestId = data.request_id || data.id;
    if (!requestId) {
      setStatus('Risposta inattesa dal server (nessun request_id).', 'error', false);
      document.getElementById('btn-generate').disabled = false;
      return;
    }

    setStatus('Richiesta accettata (ID: ' + requestId + '). Attendo la generazione…', 'info', true);
    setTimeout(function () {
      pollRequest(requestId, apiKey, 0);
    }, POLL_INTERVAL_MS);

  } catch (e) {
    setStatus('Errore di rete: ' + e.message, 'error', false);
    document.getElementById('btn-generate').disabled = false;
  }
}
