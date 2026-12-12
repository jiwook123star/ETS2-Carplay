/**
 * Rear Camera & Dynamic Steering PAS Renderer
 * - 핸들 조향각(-45°~+45°)에 연동되는 빨강/노랑/초록 원근 궤적
 * - 우측 상단 PDC(주차 거리 센서) 레이더 HUD
 * - OBS 가상카메라 / 웹캠 실시간 비디오 스트림 지원
 */
export const RearCam = (() => {
  let canvas = null;
  let ctx = null;
  let video = null;
  let liveStream = null;
  let usingVideo = false;
  let lastAngle = 0;

  function init(canvasId, videoId) {
    canvas = document.getElementById(canvasId);
    video = document.getElementById(videoId);
    ctx = canvas.getContext('2d');
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(lastAngle);
  }

  function drawSimulatedYard(w, h) {
    const horizon = h * 0.34;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#090d16');
    sky.addColorStop(1, '#1a2334');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);

    // 물류창고 실루엣
    ctx.fillStyle = '#111827';
    ctx.fillRect(w * 0.08, horizon - 52, w * 0.84, 52);
    ctx.fillStyle = 'rgba(255, 214, 10, 0.22)';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(w * (0.16 + i * 0.15), horizon - 38, 36, 12);
    }

    // 아스팔트 노면
    const road = ctx.createLinearGradient(0, horizon, 0, h);
    road.addColorStop(0, '#1f2532');
    road.addColorStop(0.55, '#151923');
    road.addColorStop(1, '#0b0d13');
    ctx.fillStyle = road;
    ctx.fillRect(0, horizon, w, h - horizon);

    // 도크 주차선 원근선
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * 56, horizon);
      ctx.lineTo(w * 0.5 + i * 265, h);
      ctx.stroke();
    }

    // 광각 비네팅 효과
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 하단 트럭 범퍼 곡선
    ctx.fillStyle = 'rgba(5, 7, 11, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.5, h - 32, w, h);
    ctx.closePath();
    ctx.fill();
  }

  function project(w, h, side, t, angleDeg) {
    const bottomY = h * 0.94;
    const topY = h * 0.40;
    const depth = Math.pow(t, 0.82);
    const y = bottomY - (bottomY - topY) * depth;

    const halfW = (w * 0.29) + ((w * 0.125) - (w * 0.29)) * depth;
    const rad = (angleDeg * Math.PI) / 180;
    const curveX = Math.sin(rad) * (w * 0.44) * Math.pow(t, 1.85);

    return { x: w * 0.5 + side * halfW + curveX, y };
  }

  function drawBand(w, h, t0, t1, angleDeg, color, lineW) {
    const steps = 18;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;

    [-1, 1].forEach(side => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = t0 + (t1 - t0) * (i / steps);
        const pt = project(w, h, side, t, angleDeg);
        i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    });

    const pL = project(w, h, -1, t1, angleDeg);
    const pR = project(w, h, 1, t1, angleDeg);
    ctx.beginPath();
    if (t1 <= 0.3) {
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
    } else {
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pL.x + (pR.x - pL.x) * 0.24, pL.y);
      ctx.moveTo(pR.x, pR.y);
      ctx.lineTo(pR.x - (pR.x - pL.x) * 0.24, pR.y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // 우측 하단 위 미니 PDC(주차 거리 센서) 탑뷰 HUD
  function drawPDCRadar(w, h, angleDeg) {
    const boxW = 104;
    const boxH = 148;
    const x = w - boxW - 18;
    const y = h - boxH - 64;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 26, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 16);
    ctx.fill();
    ctx.stroke();

    const cx = x + boxW / 2;
    // 트럭 탑뷰 실루엣
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.roundRect(cx - 18, y + 18, 36, 62, 7);
    ctx.fill();
    ctx.fillStyle = '#0a84ff';
    ctx.fillRect(cx - 13, y + 24, 26, 10);

    // 후방 센서 아크 (조향각에 따라 좌/우 경고 강조)
    const arcs = [
      { r: 22, color: '#ff453a', active: Math.abs(angleDeg) > 32 },
      { r: 34, color: '#ffd60a', active: Math.abs(angleDeg) > 15 },
      { r: 46, color: '#30d158', active: true }
    ];
    arcs.forEach(a => {
      ctx.beginPath();
      ctx.arc(cx, y + 84, a.r, Math.PI * 0.2, Math.PI * 0.8);
      ctx.strokeStyle = a.active ? a.color : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    });

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '700 10px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PDC SENSOR', cx, y + boxH - 10);
    ctx.restore();
  }

  function draw(angleDeg = 0) {
    lastAngle = angleDeg;
    if (!canvas || !ctx) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (!w || !h) return;

    ctx.clearRect(0, 0, w, h);
    if (!usingVideo) drawSimulatedYard(w, h);

    // 정적 직진 가이드(점선)
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    [-1, 1].forEach(side => {
      const p0 = project(w, h, side, 0, 0);
      const p1 = project(w, h, side, 1, 0);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    });
    ctx.restore();

    // 동적 중앙 궤적
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const pt = project(w, h, 0, i / 20, angleDeg);
      i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    // 동적 조향 궤적: 빨강(0.5m) / 노랑(1.5m) / 초록(3.0m)
    drawBand(w, h, 0.00, 0.28, angleDeg, '#ff3b30', 6);
    drawBand(w, h, 0.29, 0.64, angleDeg, '#ffd60a', 5);
    drawBand(w, h, 0.65, 1.00, angleDeg, '#30d158', 4);

    // 거리 표기
    ctx.font = '700 12px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    [
      { t: 0.28, txt: '0.5m STOP', color: '#ff6961' },
      { t: 0.64, txt: '1.5m', color: '#ffd60a' },
      { t: 1.00, txt: '3.0m', color: '#30d158' }
    ].forEach(lb => {
      const pt = project(w, h, 1, lb.t, angleDeg);
      ctx.fillStyle = lb.color;
      ctx.fillText(lb.txt, pt.x + 12, pt.y + 4);
    });

    drawPDCRadar(w, h, angleDeg);
  }

  async function toggleLiveCamera(btnEl) {
    if (usingVideo && liveStream) {
      liveStream.getTracks().forEach(t => t.stop());
      liveStream = null;
      usingVideo = false;
      video.style.display = 'none';
      if (btnEl) btnEl.textContent = 'OBS 가상카메라 / 웹캠';
      draw(lastAngle);
      return;
    }

    try {
      liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      video.srcObject = liveStream;
      video.style.display = 'block';
      usingVideo = true;
      if (btnEl) btnEl.textContent = '카메라 연결됨 (해제)';
      draw(lastAngle);
    } catch {
      alert('연결 가능한 웹캠/OBS 가상 카메라가 없거나 권한이 거부되었습니다. 시뮬레이션 화면으로 유지합니다.');
    }
  }

  return { init, resize, draw, toggleLiveCamera };
})();
