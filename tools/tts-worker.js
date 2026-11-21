// Used only by tools/make-narration.html: neural text-to-speech (Kokoro, open source) in a worker.
let tts = null;

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      const { KokoroTTS } = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm');
      const files = {};
      tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: m.dtype || 'fp32',
        device: m.device || 'webgpu',
        progress_callback: (p) => {
          if (p.status === 'progress' && p.file) {
            files[p.file] = { l: p.loaded, t: p.total };
            let l = 0, t = 0;
            for (const f in files) { l += files[f].l; t += files[f].t; }
            self.postMessage({ type: 'progress', loaded: l, total: t });
          }
        },
      });
      self.postMessage({ type: 'ready' });
    } else if (m.type === 'gen') {
      const a = await tts.generate(m.text, { voice: m.voice, speed: m.speed || 1 });
      const samples = a.audio;
      self.postMessage({ type: 'audio', id: m.id, samples, rate: a.sampling_rate }, [samples.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) });
  }
};
