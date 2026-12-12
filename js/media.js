/**
 * Unified Media Hub
 * - Spotify: Web Playback SDK / Web API 연동 + Mock 폴백
 * - Apple Music: MusicKit JS 연동 + Mock 폴백
 * - YouTube: YouTube IFrame Player API + URL/ID 직접 재생 및 검색 지원
 */
export const MediaHub = (() => {
  const SVG_PLAY = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const SVG_PAUSE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 5.5h4v13h-4zm7 0h4v13h-4z"/></svg>';

  const BRAND_GLYPH = {
    spotify: '<svg viewBox="0 0 24 24" fill="none"><path d="M5.5 9.8C9.8 8.4 14.9 8.7 18.8 10.7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6.8 13.4C10.3 12.3 14.4 12.6 17.5 14.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8.1 16.8C10.8 16 13.9 16.3 16.2 17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    apple: '<svg viewBox="0 0 24 24" fill="none"><path d="M9 17.5V6.5L19 4.5V15.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.8" cy="17.5" r="2.4" fill="currentColor"/><circle cx="16.8" cy="15.5" r="2.4" fill="currentColor"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.5 7.8L17.2 12L9.5 16.2V7.8Z"/></svg>'
  };

  const playlists = {
    spotify: [
      { title: 'Midnight Highway (ETS2 Mix)', artist: 'Euro Truck Synth', duration: 230, bg: 'linear-gradient(135deg,#1db954,#0d4722)' },
      { title: 'Autobahn Cruise 80km/h', artist: 'Nightliner FM', duration: 205, bg: 'linear-gradient(135deg,#1ed760,#14532d)' },
      { title: 'Scania V8 Lo-Fi Groove', artist: 'Nordic Cargo Beats', duration: 248, bg: 'linear-gradient(135deg,#16a34a,#064e3b)' }
    ],
    apple: [
      { title: 'Pacific Coast Freight', artist: 'ATS Spatial Audio', duration: 215, bg: 'linear-gradient(135deg,#fa243c,#7f1d1d)' },
      { title: 'Rain on the Windshield', artist: 'Amber Cabin', duration: 192, bg: 'linear-gradient(135deg,#fb7185,#881337)' },
      { title: 'Alps Tunnel Echoes', artist: 'Alpine Drive', duration: 260, bg: 'linear-gradient(135deg,#f43f5e,#4c0519)' }
    ],
    youtube: [
      { title: 'Lofi Hip Hop Radio — Beats to Drive', artist: 'Lofi Girl · YouTube Live', videoId: 'jfKfPfyJRdk', duration: 3600, bg: 'linear-gradient(135deg,#ff0033,#6b0014)' },
      { title: 'Synthwave Radio — Retro Night Drive', artist: 'Lofi Girl · YouTube Live', videoId: '4xDzrJKXOOY', duration: 3600, bg: 'linear-gradient(135deg,#dc2626,#450a0a)' },
      { title: 'Chillhop Radio — Highway Beats', artist: 'Chillhop Music · YouTube', videoId: '5yx6BWlEVcY', duration: 3600, bg: 'linear-gradient(135deg,#ef4444,#7f1d1d)' }
    ]
  };

  const state = {
    platform: 'spotify',
    idx: { spotify: 0, apple: 0, youtube: 0 },
    playing: false,
    volume: 75,
    elapsed: 42,
    connected: { spotify: false, apple: false, youtube: false },
    spotifyToken: null,
    ytPlayer: null,
    ytReady: false
  };

  function currentTrack() {
    const list = playlists[state.platform];
    return list[state.idx[state.platform]] || list[0];
  }

  function init() {
    setInterval(() => {
      if (!state.playing || state.platform === 'youtube') return;
      const tr = currentTrack();
      state.elapsed += 1;
      if (state.elapsed >= tr.duration) next();
      else renderProgress();
    }, 1000);
    render();
  }

  function initYouTube() {
    if (window.YT && window.YT.Player) {
      createYTPlayer();
      return;
    }
    if (!document.getElementById('yt-api-script')) {
      const s = document.createElement('script');
      s.id = 'yt-api-script';
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    }
    window.onYouTubeIframeAPIReady = () => createYTPlayer();
  }

  function createYTPlayer() {
    if (state.ytPlayer) return;
    const playerVars = { autoplay: 0, controls: 1, rel: 0, modestbranding: 1 };
    if (location.protocol.startsWith('http')) playerVars.origin = location.origin;

    state.ytPlayer = new window.YT.Player('yt-player', {
      videoId: playlists.youtube[0].videoId,
      playerVars,
      events: {
        onReady: e => {
          state.ytReady = true;
          state.connected.youtube = true;
          e.target.setVolume(state.volume);
          render();
        },
        onStateChange: e => {
          if (state.platform !== 'youtube') return;
          if (e.data === window.YT.PlayerState.PLAYING) {
            state.playing = true;
            document.getElementById('yt-tip').classList.remove('show');
          } else if (e.data === window.YT.PlayerState.PAUSED || e.data === window.YT.PlayerState.ENDED) {
            state.playing = false;
          }
          render();
        },
        onError: () => {
          document.getElementById('yt-tip').classList.add('show');
          render();
        }
      }
    });
  }

  function setPlatform(p) {
    if (!['spotify', 'apple', 'youtube'].includes(p)) return;
    if (state.platform === 'youtube' && p !== 'youtube' && state.ytReady) {
      try { state.ytPlayer.pauseVideo(); } catch {}
    }
    state.platform = p;
    state.elapsed = 0;
    if (p === 'youtube') initYouTube();
    render();
  }

  function togglePlay() {
    state.playing = !state.playing;
    if (state.platform === 'youtube' && state.ytReady) {
      try { state.playing ? state.ytPlayer.playVideo() : state.ytPlayer.pauseVideo(); } catch {}
    } else if (state.platform === 'spotify' && state.connected.spotify && state.spotifyToken) {
      fetch(`https://api.spotify.com/v1/me/player/${state.playing ? 'play' : 'pause'}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${state.spotifyToken}` }
      }).catch(() => {});
    } else if (state.platform === 'apple' && state.connected.apple && window.MusicKit) {
      try {
        const mk = window.MusicKit.getInstance();
        state.playing ? mk.play() : mk.pause();
      } catch {}
    }
    render();
  }

  function selectTrack(index) {
    state.idx[state.platform] = index;
    state.elapsed = 0;
    state.playing = true;
    if (state.platform === 'youtube' && state.ytReady) {
      try {
        document.getElementById('yt-tip').classList.remove('show');
        state.ytPlayer.loadVideoById(currentTrack().videoId);
      } catch {}
    }
    render();
  }

  function prev() {
    const len = playlists[state.platform].length;
    selectTrack((state.idx[state.platform] - 1 + len) % len);
  }

  function next() {
    const len = playlists[state.platform].length;
    selectTrack((state.idx[state.platform] + 1) % len);
  }

  function setVolume(val) {
    state.volume = Number(val);
    if (state.ytReady) {
      try { state.ytPlayer.setVolume(state.volume); } catch {}
    }
  }

  function parseYouTubeId(raw) {
    const s = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function loadYouTubeInput() {
    const el = document.getElementById('yt-input');
    const raw = el.value.trim();
    if (!raw) return;

    const id = parseYouTubeId(raw);
    if (id) {
      playlists.youtube.unshift({
        title: `YouTube 영상 (${id})`,
        artist: 'URL 직접 재생',
        videoId: id,
        duration: 300,
        bg: 'linear-gradient(135deg,#ff0033,#5c0011)'
      });
      el.value = '';
      selectTrack(0);
      return;
    }

    const hit = playlists.youtube.findIndex(item =>
      item.title.toLowerCase().includes(raw.toLowerCase()) ||
      item.artist.toLowerCase().includes(raw.toLowerCase())
    );
    if (hit >= 0) {
      selectTrack(hit);
    } else {
      window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(raw)}`, '_blank', 'noopener');
      alert(`"${raw}" YouTube 검색 창을 열었습니다. 원하는 영상 링크(URL)를 복사해 붙여넣으면 바로 재생됩니다.`);
    }
  }

  function connectSpotify() {
    const token = document.getElementById('spotify-token').value.trim();
    if (!token) {
      alert('Spotify OAuth Access Token을 입력하면 실제 Web Playback SDK와 연결됩니다.\n토큰 없이도 Mock 모드로 즉시 테스트할 수 있습니다.');
      return;
    }
    state.spotifyToken = token;
    state.connected.spotify = true;
    if (!document.getElementById('spotify-sdk')) {
      const s = document.createElement('script');
      s.id = 'spotify-sdk';
      s.src = 'https://sdk.scdn.co/spotify-player.js';
      document.head.appendChild(s);
      window.onSpotifyWebPlaybackSDKReady = () => {
        const player = new window.Spotify.Player({
          name: 'Truck CarPlay Player',
          getOAuthToken: cb => cb(state.spotifyToken),
          volume: state.volume / 100
        });
        player.connect();
      };
    }
    render();
  }

  function connectAppleMusic() {
    const token = document.getElementById('apple-token').value.trim();
    if (!token) {
      alert('Apple Music Developer Token을 입력하면 MusicKit JS 인증을 시작합니다.\n토큰 없이도 Mock 모드로 즉시 테스트할 수 있습니다.');
      return;
    }
    if (!document.getElementById('apple-sdk')) {
      const s = document.createElement('script');
      s.id = 'apple-sdk';
      s.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
      s.onload = async () => {
        try {
          await window.MusicKit.configure({
            developerToken: token,
            app: { name: 'Truck CarPlay', build: '2.0.0' }
          });
          await window.MusicKit.getInstance().authorize();
          state.connected.apple = true;
          render();
        } catch {
          alert('MusicKit 토큰 검증에 실패하여 Mock 모드로 유지됩니다.');
        }
      };
      document.head.appendChild(s);
    }
  }

  function fmtTime(sec) {
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  function renderProgress() {
    const tr = currentTrack();
    const fill = document.getElementById('media-progress-bar');
    fill.style.width = `${Math.min(100, (state.elapsed / tr.duration) * 100)}%`;
    fill.style.background =
      state.platform === 'spotify' ? 'var(--brand-spotify)' :
      state.platform === 'apple' ? 'var(--brand-apple)' : 'var(--brand-youtube)';
    document.getElementById('media-cur').textContent = fmtTime(state.elapsed);
    document.getElementById('media-dur').textContent = fmtTime(tr.duration);
  }

  function render() {
    const tr = currentTrack();
    const p = state.platform;
    const playIcon = state.playing ? SVG_PAUSE : SVG_PLAY;

    // 세그먼트 탭 동기화
    document.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.platform === p);
    });

    // 브랜드 앰비언트 글로우 & 사이드바 미디어 아이콘 동기화
    document.getElementById('dash-media-card').dataset.brand = p;
    document.getElementById('media-player-card').dataset.brand = p;
    const dockBtn = document.getElementById('dock-media-btn');
    dockBtn.classList.remove('is-spotify', 'is-apple', 'is-youtube');
    dockBtn.classList.add(`is-${p}`);
    document.getElementById('dock-media-svg').outerHTML =
      BRAND_GLYPH[p].replace('<svg ', '<svg id="dock-media-svg" ');

    // 대시보드 미니 위젯
    const miniCover = document.getElementById('mini-cover');
    miniCover.style.background = tr.bg;
    miniCover.innerHTML = BRAND_GLYPH[p];
    document.getElementById('mini-title').textContent = tr.title;
    document.getElementById('mini-artist').textContent = tr.artist;
    document.getElementById('mini-play-btn').innerHTML = playIcon;
    document.getElementById('mini-eq').classList.toggle('playing', state.playing);

    // 전체 미디어 화면
    const fullCover = document.getElementById('full-cover');
    fullCover.style.background = tr.bg;
    fullCover.innerHTML = BRAND_GLYPH[p];
    document.getElementById('full-platform-tag').textContent =
      p === 'spotify' ? 'SPOTIFY' : p === 'apple' ? 'APPLE MUSIC' : 'YOUTUBE';
    document.getElementById('full-title').textContent = tr.title;
    document.getElementById('full-artist').textContent = tr.artist;
    document.getElementById('full-play-btn').innerHTML = playIcon;
    document.getElementById('full-eq').classList.toggle('playing', state.playing);

    const isYT = p === 'youtube';
    document.getElementById('yt-frame-wrap').classList.toggle('visible', isYT);
    document.getElementById('audio-stage').classList.toggle('hidden', isYT);
    document.getElementById('tool-youtube').hidden = !isYT;
    document.getElementById('tool-spotify').hidden = p !== 'spotify';
    document.getElementById('tool-apple').hidden = p !== 'apple';

    document.getElementById('media-conn-pill').textContent =
      p === 'youtube' ? (state.ytReady ? 'YouTube 연결됨' : 'YouTube 로딩 중') :
      p === 'spotify' ? (state.connected.spotify ? 'Spotify SDK 연결됨' : 'Spotify · Mock') :
      (state.connected.apple ? 'Apple MusicKit 연결됨' : 'Apple Music · Mock');

    renderProgress();

    // 플레이리스트 렌더링
    const box = document.getElementById('playlist-box');
    box.innerHTML = playlists[p].map((item, i) => `
      <div class="queue-item ${i === state.idx[p] ? 'active' : ''}" data-track-idx="${i}">
        <div style="min-width:0;">
          <div class="queue-item-title">${item.title}</div>
          <div class="queue-item-artist">${item.artist}</div>
        </div>
        <span style="font-size:12px; color:var(--text-sub);">${i === state.idx[p] && state.playing ? '재생 중' : '▶'}</span>
      </div>
    `).join('');

    box.querySelectorAll('.queue-item').forEach(row => {
      row.addEventListener('click', () => selectTrack(Number(row.dataset.trackIdx)));
    });
  }

  return {
    init,
    setPlatform,
    togglePlay,
    selectTrack,
    prev,
    next,
    setVolume,
    loadYouTubeInput,
    connectSpotify,
    connectAppleMusic
  };
})();
