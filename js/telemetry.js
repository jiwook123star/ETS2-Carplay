/**
 * ETS2 / ATS Telemetry Engine
 * - Mock 모드: 하단 개발자 컨트롤러 및 키보드로 즉시 테스트
 * - Live 모드: ETS2 Telemetry Server (localhost:25555) 자동 폴링
 */
export const Telemetry = (() => {
  const state = {
    speed: 0,
    gear: 'N',      // 'R' | 'N' | 'D'
    steering: 0,    // -45 (좌) ~ +45 (우)
    fuel: 78,       // 0 ~ 100%
    mode: 'MOCK',   // 'MOCK' | 'LIVE'
    liveUrl: 'http://localhost:25555/api/ets2/telemetry',
    pollTimer: null
  };

  const listeners = new Set();
  let reverseHooks = { onEnter: null, onExit: null };

  function emit() {
    const snapshot = { ...state };
    listeners.forEach(fn => fn(snapshot));
  }

  function subscribe(fn) {
    listeners.add(fn);
    fn({ ...state });
  }

  function setReverseHooks(onEnter, onExit) {
    reverseHooks = { onEnter, onExit };
  }

  function setGear(gear) {
    if (!['R', 'N', 'D'].includes(gear) || state.gear === gear) return;
    const prev = state.gear;
    state.gear = gear;
    if (gear === 'N') state.speed = 0;
    if (gear === 'R' && state.speed > 25) state.speed = 12;
    emit();

    if (gear === 'R' && reverseHooks.onEnter) reverseHooks.onEnter();
    if (prev === 'R' && gear !== 'R' && reverseHooks.onExit) reverseHooks.onExit();
  }

  function setSpeed(val) {
    state.speed = Math.max(0, Math.min(130, Math.round(val)));
    if (state.speed > 0 && state.gear === 'N') state.gear = 'D';
    emit();
  }

  function setSteering(angle) {
    state.steering = Math.max(-45, Math.min(45, Math.round(angle)));
    emit();
  }

  function setFuel(val) {
    state.fuel = Math.max(0, Math.min(100, Math.round(val)));
    emit();
  }

  async function toggleLiveMode() {
    if (state.mode === 'LIVE') {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
      state.mode = 'MOCK';
      emit();
      return false;
    }

    try {
      const res = await fetch(state.liveUrl, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) throw new Error('Unreachable');
      state.mode = 'LIVE';
      emit();

      state.pollTimer = setInterval(async () => {
        try {
          const r = await fetch(state.liveUrl);
          const data = await r.json();
          const t = data.truck || {};
          const rawGear = t.displayedGear ?? t.gear ?? 0;
          setGear(rawGear < 0 ? 'R' : rawGear === 0 ? 'N' : 'D');
          setSpeed(Math.abs(t.speed || 0));
          setSteering(-(t.gameSteer ?? t.userSteer ?? 0) * 45);
          if (t.fuelCapacity > 0) setFuel((t.fuel / t.fuelCapacity) * 100);
        } catch {
          clearInterval(state.pollTimer);
          state.pollTimer = null;
          state.mode = 'MOCK';
          emit();
        }
      }, 100);
      return true;
    } catch {
      alert(
        'ETS2/ATS Telemetry Server(localhost:25555)가 아직 실행 중이 아닙니다.\n' +
        'Mock 모드로 유지되며 하단 컨트롤러나 키보드(R/N/D, 방향키)로 바로 테스트할 수 있습니다.'
      );
      return false;
    }
  }

  return {
    state,
    subscribe,
    setReverseHooks,
    setGear,
    setSpeed,
    setSteering,
    setFuel,
    toggleLiveMode
  };
})();
