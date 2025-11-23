"use client";
import { useEffect, useMemo, useRef, useState } from "react";

function generateSpanishScript({ nombre, nicho, tono, objetivos, puntosClave }) {
  const sentences = [];
  const toneSnippet = tono === "inspirador" ? "inspirador" : tono === "profesional" ? "profesional" : "cercano";

  sentences.push(`Hola, soy ${nombre}.`);
  sentences.push(`Ayudo en ${nicho} con un enfoque ${toneSnippet}.`);
  if (objetivos?.trim()) sentences.push(`Mi objetivo: ${objetivos.trim()}.`);
  if (puntosClave?.trim()) sentences.push(`Mis pilares: ${puntosClave.trim()}.`);
  sentences.push("Si te interesa, conecta conmigo y empecemos hoy.");
  return sentences;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width/2, height/2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function createGradientBackground(ctx, w, h, colorA, colorB) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, colorA);
  grad.addColorStop(1, colorB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function hsl(h, s, l) { return `hsl(${h} ${s}% ${l}%)`; }

export default function VideoGenerator() {
  const [nombre, setNombre] = useState("");
  const [nicho, setNicho] = useState("");
  const [tono, setTono] = useState("cercano");
  const [objetivos, setObjetivos] = useState("");
  const [puntosClave, setPuntosClave] = useState("");
  const [colorBase, setColorBase] = useState("#60a5fa");
  const [logoFile, setLogoFile] = useState(null);
  const [fotoFile, setFotoFile] = useState(null);

  const [generando, setGenerando] = useState(false);
  const [videoUrl, setVideoUrl] = useState(null);
  const [status, setStatus] = useState("");

  const canvasRef = useRef(null);
  const videoPreviewRef = useRef(null);

  const slides = useMemo(() => {
    const texto = generateSpanishScript({ nombre: nombre || "Tu nombre", nicho: nicho || "tu nicho", tono, objetivos, puntosClave });
    // 5 slides max; distribute sentences
    const groups = [];
    const maxPerSlide = 2;
    for (let i = 0; i < texto.length; i += maxPerSlide) {
      groups.push(texto.slice(i, i + maxPerSlide));
    }
    return groups.slice(0, 5);
  }, [nombre, nicho, tono, objetivos, puntosClave]);

  async function fileToImage(file) {
    if (!file) return null;
    const url = URL.createObjectURL(file);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  async function generate() {
    if (!canvasRef.current) return;
    if (!("MediaRecorder" in window)) {
      alert("Tu navegador no soporta MediaRecorder. Usa Firefox o Chrome.");
      return;
    }
    setGenerando(true);
    setVideoUrl(null);
    setStatus("Preparando recursos...");

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const width = 1280; const height = 720; // 720p
    canvas.width = width; canvas.height = height;

    const logoImg = await fileToImage(logoFile);
    const fotoImg = await fileToImage(fotoFile);

    // Create audio mix (soft ambient pad + subtle pulse)
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const destination = audioCtx.createMediaStreamDestination();

    // Ambient pad
    const pad = audioCtx.createOscillator();
    pad.type = "sine";
    pad.frequency.value = 220; // A3 base
    const padGain = audioCtx.createGain();
    padGain.gain.value = 0.04; // low volume
    pad.connect(padGain).connect(destination);
    pad.start();

    // Pulse
    const pulse = audioCtx.createOscillator();
    pulse.type = "triangle";
    pulse.frequency.value = 2.0; // 2 Hz pulsing
    const pulseGain = audioCtx.createGain();
    pulseGain.gain.value = 0.06;
    // Use pulse to modulate another gain on a higher tone
    const tone = audioCtx.createOscillator();
    tone.type = "sawtooth";
    tone.frequency.value = 440; // A4
    const toneGain = audioCtx.createGain();
    toneGain.gain.value = 0.0; // will be modulated

    // Modulation using setValueAtTime in loop (simple LFO)
    pulse.connect(pulseGain);
    tone.connect(toneGain).connect(destination);
    pulse.start();
    tone.start();

    // Combine canvas + audio
    const fps = 30;
    const canvasStream = canvas.captureStream(fps);
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...destination.stream.getAudioTracks(),
    ]);

    const recorder = new MediaRecorder(combinedStream, { mimeType: "video/webm;codecs=vp9,opus" });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    const recordingPromise = new Promise((resolve) => { recorder.onstop = resolve; });

    recorder.start();

    const totalSlides = slides.length || 1;
    const secondsPerSlide = 4;
    const totalSeconds = totalSlides * secondsPerSlide + 2; // add 2s intro/outro
    const totalFrames = totalSeconds * fps;

    let frame = 0;

    function drawFrame(t) {
      // Compute base hues from chosen color
      const baseHue = 210; // default blue-ish
      // derive from colorBase hex if given
      let hue = baseHue;
      try {
        if (colorBase.startsWith("#") && (colorBase.length === 7 || colorBase.length === 4)) {
          const r = parseInt(colorBase.slice(1, 3), 16) || 64;
          const g = parseInt(colorBase.slice(3, 5), 16) || 128;
          const b = parseInt(colorBase.slice(5, 7), 16) || 250;
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          let h = 0; const d = max - min;
          if (d !== 0) {
            switch (max) {
              case r: h = ((g - b) / d) % 6; break;
              case g: h = (b - r) / d + 2; break;
              case b: h = (r - g) / d + 4; break;
            }
            h = Math.round(h * 60); if (h < 0) h += 360;
          }
          hue = h || baseHue;
        }
      } catch {}

      const w = width, hgt = height;

      // Animated gradient background
      const hue2 = (hue + 40) % 360;
      const lfo = 0.5 + 0.5 * Math.sin(t * 0.0008);
      const c1 = hsl(hue, 60, Math.round(18 + lfo * 6));
      const c2 = hsl(hue2, 70, Math.round(12 + (1 - lfo) * 10));
      createGradientBackground(ctx, w, hgt, c1, c2);

      // Subtle grid
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = "#ffffff";
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath(); ctx.moveTo(x + (t/50)%40, 0); ctx.lineTo(x + (t/50)%40, hgt); ctx.stroke();
      }
      for (let y = 0; y < hgt; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y + (t/50)%40); ctx.lineTo(w, y + (t/50)%40); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Foreground card
      const cardW = Math.min(900, w - 120);
      const cardH = Math.min(360, hgt - 200);
      const cardX = (w - cardW) / 2;
      const cardY = (hgt - cardH) / 2;
      ctx.fillStyle = "rgba(10, 15, 26, .75)";
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.12)";
      ctx.stroke();

      // Top-left badge
      const badge = `Marca Personal`;
      ctx.font = "16px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto";
      ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.fillText(badge, cardX + 16, cardY + 28);

      // Determine current slide
      const currentSlideIndex = Math.min(Math.floor(Math.max(0, t/1000 - 1) / secondsPerSlide), totalSlides - 1);
      const currentLines = slides[currentSlideIndex] || ["Tu mensaje aqu?"];

      // Title and lines
      ctx.textAlign = "left";
      ctx.fillStyle = "#e5e7eb";
      ctx.font = "700 34px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto";
      const title = nombre ? `${nombre}` : "Tu Nombre";
      ctx.fillText(title, cardX + 24, cardY + 72);

      ctx.font = "400 24px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto";
      const lineY0 = cardY + 120;
      const lineGap = 34;
      currentLines.forEach((line, i) => {
        // Fade-in animation per slide
        const slideStart = (1 + currentSlideIndex * secondsPerSlide) * 1000;
        const slideProgress = Math.min(1, Math.max(0, (t - slideStart) / 900));
        ctx.globalAlpha = 0.25 + 0.75 * slideProgress;
        ctx.fillText(line, cardX + 24, lineY0 + i * lineGap);
        ctx.globalAlpha = 1;
      });

      // Right side photo/avatar circle mask
      if (fotoImg) {
        const photoSize = Math.min(220, cardH - 60);
        const px = cardX + cardW - 24 - photoSize;
        const py = cardY + (cardH - photoSize) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px + photoSize/2, py + photoSize/2, photoSize/2, 0, Math.PI*2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(fotoImg, px, py, photoSize, photoSize);
        ctx.restore();
        // ring
        ctx.strokeStyle = "rgba(255,255,255,.35)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px + photoSize/2, py + photoSize/2, photoSize/2 + 2, 0, Math.PI*2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }

      // Bottom-left logo
      if (logoImg) {
        const s = 48;
        ctx.drawImage(logoImg, cardX + 20, cardY + cardH - s - 20, s, s);
      }

      // Call to action footer
      ctx.font = "600 18px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto";
      ctx.fillStyle = "#a7f3d0";
      const cta = "Conecta conmigo";
      ctx.fillText(cta, cardX + 24 + (logoImg ? 56 : 0), cardY + cardH - 24);

      // Animate tone-controlled ring in background subtly
      const ringR = 120 + 20 * Math.sin(t * 0.002);
      ctx.strokeStyle = "rgba(255,255,255,.15)";
      ctx.beginPath();
      ctx.arc(w - 140, 140, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Update audio tone gain with pulse LFO
      const lfo2 = 0.5 + 0.5 * Math.sin(t * 0.012);
      toneGain.gain.setTargetAtTime(0.02 * lfo2, audioCtx.currentTime, 0.05);
    }

    let rafId;
    const startedAt = performance.now();

    function tick() {
      const now = performance.now();
      frame++;
      drawFrame(now - startedAt);
      if (frame < totalFrames) {
        rafId = requestAnimationFrame(tick);
      } else {
        recorder.stop();
        cancelAnimationFrame(rafId);
      }
    }

    setStatus("Grabando v?deo...");
    tick();

    await recordingPromise;

    // Stop oscillators
    try { pad.stop(); } catch {}
    try { pulse.stop(); } catch {}
    try { tone.stop(); } catch {}

    const blob = new Blob(chunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    setVideoUrl(url);
    setStatus("V?deo listo");
    setGenerando(false);
  }

  useEffect(() => {
    if (videoUrl && videoPreviewRef.current) {
      videoPreviewRef.current.src = videoUrl;
    }
  }, [videoUrl]);

  return (
    <div className="grid">
      <div className="card">
        <div className="flex" style={{ justifyContent: "space-between" }}>
          <div className="badge">Gu?a para principiantes</div>
          {status ? <div className="small">{status}</div> : null}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <div>
            <div className="label">Nombre</div>
            <input className="input" placeholder="Ej: Ana L?pez" value={nombre} onChange={e=>setNombre(e.target.value)} />
          </div>
          <div>
            <div className="label">Nicho</div>
            <input className="input" placeholder="Ej: Marketing para emprendedores" value={nicho} onChange={e=>setNicho(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <div>
            <div className="label">Tono</div>
            <select className="select" value={tono} onChange={e=>setTono(e.target.value)}>
              <option value="cercano">Cercano</option>
              <option value="profesional">Profesional</option>
              <option value="inspirador">Inspirador</option>
            </select>
          </div>
          <div>
            <div className="label">Color principal</div>
            <input className="input" type="color" value={colorBase} onChange={e=>setColorBase(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <div>
            <div className="label">Objetivo</div>
            <input className="input" placeholder="Ej: Ayudar a lanzar tu marca en 30 d?as" value={objetivos} onChange={e=>setObjetivos(e.target.value)} />
          </div>
          <div>
            <div className="label">Puntos clave (separados por comas)</div>
            <input className="input" placeholder="Ej: claridad, constancia, comunidad" value={puntosClave} onChange={e=>setPuntosClave(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <div>
            <div className="label">Logo (opcional)</div>
            <input className="input" type="file" accept="image/*" onChange={e=>setLogoFile(e.target.files?.[0]||null)} />
            <div className="help">Se mostrar? en la esquina inferior izquierda.</div>
          </div>
          <div>
            <div className="label">Foto retrato (opcional)</div>
            <input className="input" type="file" accept="image/*" onChange={e=>setFotoFile(e.target.files?.[0]||null)} />
            <div className="help">Se recortar? en un c?rculo a la derecha.</div>
          </div>
        </div>
        <div className="hr" />
        <div className="footer">
          <div className="small">Duraci?n aproximada: {(slides.length*4+2)}s ? Formato: WebM (VP9 + Opus)</div>
          <div className="flex">
            <button className="button" disabled={generando} onClick={generate}>{generando?"Generando...":"Generar v?deo"}</button>
            {videoUrl && (
              <a className="button secondary" href={videoUrl} download={`video-marca-personal.webm`}>Descargar</a>
            )}
          </div>
        </div>
      </div>
      <div className="card">
        <div className="preview">
          <video ref={videoPreviewRef} controls style={{ width:"100%", height:"100%", borderRadius:12 }} />
        </div>
        <canvas ref={canvasRef} style={{ display:"none" }} />
        <div className="small" style={{ marginTop:10 }}>Consejo: prueba variaciones de tono, color y puntos clave hasta quedar satisfecho.</div>
      </div>
    </div>
  );
}
