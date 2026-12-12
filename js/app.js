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

let currentView = 'dashboard';
let viewBeforeCam = 'dashboard';
let camOpenedByReverse = false;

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

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('cp-clock').textContent = `${hh}:${mm}`;

  const eta = new Date(now.getTime() + 112 * 60000);
  document.getElementById('eta-arrival').textContent =
    `${String(eta.getHours()).padStart(2, '0')}:${String(eta.getMinutes()).padStart(2, '0')}`;
}

function bindEvents() {
  // 좌측 독 & 공통 내비게이션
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

  // 하단 CarPlay 홈 ↔ 앱 그리드 토글
  document.getElementById('cp-home-toggle').addEventListener('click', () => {
    openView(currentView === 'dashboard' ? 'grid' : 'dashboard');
  });

  // 앱 그리드: 음악 플랫폼 바로 열기
  document.querySelectorAll('[data-open-platform]').forEach(el => {
    el.addEventListener('click', () => {
      MediaHub.setPlatform(el.dataset.openPlatform);
      openView('media');
    });
  });

  // 플랫폼 세그먼트 전환
  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => MediaHub.setPlatform(btn.dataset.platform));
  });

  // 미디어 컨트롤 버튼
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

  // 후방카메라 & 실게임 연결 & 테마 전환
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

  // 컨트롤러 접기/펼치기
  document.getElementById('btn-dev-collapse').addEventListener('click', e => {
    const body = document.getElementById('dev-body');
    const collapsed = body.classList.toggle('collapsed');
    e.currentTarget.textContent = collapsed ? '펼치기' : '접기';
  });

  // 키보드 테스트 단축키 (입력창 포커스 중에는 무시)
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

    // 연료
    document.getElementById('dash-fuel-text').textContent = `${d.fuel}% · ${Math.round(d.fuel * 12)} km`;
    const fBar = document.getElementById('dash-fuel-bar');
    fBar.style.width = `${d.fuel}%`;
    fBar.classList.toggle('low', d.fuel <= 20);

    // 조향각 + 지도 차량 아이콘 회전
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

// 앱 시작
document.addEventListener('DOMContentLoaded', () => {
  RearCam.init('rear-canvas', 'rear-video');
  MediaHub.init();
  bindEvents();
  bindTelemetryUI();
  renderView();
  updateClock();
  setInterval(updateClock, 10000);
});
