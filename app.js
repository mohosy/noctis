const packetsInput = document.getElementById("packets");
const intensityInput = document.getElementById("intensity");
const thresholdInput = document.getElementById("threshold");
const runBtn = document.getElementById("run");
const burstBtn = document.getElementById("burst");

const packetsVal = document.getElementById("packetsVal");
const intensityVal = document.getElementById("intensityVal");
const thresholdVal = document.getElementById("thresholdVal");

const precisionText = document.getElementById("precision");
const recallText = document.getElementById("recall");
const f1Text = document.getElementById("f1");
const riskText = document.getElementById("risk");

const riskCanvas = document.getElementById("riskCanvas");
const matrixCanvas = document.getElementById("matrixCanvas");
const rctx = riskCanvas.getContext("2d");
const mctx = matrixCanvas.getContext("2d");

let stream = [];
let confusion = { tp: 0, fp: 0, fn: 0, tn: 0 };

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function synthPacket(baseIntensity) {
  const attack = Math.random() < baseIntensity;
  const bytes = attack ? rand(800, 1700) : rand(80, 900);
  const burst = attack ? rand(0.5, 1.2) : rand(0, 0.6);
  const entropy = attack ? rand(4.6, 7.6) : rand(3.2, 6.1);
  const portSkew = attack ? rand(0.65, 1.4) : rand(0.1, 0.8);

  // Weighted score approximating a lightweight IDS feature model.
  const risk = (bytes / 1500) * 0.35 + burst * 0.25 + (entropy / 8) * 0.22 + portSkew * 0.18;

  return {
    attack,
    risk,
  };
}

function runBatch(extraBurst = 0) {
  const n = Number(packetsInput.value);
  const intensity = Math.min(1, Number(intensityInput.value) + extraBurst);
  const threshold = Number(thresholdInput.value);

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  let riskSum = 0;

  stream = [];

  for (let i = 0; i < n; i += 1) {
    const pkt = synthPacket(intensity);
    const pred = pkt.risk >= threshold;

    if (pred && pkt.attack) tp += 1;
    else if (pred && !pkt.attack) fp += 1;
    else if (!pred && pkt.attack) fn += 1;
    else tn += 1;

    riskSum += pkt.risk;
    stream.push(pkt.risk);
  }

  confusion = { tp, fp, fn, tn };

  const precision = tp / Math.max(1, tp + fp);
  const recall = tp / Math.max(1, tp + fn);
  const f1 = (2 * precision * recall) / Math.max(1e-9, precision + recall);

  precisionText.textContent = `${(precision * 100).toFixed(1)}%`;
  recallText.textContent = `${(recall * 100).toFixed(1)}%`;
  f1Text.textContent = f1.toFixed(3);
  riskText.textContent = (riskSum / n).toFixed(3);

  drawRisk();
  drawMatrix();
}

function drawRisk() {
  const w = riskCanvas.width;
  const h = riskCanvas.height;
  rctx.clearRect(0, 0, w, h);
  rctx.fillStyle = "#070c1a";
  rctx.fillRect(0, 0, w, h);

  if (!stream.length) return;

  const maxVal = Math.max(...stream, 1.5);
  const minVal = 0;
  const sx = (i) => 20 + (i / (stream.length - 1)) * (w - 40);
  const sy = (v) => h - 20 - ((v - minVal) / (maxVal - minVal + 1e-9)) * (h - 40);

  rctx.strokeStyle = "rgba(154,190,255,0.26)";
  for (let i = 0; i <= 5; i += 1) {
    const y = 20 + (i / 5) * (h - 40);
    rctx.beginPath();
    rctx.moveTo(20, y);
    rctx.lineTo(w - 20, y);
    rctx.stroke();
  }

  rctx.beginPath();
  stream.forEach((v, i) => {
    const x = sx(i);
    const y = sy(v);
    if (i === 0) rctx.moveTo(x, y);
    else rctx.lineTo(x, y);
  });
  rctx.strokeStyle = "#8fc2ff";
  rctx.lineWidth = 1.5;
  rctx.stroke();

  const t = Number(thresholdInput.value);
  const ty = sy(t);
  rctx.strokeStyle = "#ffb58f";
  rctx.setLineDash([8, 6]);
  rctx.beginPath();
  rctx.moveTo(20, ty);
  rctx.lineTo(w - 20, ty);
  rctx.stroke();
  rctx.setLineDash([]);
}

function drawMatrix() {
  const w = matrixCanvas.width;
  const h = matrixCanvas.height;
  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = "#070c1a";
  mctx.fillRect(0, 0, w, h);

  const total = confusion.tp + confusion.fp + confusion.fn + confusion.tn;
  const cells = [
    { label: "TP", val: confusion.tp, x: 0, y: 0, c: "#84e7b8" },
    { label: "FP", val: confusion.fp, x: 1, y: 0, c: "#ffc29c" },
    { label: "FN", val: confusion.fn, x: 0, y: 1, c: "#ffe08b" },
    { label: "TN", val: confusion.tn, x: 1, y: 1, c: "#8fb6ff" },
  ];

  const cellW = (w - 80) / 2;
  const cellH = (h - 60) / 2;

  cells.forEach((cell) => {
    const x = 40 + cell.x * cellW;
    const y = 20 + cell.y * cellH;
    mctx.fillStyle = cell.c;
    mctx.globalAlpha = 0.22 + (total ? cell.val / total : 0) * 0.7;
    mctx.fillRect(x, y, cellW - 8, cellH - 8);
    mctx.globalAlpha = 1;

    mctx.strokeStyle = "rgba(220,236,255,0.38)";
    mctx.strokeRect(x, y, cellW - 8, cellH - 8);

    mctx.fillStyle = "#dce9ff";
    mctx.font = "bold 15px monospace";
    mctx.fillText(cell.label, x + 12, y + 24);
    mctx.font = "14px monospace";
    mctx.fillText(String(cell.val), x + 12, y + 46);
  });
}

function syncLabels() {
  packetsVal.textContent = packetsInput.value;
  intensityVal.textContent = Number(intensityInput.value).toFixed(2);
  thresholdVal.textContent = Number(thresholdInput.value).toFixed(2);
}

[packetsInput, intensityInput, thresholdInput].forEach((el) => {
  el.addEventListener("input", syncLabels);
});

runBtn.addEventListener("click", () => runBatch(0));
burstBtn.addEventListener("click", () => runBatch(0.2));

syncLabels();
runBatch(0);
