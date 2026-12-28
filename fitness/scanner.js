// Barcode-Leser. Die Erkennung (zxing, WebAssembly) wird erst beim ersten Scan geladen.
let detector;
async function getDetector() {
  if (detector) return detector;
  if (!window.BarcodeDetectionAPI) {
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'vendor/barcode-detector.js'; s.onload = ok;
      s.onerror = () => { s.remove(); fail(new Error('Scanner konnte nicht geladen werden')); };
      document.head.append(s);
    });
  }
  const api = window.BarcodeDetectionAPI;
  api.prepareZXingModule({ overrides: { locateFile: (p) => new URL(`vendor/${p}`, document.baseURI).href } });
  detector = new api.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  return detector;
}

export async function scanImage(file) {
  const d = await getDetector();
  return (await d.detect(file))[0]?.rawValue || null;
}

/** Startet die Kamera im Video-Element. Gibt eine Stopp-Funktion zurück. */
export async function scanLive(video, onCode, signal) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Keine Kamera verfügbar');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  if (signal.aborted) return stop();
  signal.addEventListener('abort', stop);
  try {
    video.srcObject = stream;
    await video.play();
    const d = await getDetector();
    (async () => {
      let previous = null;
      while (!signal.aborted) {
        if (video.readyState >= 2) {
          const code = await d.detect(video).then((r) => r[0]?.rawValue, () => null);
          // Erst zwei gleiche Lesungen zählen, das verhindert Fehlscans
          if (code && code === previous && !signal.aborted) { stop(); onCode(code); return; }
          if (code) previous = code;
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
  } catch (e) { stop(); if (!signal.aborted) throw e; }
}
