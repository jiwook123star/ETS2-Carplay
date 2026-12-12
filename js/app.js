import { Telemetry } from './telemetry.js';
import { RearCam } from './camera.js';
import { MediaHub } from './media.js';

const ICON_GRID = `
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <rect x="3" y="4" width="4" height="4" rx="1.2"/><rect x="10" y="4" width="4" height="4" rx="1.2"/><rect x="17" y="4" width="4" height="4" rx="1.2"/>
    <rect x="3" y="10" width="4" height="4" rx="1.2"/><rect x="10" y="10" width="4" height="4" rx="1.2"/><rect x="17" y="10" width="4" height="4" rx="1.2"/>
    <rect x="3" y="16" width="4" height="4" rx="1.2"/><rect x="10" y="16" width="4" height="4" rx="1.2"/><rect x="17" y="16" width="4" height="4" rx="1.2"/>
  </svg>`;

const ICON_DASH = `
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <rect x="3" y="4" width="9" height="16" rx="2.5"/>
    <rect x="14" y="4" width="7" height="7" rx="2"/>
    <rect x="14" y="13" width="7" height="7" rx="2"/>
  </svg>`;

/* ============================================================================
   내비게이션 POI 데이터 (주유소 / 정비소 / 휴게소 / 차고지)
   ============================================================================ */
const POI_DATA = {
  default: {
    badge: '현재 운송 경로',
    title: '함부르크 물류터미널',
    road: 'A7 Autobahn',
    shield: 'A7',
    turnDist: '1.4 km',
    totalDist: '142 km',
    etaText: '1시간 52분',
    etaMin: 112,
    banner: '↱ 1.4 km 후 A7 우측 진출',
    pinX: 515, pinY: 36, pinColor: '#30d158',
    isPoi: false
  },
  fuel: {
    badge: '⛽ 경유지 안내 · 주유소',
    title: 'Shell 트럭 주유소 (A7)',
    road: 'A7 휴게소 진출로',
    shield: '⛽',
    turnDist: '850 m',
    totalDist: '4.2 km',
    etaText: '5분',
    etaMin: 5,
    banner: '⛽ 850 m 후 주유소 우측 진입',
    pinX: 435, pinY: 145, pinColor: '#ff9f0a',
    isPoi: true
  },
  service: {
    badge: '🔧 경유지 안내 · 정비소',
    title: 'Scania 공식 정비소',
    road: '함부르크 산업단지 2로',
    shield: '🔧',
    turnDist: '2.1 km',
    totalDist: '8.6 km',
    etaText: '11분',
    etaMin: 11,
    banner: '🔧 2.1 km 후 정비소 방면 우회전',
    pinX: 468, pinY: 98, pinColor: '#0a84ff',
    isPoi: true
  },
  rest: {
    badge: '🅿️ 경유지 안내 · 휴게소',
    title: 'Autohof 대형 트럭 휴게소',
    road: 'A7 졸음쉼터 / 수면구역',
    shield: '🅿️',
    turnDist: '600 m',
    totalDist: '2.1 km',
    etaText: '3분',
    etaMin: 3,
    banner: '🅿️ 600 m 후 휴게소 진입',
    pinX: 392, pinY: 205, pinColor: '#30d158',
    isPoi: true
  },
  garage: {
    badge: '🏠 경유지 안내 · 차고지',
    title: '함부르크 본사 차고지',
    road: '물류단지 중앙대로',
    shield: '🏠',
    turnDist: '3.8 km',
    totalDist: '15.4 km',
    etaText: '18분',
    etaMin: 18,
    banner: '🏠 3.8 km 후 차고지 방면 진입',
    pinX: 495, pinY: 62, pinColor: '#bf5af2',
    isPoi: true
  }
};

let currentView = 'dashboard';
let viewBeforeCam = 'dashboard';
let camOpenedByReverse = false;
let activePoi = 'default';
const TANK_CAPACITY_L = 1200;

function renderView() {
  document.querySelectorAll('.cp-view').forEach(v => {
    v.classList.toggle('active', v.id === `view-${currentView}`);
  });
  document.querySelectorAll('.dock-squircle').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === currentView);
  });
  document.getElementById('cp-home-toggle').innerHTML =
    currentView === 'dashboard' ? ICON_GRID : ICON_DASH;
}

function openView(view) {
  if (view === 'camera') {
    openRearCamera(false);
    return;
  }
  camOpenedByReverse = false;
  currentView = view;
  renderView();
}

function openRearCamera(isAuto = false) {
  if (currentView !== 'camera') viewBeforeCam = currentView;
  camOpenedByReverse = isAuto;
  currentView = 'camera';
  renderView();
  requestAnimationFrame(() => RearCam.resize());
}

function closeRearCamera() {
  camOpenedByReverse = false;
  currentView = viewBeforeCam || 'dashboard';
  renderView();
}

/* ============================================================================
   내비게이션 POI 전환 (지도 + 홈 대시보드 동시 업데이트)
   ============================================================================ */
function selectPoi(poiKey) {
  activePoi = POI_DATA[poiKey] ? poiKey : 'default';
  const p = POI_DATA[activePoi];

  // 지도 화면 갱신
  document.getElementById('map-route-badge').textContent = p.badge;
  document.getElementById('map-dest-title').textContent = p.title;
  document.getElementById('map-dest-road').textContent = p.road;
  document.getElementById('map-dest-dist').textContent = p.totalDist;
  document.getElementById('map-dest-eta').textContent = p.etaText;
  document.getElementById('map-banner-pill').textContent = p.banner;
  document.getElementById('btn-poi-reset').hidden = !p.isPoi;

  // 지도 핀 위치 & 색상 변경
  const pin = document.getElementById('map-poi-pin');
  pin.setAttribute('transform', `translate(${p.pinX}, ${p.pinY})`);
  pin.querySelectorAll('circle')[1].setAttribute('fill', p.pinColor);

  // POI 버튼 활성 상태
  document.querySelectorAll('.poi-btn[data-poi]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.poi === activePoi && p.isPoi);
  });

  // 홈 대시보드 턴바이턴 카드 동기화
  document.getElementById('dash-turn-header').classList.toggle('poi-mode', p.isPoi);
  document.getElementById('dash-turn-dist').textContent = p.turnDist;
  document.getElementById('dash-hwy-shield').textContent = p.shield;
  document.getElementById('dash-turn-dest').textContent = p.title;
  document.getElementById('dash-eta-time').textContent = p.etaText;
  document.getElementById('dash-eta-dist').textContent = p.totalDist;

  updateClock();
}

/* ============================================================================
   차량 앱: 스피커 사운드 중심 (Balance / Fader)
   ============================================================================ */
function initSoundPad() {
  const pad = document.getElementById('sound-pad');
  const reticle = document.getElementById('sound-reticle');
  const label = document.getElementById('sound-pos-label');
  let dragging = false;

  function applySoundPosition(normX, normY) {
    // normX, normY: 0.0 ~ 1.0
    const cx = Math.max(0.08, Math.min(0.92, normX));
    const cy = Math.max(0.08, Math.min(0.92, normY));
    reticle.style.left = `${cx * 100}%`;
    reticle.style.top = `${cy * 100}%`;

    // -10 ~ +10 스케일로 변환
    const bal = Math.round((cx - 0.5) * 20);
    const fad = Math.round((0.5 - cy) * 20);
    const balStr = bal === 0 ? '중앙' : bal < 0 ? `좌 ${Math.abs(bal)}` : `우 ${bal}`;
    const fadStr = fad === 0 ? '중앙' : fad > 0 ? `전방 ${fad}` : `후방 ${Math.abs(fad)}`;
    label.textContent = (bal === 0 && fad === 0) ? '전체 중앙 (0, 0)' : `${fadStr} · ${balStr}`;
  }

  function handlePointer(e) {
    const rect = pad.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    applySoundPosition(x, y);
  }

  pad.addEventListener('pointerdown', e => {
    dragging = true;
    pad.setPointerCapture(e.pointerId);
    handlePointer(e);
  });
  pad.addEventListener('pointermove', e => { if (dragging) handlePointer(e); });
  pad.addEventListener('pointerup', () => { dragging = false; });

  // 프리셋 버튼 (운전자 중심 / 전체 중앙 / 침대칸)
  document.querySelectorAll('[data-sound-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.soundPreset;
      document.querySelectorAll('[data-sound-preset]').forEach(b => b.classList.remove('primary'));
      btn.classList.add('primary');
      if (preset === 'driver') applySoundPosition(0.32, 0.34);
      else if (preset === 'rear') applySoundPosition(0.5, 0.78);
      else applySoundPosition(0.5, 0.5);
    });
  });
}

/* ============================================================================
   Safari 브라우저 컨트롤
   ============================================================================ */
function initSafari() {
  const input = document.getElementById('safari-url-input');
  const frame = document.getElementById('safari-frame');

  function navigate(raw) {
    let url = raw.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      url = url.includes('.') && !url.includes(' ')
        ? `https://${url}`
        : `https://ko.wikipedia.org/wiki/${encodeURIComponent(url)}`;
    }
    input.value = url;
    frame.src = url;
  }

  document.getElementById('safari-go-btn').addEventListener('click', () => navigate(input.value));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') navigate(input.value); });
  document.getElementById('safari-reload').addEventListener('click', () => { frame.src = frame.src; });
  document.getElementById('safari-newtab-btn').addEventListener('click', () => {
    window.open(input.value.trim() || frame.src, '_blank', 'noopener');
  });

  document.querySelectorAll('.bm-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.bm-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      navigate(chip.dataset.url);
    });
  });
}

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('cp-clock').textContent = `${hh}:${mm}`;

  const etaMin = POI_DATA[activePoi].etaMin;
  const eta = new Date(now.getTime() + etaMin * 60000);
  document.getElementById('eta-arrival').textContent =
    `${String(eta.getHours()).padStart(2, '0')}:${String(eta.getMinutes()).padStart(2, '0')}`;
}

function bindEvents() {
  document.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', () => {
      const target = el.dataset.nav;
      if (target === 'camera') {
        if (currentView === 'camera') closeRearCamera();
        else openRearCamera(false);
      } else {
        openView(target);
      }
    });
  });

  document.getElementById('cp-home-toggle').addEventListener('click', () => {
    openView(currentView === 'dashboard' ? 'grid' : 'dashboard');
  });

  document.querySelectorAll('[data-open-platform]').forEach(el => {
    el.addEventListener('click', () => {
      MediaHub.setPlatform(el.dataset.openPlatform);
      openView('media');
    });
  });

  // 내비 POI 버튼 & 차량 앱에서 주유소 바로가기
  document.querySelectorAll('.poi-btn[data-poi]').forEach(btn => {
    btn.addEventListener('click', () => selectPoi(btn.dataset.poi));
  });
  document.getElementById('btn-veh-find-fuel').addEventListener('click', () => {
    selectPoi('fuel');
    openView('maps');
  });

  // 미디어 컨트롤
  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => MediaHub.setPlatform(btn.dataset.platform));
  });
  document.querySelectorAll('[data-media-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.mediaAction;
      if (act === 'prev') MediaHub.prev();
      if (act === 'toggle') MediaHub.togglePlay();
      if (act === 'next') MediaHub.next();
    });
  });
  document.getElementById('media-volume').addEventListener('input', e => MediaHub.setVolume(e.target.value));
  document.getElementById('btn-yt-load').addEventListener('click', () => MediaHub.loadYouTubeInput());
  document.getElementById('yt-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') MediaHub.loadYouTubeInput();
  });
  document.getElementById('btn-spotify-connect').addEventListener('click', () => MediaHub.connectSpotify());
  document.getElementById('btn-apple-connect').addEventListener('click', () => MediaHub.connectAppleMusic());

  // 카메라 / 실게임 연결 / 테마
  document.getElementById('btn-dash-open-cam').addEventListener('click', () => openRearCamera(false));
  document.getElementById('btn-close-cam').addEventListener('click', closeRearCamera);
  document.getElementById('btn-toggle-webcam').addEventListener('click', e => RearCam.toggleLiveCamera(e.currentTarget));
  document.getElementById('btn-live-telemetry').addEventListener('click', () => Telemetry.toggleLiveMode());
  document.getElementById('tile-live-connect').addEventListener('click', () => Telemetry.toggleLiveMode());
  document.getElementById('tile-theme-toggle').addEventListener('click', () => document.body.classList.toggle('theme-light'));

  // 개발자 테스트 컨트롤러
  document.querySelectorAll('.sim-gear').forEach(btn => {
    btn.addEventListener('click', () => Telemetry.setGear(btn.dataset.gear));
  });
  document.getElementById('sim-speed').addEventListener('input', e => Telemetry.setSpeed(Number(e.target.value)));
  document.getElementById('sim-steer').addEventListener('input', e => Telemetry.setSteering(Number(e.target.value)));
  document.getElementById('btn-steer-zero').addEventListener('click', () => Telemetry.setSteering(0));
  document.getElementById('sim-fuel').addEventListener('input', e => Telemetry.setFuel(Number(e.target.value)));

  document.getElementById('btn-dev-collapse').addEventListener('click', e => {
    const body = document.getElementById('dev-body');
    const collapsed = body.classList.toggle('collapsed');
    e.currentTarget.textContent = collapsed ? '펼치기' : '접기';
  });

  // 키보드 단축키
  window.addEventListener('keydown', e => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const key = e.key.toLowerCase();
    if (key === 'r') Telemetry.setGear('R');
    else if (key === 'n') Telemetry.setGear('N');
    else if (key === 'd') Telemetry.setGear('D');
    else if (e.key === 'ArrowLeft') { e.preventDefault(); Telemetry.setSteering(Telemetry.state.steering - 5); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); Telemetry.setSteering(Telemetry.state.steering + 5); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); Telemetry.setSpeed(Telemetry.state.speed + 5); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); Telemetry.setSpeed(Telemetry.state.speed - 5); }
  });
}

function bindTelemetryUI() {
  Telemetry.setReverseHooks(
    () => openRearCamera(true),
    () => { if (currentView === 'camera' && camOpenedByReverse) closeRearCamera(); }
  );

  Telemetry.subscribe(d => {
    const isLive = d.mode === 'LIVE';
    document.getElementById('cp-signal-bars').classList.toggle('live', isLive);
    const netBadge = document.getElementById('cp-net-badge');
    netBadge.textContent = isLive ? 'LIVE' : 'MOCK';
    netBadge.classList.toggle('live', isLive);
    document.getElementById('btn-live-telemetry').textContent = isLive ? 'LIVE 연결됨' : '실게임 연결';

    // 속도 & 상태
    document.getElementById('dash-speed').textContent = d.speed;
    const dot = document.getElementById('dash-status-dot');
    dot.className = 'status-dot';
    if (d.gear === 'R') dot.classList.add('rev');
    else if (d.speed > 0) dot.classList.add('drive');

    document.getElementById('dash-drive-text').textContent =
      d.gear === 'R' ? '후진 중 · 후방카메라' :
      d.speed > 0 ? '고속도로 주행 중' : '정차 · 대기 중';

    // 기어 R / N / D
    ['R', 'N', 'D'].forEach(g => {
      const cell = document.getElementById(`gear-cell-${g}`);
      cell.className = 'gear-cell';
      if (d.gear === g) cell.classList.add(`active-${g}`);
    });
    document.getElementById('dock-cam-btn').classList.toggle('reverse-on', d.gear === 'R');
    document.getElementById('cam-gear-tag').textContent = d.gear;
    document.getElementById('veh-gear-pill').textContent = `GEAR ${d.gear}`;

    // 연료 계산 (1,200L 탱크, 평균 2.0 km/L 기준)
    const liters = Math.round((d.fuel / 100) * TANK_CAPACITY_L);
    const needed = TANK_CAPACITY_L - liters;
    const effKmPerL = d.speed > 90 ? 1.7 : d.speed > 0 ? 2.1 : 2.0;
    const rangeKm = Math.round(liters * effKmPerL);
    const lPer100 = (100 / effKmPerL).toFixed(1);
    const isLowFuel = d.fuel <= 20;

    // 대시보드 연료
    document.getElementById('dash-fuel-text').textContent = `${d.fuel}% · ${rangeKm.toLocaleString()} km`;
    const fBar = document.getElementById('dash-fuel-bar');
    fBar.style.width = `${d.fuel}%`;
    fBar.classList.toggle('low', isLowFuel);

    // 차량 앱 연료 상세 동기화
    document.getElementById('veh-fuel-pct').textContent = d.fuel;
    document.getElementById('veh-fuel-range').textContent = `${rangeKm.toLocaleString()} km`;
    document.getElementById('veh-fuel-liters').textContent = `${liters.toLocaleString()} L`;
    document.getElementById('veh-fuel-needed').textContent = `${needed.toLocaleString()} L`;
    document.getElementById('veh-fuel-eff').textContent = `${effKmPerL.toFixed(1)} km/L`;
    document.getElementById('veh-fuel-l100').textContent = `${lPer100} L / 100km`;
    document.getElementById('veh-speed-now').textContent = `${d.speed} km/h`;

    const vehBar = document.getElementById('veh-fuel-bar');
    vehBar.style.width = `${d.fuel}%`;
    vehBar.classList.toggle('low', isLowFuel);
    const vehBadge = document.getElementById('veh-fuel-badge');
    vehBadge.textContent = isLowFuel ? '연료 부족 경고' : '정상';
    vehBadge.classList.toggle('low', isLowFuel);

    // 조향각
    const dir = d.steering === 0 ? '직진' : d.steering < 0 ? '좌회전' : '우회전';
    const angleStr = `${d.steering > 0 ? '+' : ''}${d.steering}°`;
    document.getElementById('dash-steer-text').textContent = angleStr;
    document.getElementById('cam-steer-chip').textContent = `조향각 ${angleStr} (${dir})`;
    document.getElementById('dash-steer-dot').style.left = `${((d.steering + 45) / 90) * 100}%`;
    document.getElementById('map-truck-puck').setAttribute(
      'transform',
      `translate(274, 345) rotate(${Math.round(d.steering * 0.45)})`
    );

    // 하단 개발자 컨트롤러 동기화
    document.getElementById('sim-speed').value = d.speed;
    document.getElementById('sim-speed-val').textContent = `${d.speed} km/h`;
    document.getElementById('sim-steer').value = d.steering;
    document.getElementById('sim-steer-val').textContent = angleStr;
    document.getElementById('sim-fuel').value = d.fuel;
    document.getElementById('sim-fuel-val').textContent = `${d.fuel}%`;
    document.querySelectorAll('.sim-gear').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.gear === d.gear);
    });

    if (currentView === 'camera') RearCam.draw(d.steering);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  RearCam.init('rear-canvas', 'rear-video');
  MediaHub.init();
  initSoundPad();
  initSafari();
  bindEvents();
  bindTelemetryUI();
  renderView();
  updateClock();
  setInterval(updateClock, 10000);
});
