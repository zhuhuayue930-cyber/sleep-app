/* =========================================================
   小睡眠 (XiaoShuiMian) — Interactive App & Animation Engine
   - Full 18-screen navigation & history stack
   - 0-to-target fill animations for EVERY infographic
   - Organic 4-7-8 breathing animation (吸气 / 停留 / 呼气)
   ========================================================= */

(() => {
  'use strict';

  /* ---------- Screen Directory Metadata ---------- */
  const SCREENS = [
    { id: '01', name: '启动页' },
    { id: '02', name: '欢迎使用' },
    { id: '03', name: '睡眠需求' },
    { id: '04', name: '首页' },
    { id: '05', name: '睡眠方案' },
    { id: '06', name: '搜索' },
    { id: '07', name: '搜索结果' },
    { id: '08', name: '助眠分类' },
    { id: '09', name: '声音组合', badge: '填充' },
    { id: '10', name: '深夜雨声', badge: '波形' },
    { id: '11', name: '定时关闭', badge: '环形' },
    { id: '12', name: '冥想呼吸', badge: '呼吸' },
    { id: '13', name: '监测设置', badge: '图表' },
    { id: '14', name: '监测中' },
    { id: '15', name: '智能闹钟', badge: '表盘' },
    { id: '16', name: '睡眠报告', badge: '图表' },
    { id: '17', name: '历史记录', badge: '趋势' },
    { id: '18', name: '我的', badge: '目标' },
  ];

  const state = {
    currentScreen: '01',
    history: ['01'],
    activeTweens: [],
    toastTimer: null,
    transitionTimer: null,
    entranceTimer: null,
    // Screen 09 Mixer
    mixerPlaying: true,
    mixerPresetIdx: 0,
    mixerValues: { rain: 70, forest: 50, waves: 30 },
    // Screen 10 Player
    playerPlaying: true,
    playerTrackIdx: 0,
    playerSeconds: 24 * 60 + 36,
    playerWavePhase: 0,
    waveRaf: 0,
    waveLastTs: 0,
    waveIntroFactor: 1,
    // Screen 11 Timer
    timerMinutes: 30,
    timerRunning: false,
    timerRemainingSec: 30 * 60,
    // Screen 12 Breathing
    breathPlaying: true,
    breathModeIdx: 0,
    breathPhaseIdx: 0,
    breathElapsed: 0,
    breathLastTs: 0,
    breathRaf: 0,
    // Screen 13 Schedule
    s13ScheduleIdx: 0,
    // Screen 15 Alarm (12-hour dial matching clock face numerals 12,1..11; 720 min per circle)
    s15PresetIdx: 0,
    s15BedMin: 9 * 60 + 25,   // 21:25 -> sits at 9:25 on dial (matching Figma)
    s15WakeMin: 5 * 60 + 15,  // 05:15 -> sits at 5:15 on dial (7h 50m duration, matching Figma)
    s15RingtoneIdx: 0,
    // Screen 16 Report
    reportDayIdx: 2, // default 12月3日（周四）
    // Screen 17 History
    historyPeriod: 'day',
    historySelectedDay: 3,
    historyActivePointIdx: 6, // 周日 8.5h
    historyMonthOffset: 0,
    // Screen 18 Goal
    goalHoursIdx: 2, // 7.8 小时
  };

  /* ---------- Silent Visual Tactile Feedback Engine (Ripple + Spring, Zero Audio) ---------- */
  const TACTILE_SELECTOR = [
    '.primary-btn',
    '.secondary-glass-btn',
    '.pill-btn',
    '.sound-mix-pill-btn',
    '.tab-item',
    '.nav-back-btn',
    '.nav-right-btn',
    '.nav-right-text',
    '.s13-back-btn',
    '.need-card',
    '.s02-card',
    '.cat-card',
    '.result-card',
    '.result-play-btn',
    '.heart-btn',
    '.start-sleep-cta',
    '.orbit-center',
    '.orbit-node',
    '.ctrl-play-circle',
    '.ctrl-skip-btn',
    '.quick-action-btn',
    '.breath-phase-card',
    '.sleep-plan-row',
    '.profile-menu-row',
    '.cal-day-btn',
    '.date-arrow-btn',
    '.toggle-switch',
    '.hot-card',
    '.glass-row[data-go]',
    '#s13SchedulePill',
    '#ringtoneRow15',
    '.screen-nav-btn',
    '.stage-action-btn',
  ].join(',');

  function spawnTapRipple(el, clientX, clientY) {
    if (!el || el.classList.contains('toggle-switch') || el.classList.contains('heart-btn')) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const cs = window.getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';
    el.classList.add('tap-host');

    const size = Math.max(rect.width, rect.height) * 1.15;
    const x = clientX ? clientX - rect.left : rect.width / 2;
    const y = clientY ? clientY - rect.top : rect.height / 2;

    const ripple = document.createElement('span');
    const isLightSurface =
      el.classList.contains('primary-btn') ||
      el.classList.contains('ctrl-play-circle') ||
      (el.classList.contains('pill-btn') && el.classList.contains('active')) ||
      (el.classList.contains('screen-nav-btn') && el.classList.contains('active'));
    ripple.className = 'tap-ripple' + (isLightSurface ? ' dark-ripple' : '');
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 560);
  }

  function spawnHeartBurst(clientX, clientY, isRed = false) {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('span');
      spark.className = isRed ? 'heart-spark red-spark' : 'heart-spark';
      const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.35 - 0.17);
      const dist = 16 + Math.random() * 14;
      spark.style.left = `${clientX}px`;
      spark.style.top = `${clientY}px`;
      spark.style.setProperty('--sx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      spark.style.setProperty('--sy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      document.body.appendChild(spark);
      setTimeout(() => spark.remove(), 550);
    }
  }

  function bindGlobalButtonFeedback() {
    let pressedEl = null;

    document.addEventListener('pointerdown', (e) => {
      const target = e.target.closest(TACTILE_SELECTOR);
      if (!target) return;
      pressedEl = target;
      target.classList.add('is-pressed');
      spawnTapRipple(target, e.clientX, e.clientY);

      if (target.classList.contains('tab-item')) {
        target.classList.remove('tab-pop');
        void target.offsetWidth;
        target.classList.add('tab-pop');
      } else if (target.classList.contains('heart-btn')) {
        spawnHeartBurst(e.clientX, e.clientY);
      }
    });

    const releasePressed = () => {
      if (!pressedEl) return;
      const el = pressedEl;
      pressedEl = null;
      el.classList.remove('is-pressed');
      if (
        el.classList.contains('primary-btn') ||
        el.classList.contains('pill-btn') ||
        el.classList.contains('need-card') ||
        el.classList.contains('breath-phase-card')
      ) {
        el.classList.remove('tap-bounce');
        void el.offsetWidth;
        el.classList.add('tap-bounce');
        setTimeout(() => el.classList.remove('tap-bounce'), 340);
      }
    };

    document.addEventListener('pointerup', releasePressed);
    document.addEventListener('pointercancel', releasePressed);
    document.addEventListener('pointerleave', releasePressed);
  }

  /* ---------- Easing & Tween Engine ---------- */
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
  const easeOutBack = (t) => {
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  function cancelActiveTweens() {
    while (state.activeTweens.length) {
      cancelAnimationFrame(state.activeTweens.pop());
    }
  }

  function tween({ duration = 1000, delay = 0, easing = easeOutCubic, onUpdate, onComplete }) {
    let startTime = null;
    let rafId = 0;

    function step(ts) {
      if (startTime === null) startTime = ts + delay;
      if (ts < startTime) {
        rafId = requestAnimationFrame(step);
        state.activeTweens.push(rafId);
        return;
      }
      const raw = Math.min(1, (ts - startTime) / duration);
      const val = easing(raw);
      onUpdate(val, raw);
      if (raw < 1) {
        rafId = requestAnimationFrame(step);
        state.activeTweens.push(rafId);
      } else if (onComplete) {
        onComplete();
      }
    }

    rafId = requestAnimationFrame(step);
    state.activeTweens.push(rafId);
    return rafId;
  }

  function showToast(msg) {
    const el = document.getElementById('appToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* ---------- Navigation & Side Panel ---------- */
  function buildSidePanel() {
    const grid = document.getElementById('stageScreenGrid');
    if (!grid) return;
    grid.innerHTML = '';
    SCREENS.forEach((s) => {
      const btn = document.createElement('button');
      btn.className = 'screen-nav-btn' + (s.id === state.currentScreen ? ' active' : '');
      btn.dataset.screenId = s.id;
      btn.innerHTML = `
        <span class="tag-row">
          <span>${s.id}</span>
          ${s.badge ? `<span class="badge-dot">${s.badge}</span>` : ''}
        </span>
        <span>${s.name}</span>
      `;
      btn.addEventListener('click', () => navigateTo(s.id, true, { direction: 'auto' }));
      grid.appendChild(btn);
    });
  }

  function syncSidePanel() {
    document.querySelectorAll('.screen-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.screenId === state.currentScreen);
    });
  }

  const TRANS_CLASSES = [
    'leaving',
    'anim-in',
    'anim-out',
    'trans-push',
    'trans-pop',
  ];

  function pickTransitionType(fromId, toId, direction) {
    if (direction === 'back') {
      return { cls: 'trans-pop', duration: 400 };
    }
    return { cls: 'trans-push', duration: 420 };
  }

  function clearScreenTransitions() {
    if (state.transitionTimer) {
      clearTimeout(state.transitionTimer);
      state.transitionTimer = null;
    }
    document.querySelectorAll('.screen').forEach((s) => {
      s.classList.remove(...TRANS_CLASSES);
    });
  }

  function navigateTo(screenId, pushHistory = true, options = {}) {
    const nextEl = document.getElementById(`screen-${screenId}`);
    if (!nextEl) return;

    const prev = state.currentScreen;
    const prevEl = document.getElementById(`screen-${prev}`);
    const direction = options.direction || (pushHistory ? 'forward' : 'back');
    const instant = Boolean(options.instant);
    const changed = prev !== screenId;

    if (state.entranceTimer) {
      clearTimeout(state.entranceTimer);
      state.entranceTimer = null;
    }

    if (changed) {
      clearScreenTransitions();

      if (prevEl && !instant) {
        const { cls, duration } = pickTransitionType(prev, screenId, direction);
        prevEl.classList.remove('active');
        prevEl.classList.add('leaving', 'anim-out', cls);
        nextEl.classList.add('active', 'anim-in', cls);
        // Force clean animation start from frame 0
        void nextEl.offsetWidth;

        state.transitionTimer = setTimeout(() => {
          prevEl.classList.remove('leaving', 'anim-out', cls);
          nextEl.classList.remove('anim-in', cls);
          state.transitionTimer = null;
        }, duration + 30);
      } else {
        prevEl?.classList.remove('active');
        nextEl.classList.add('active');
      }

      state.currentScreen = screenId;
      if (pushHistory) {
        state.history.push(screenId);
        if (state.history.length > 30) state.history.shift();
      }
    }

    // Close overlays cleanly on screen changes
    document.getElementById('savePlanModal')?.classList.remove('open');
    document.getElementById('savePlanModal')?.setAttribute('aria-hidden', 'true');
    if (screenId !== '06' && screenId !== '07') {
      document.getElementById('iosKeyboard')?.classList.remove('open');
      document.getElementById('iosKeyboard')?.setAttribute('aria-hidden', 'true');
    }

    syncSidePanel();
    cancelActiveTweens();

    // Start or pause breathing loop based on screen 12 visibility
    if (screenId === '12') {
      startBreathingLoop();
    } else {
      stopBreathingLoop();
    }

    // Start or pause silky 60fps waveform loop based on screen 10 visibility
    if (screenId === '10') {
      startWaveformLoop();
    } else {
      stopWaveformLoop();
    }

    // Trigger 0-to-target infographic animations immediately (zero flash of stale values)
    triggerScreenEntranceAnimation(screenId);
  }

  function goBack() {
    if (state.history.length > 1) {
      state.history.pop();
      const target = state.history[state.history.length - 1];
      navigateTo(target, false, { direction: 'back' });
    } else {
      navigateTo('04', false, { direction: 'back' });
    }
  }

  function triggerScreenEntranceAnimation(screenId) {
    switch (screenId) {
      case '09':
        animateMixerFromZero();
        break;
      case '10':
        animateWaveformFromZero();
        break;
      case '11':
        animateTimerDialFromZero(state.timerMinutes);
        break;
      case '13':
        animateMonitorSetupFromZero();
        break;
      case '15':
        animateAlarmDialFromZero();
        break;
      case '16':
        animateSleepReportFromZero();
        break;
      case '17':
        animateHistoryChartFromZero();
        break;
      case '18':
        animateGoalRingFromZero();
        break;
      default:
        break;
    }
  }

  /* =========================================================
     1. SCREEN 16: 睡眠报告 (SleepRings + 4 Metrics + StageBar + TrendChart)
     ========================================================= */
  const REPORT_DAYS = [
    {
      label: '12月1日（周二）',
      score: 86, totalMin: 482, deepMin: 158, awakeMin: 22,
      rings: [0.95, 0.94, 0.92, 0.72],
      stages: [106, 134, 48, 26],
      trendY: [44, 40, 42, 34, 30, 22, 26],
    },
    {
      label: '12月2日（周三）',
      score: 74, totalMin: 398, deepMin: 112, awakeMin: 46,
      rings: [0.80, 0.78, 0.74, 0.96],
      stages: [74, 144, 42, 54],
      trendY: [48, 45, 50, 42, 44, 32, 42],
    },
    {
      label: '12月3日（周四）',
      score: 82, totalMin: 449, deepMin: 141, awakeMin: 34,
      rings: [1.0, 1.0, 1.0, 1.0],
      stages: [94, 140, 46, 34],
      trendY: [48, 44, 47, 37, 39, 20, 34], // Exact Figma coordinates!
    },
    {
      label: '12月4日（周五）',
      score: 79, totalMin: 428, deepMin: 128, awakeMin: 38,
      rings: [0.88, 0.86, 0.82, 0.88],
      stages: [86, 138, 48, 42],
      trendY: [46, 42, 46, 36, 41, 25, 36],
    },
    {
      label: '12月5日（周六）',
      score: 91, totalMin: 515, deepMin: 174, awakeMin: 18,
      rings: [1.0, 0.98, 0.96, 0.62],
      stages: [116, 132, 46, 20],
      trendY: [42, 36, 38, 30, 28, 16, 20],
    },
  ];

  const REPORT_TREND_X = [8, 60, 112, 164, 216, 268, 314];

  function formatHourMin(mins) {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return `${h}小时${m < 10 ? '0' + m : m}分`;
  }

  function animateSleepReportFromZero() {
    const data = REPORT_DAYS[state.reportDayIdx];
    const dateEl = document.getElementById('reportDateLabel');
    if (dateEl) dateEl.textContent = data.label;

    const scoreEl = document.getElementById('metricScore');
    const totalEl = document.getElementById('metricTotal');
    const deepEl = document.getElementById('metricDeep');
    const awakeEl = document.getElementById('metricAwake');

    // Reset numbers to 0
    if (scoreEl) scoreEl.textContent = '0分';
    if (totalEl) totalEl.textContent = '0小时00分';
    if (deepEl) deepEl.textContent = '0小时00分';
    if (awakeEl) awakeEl.textContent = '0分钟';

    // Animate 4 numeric counters from 0 -> target
    tween({
      duration: 1150,
      easing: easeOutCubic,
      onUpdate: (p) => {
        if (scoreEl) scoreEl.textContent = `${Math.round(data.score * p)}分`;
        if (totalEl) totalEl.textContent = formatHourMin(data.totalMin * p);
        if (deepEl) deepEl.textContent = formatHourMin(data.deepMin * p);
        if (awakeEl) awakeEl.textContent = `${Math.round(data.awakeMin * p)}分钟`;
      },
    });

    // Animate 4 SleepRings from 0 -> target
    for (let i = 0; i < 4; i++) {
      const path = document.getElementById(`sleepRing${i}`);
      if (!path) continue;
      const len = path.getTotalLength();
      const targetRatio = data.rings[i];
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;

      tween({
        duration: 1150,
        delay: i * 95,
        easing: easeOutQuart,
        onUpdate: (p) => {
          path.style.strokeDashoffset = `${len * (1 - targetRatio * p)}`;
        },
      });
    }

    // Animate StageBar segments from width 0 -> target widths
    const segs = document.querySelectorAll('#reportStageBar .stage-seg');
    segs.forEach((seg, idx) => {
      const targetW = data.stages[idx] || 40;
      seg.style.width = '0px';
      seg.style.opacity = '0.35';
      tween({
        duration: 850,
        delay: 120 + idx * 120,
        easing: easeOutCubic,
        onUpdate: (p) => {
          seg.style.width = `${targetW * p}px`;
          seg.style.opacity = `${0.35 + 0.65 * p}`;
        },
      });
    });

    // Animate TrendChart line from 0 -> 100% + pop dots
    const trendPath = document.getElementById('reportTrendLine');
    const dotsGroup = document.getElementById('reportTrendDots');
    if (trendPath && dotsGroup) {
      const d = REPORT_TREND_X.map((x, idx) => `${idx === 0 ? 'M' : 'L'}${x} ${data.trendY[idx]}`).join(' ');
      trendPath.setAttribute('d', d);
      const len = trendPath.getTotalLength();
      trendPath.style.strokeDasharray = `${len}`;
      trendPath.style.strokeDashoffset = `${len}`;

      dotsGroup.innerHTML = '';
      const dots = REPORT_TREND_X.map((x, idx) => {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', x);
        c.setAttribute('cy', data.trendY[idx]);
        c.setAttribute('r', '0');
        c.setAttribute('fill', '#ffffff');
        dotsGroup.appendChild(c);
        return c;
      });

      tween({
        duration: 1100,
        delay: 160,
        easing: easeOutCubic,
        onUpdate: (p) => {
          trendPath.style.strokeDashoffset = `${len * (1 - p)}`;
        },
      });

      dots.forEach((dot, idx) => {
        tween({
          duration: 360,
          delay: 240 + idx * 115,
          easing: easeOutBack,
          onUpdate: (p) => {
            dot.setAttribute('r', `${Math.max(0, 3.5 * p)}`);
          },
        });
      });
    }
  }

  /* =========================================================
     2. SCREEN 17: 历史记录 (Mood Trend Chart + Calendar)
     ========================================================= */
  const MOOD_ICONS = {
    happy: './assets/ec22553e009f79d1.svg',
    happyActive: './assets/81e0e0b4ff50c9a1.svg',
    sad: './assets/46e664490ecb3147.svg',
    cry: './assets/4addfb7ca1b114cb.svg',
  };

  const HISTORY_DATASETS = {
    day: {
      labels: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
      hours: [6.8, 8.2, 4.9, 6.4, 5.3, 8.9, 8.5],
      moods: ['sad', 'happy', 'cry', 'sad', 'cry', 'happy', 'happy'],
    },
    week: {
      labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', '本周'],
      hours: [7.1, 7.6, 6.2, 7.9, 8.1, 7.4, 8.4],
      moods: ['sad', 'happy', 'sad', 'happy', 'happy', 'sad', 'happy'],
    },
    month: {
      labels: ['6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      hours: [6.5, 7.2, 5.8, 7.5, 8.0, 7.8, 8.6],
      moods: ['sad', 'sad', 'cry', 'happy', 'happy', 'happy', 'happy'],
    },
  };

  const HIST_X = [48, 90, 132, 174, 216, 258, 300];
  const HIST_BASE_Y = 132; // 4h baseline
  const hoursToY = (h) => {
    // 4h -> 132, 10h -> 24 => 18px per hour
    const clamped = Math.max(4, Math.min(10.2, h));
    return 132 - (clamped - 4) * 18;
  };

  function renderCalendar17() {
    const grid = document.getElementById('calendarGrid17');
    const title = document.getElementById('calMonthTitle');
    if (!grid) return;

    const baseDate = new Date(2026, 11 + state.historyMonthOffset, 1);
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    if (title) title.textContent = `${year}年${month + 1}月`;

    const firstDow = (baseDate.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    grid.innerHTML = '';
    ['一', '二', '三', '四', '五', '六', '日'].forEach((d) => {
      const sp = document.createElement('span');
      sp.className = 'cal-dow';
      sp.textContent = d;
      grid.appendChild(sp);
    });

    for (let i = 0; i < firstDow; i++) {
      const empty = document.createElement('span');
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const btn = document.createElement('button');
      btn.className = 'cal-day-btn';
      if (day <= 6) btn.classList.add('week-hi');
      if (day === state.historySelectedDay) btn.classList.add('selected');
      btn.textContent = day;
      btn.addEventListener('click', () => {
        state.historySelectedDay = day;
        state.historyActivePointIdx = (day + 3) % 7;
        renderCalendar17();
        cancelActiveTweens();
        animateHistoryChartFromZero();
      });
      grid.appendChild(btn);
    }
  }

  function animateHistoryChartFromZero() {
    const ds = HISTORY_DATASETS[state.historyPeriod] || HISTORY_DATASETS.day;
    const pts = ds.hours.map((h, i) => ({ x: HIST_X[i], y: hoursToY(h), h, mood: ds.moods[i], label: ds.labels[i] }));
    const activeIdx = Math.min(state.historyActivePointIdx, pts.length - 1);
    const activePt = pts[activeIdx];

    const strokePath = document.getElementById('histStrokePath');
    const areaPath = document.getElementById('histAreaPath');
    const areaClipRect = document.getElementById('histAreaClipRect');
    const dashLine = document.getElementById('histDashLine');
    const glowEl = document.getElementById('histActiveGlow');
    const pillEl = document.getElementById('histActivePill');
    const pillValEl = document.getElementById('histActivePillVal');
    const moodContainer = document.getElementById('histMoodPoints');

    if (!strokePath || !areaPath || !moodContainer) return;

    const lineD = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x} ${pt.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} V${HIST_BASE_Y} H${pts[0].x} Z`;

    strokePath.setAttribute('d', lineD);
    areaPath.setAttribute('d', areaD);

    const len = strokePath.getTotalLength();
    strokePath.style.strokeDasharray = `${len}`;
    strokePath.style.strokeDashoffset = `${len}`;
    if (areaClipRect) areaClipRect.setAttribute('width', '0');

    if (dashLine) {
      dashLine.setAttribute('x1', activePt.x);
      dashLine.setAttribute('x2', activePt.x);
      dashLine.setAttribute('y1', HIST_BASE_Y);
      dashLine.setAttribute('y2', HIST_BASE_Y);
    }

    if (glowEl) {
      glowEl.style.left = `${activePt.x - 17}px`;
      glowEl.style.top = `${activePt.y - 17}px`;
      glowEl.style.opacity = '0';
    }

    if (pillEl) {
      const clampedLeft = Math.max(36, Math.min(278, activePt.x - 18));
      pillEl.style.left = `${clampedLeft}px`;
      pillEl.style.top = `${Math.max(4, activePt.y - 34)}px`;
      pillEl.style.opacity = '0';
    }
    if (pillValEl) pillValEl.textContent = '0.0h';

    // Build mood point icons & day labels
    moodContainer.innerHTML = '';
    const pointBtns = pts.map((pt, i) => {
      const isActive = i === activeIdx;
      const size = isActive ? 26 : 23;
      const btn = document.createElement('button');
      btn.className = 'mood-point-btn';
      btn.style.width = `${size}px`;
      btn.style.height = `${size}px`;
      btn.style.left = `${pt.x - size / 2}px`;
      btn.style.top = `${HIST_BASE_Y - size / 2}px`;
      btn.style.opacity = '0';
      btn.style.transform = 'scale(0.3)';
      btn.title = `${pt.label}: ${pt.h.toFixed(1)}h`;
      const iconSrc = isActive && pt.mood === 'happy' ? MOOD_ICONS.happyActive : MOOD_ICONS[pt.mood];
      btn.innerHTML = `<img src="${iconSrc}" alt="${pt.label}" style="width:100%;height:100%;display:block;" />`;
      btn.addEventListener('click', () => {
        state.historyActivePointIdx = i;
        cancelActiveTweens();
        animateHistoryChartFromZero();
      });
      moodContainer.appendChild(btn);

      const lbl = document.createElement('span');
      lbl.textContent = pt.label;
      lbl.style.position = 'absolute';
      lbl.style.left = `${pt.x}px`;
      lbl.style.top = '144px';
      lbl.style.transform = 'translateX(-50%)';
      lbl.style.fontSize = '10.5px';
      lbl.style.fontWeight = isActive ? '700' : '400';
      lbl.style.color = isActive ? '#ffffff' : '#9a98b8';
      lbl.style.whiteSpace = 'nowrap';
      moodContainer.appendChild(lbl);

      return { btn, pt, size };
    });

    // 1) Draw gradient line & reveal area clip from 0 -> full
    tween({
      duration: 1150,
      easing: easeOutCubic,
      onUpdate: (p) => {
        strokePath.style.strokeDashoffset = `${len * (1 - p)}`;
        if (areaClipRect) areaClipRect.setAttribute('width', `${260 * p}`);
      },
    });

    // 2) Rise each mood emoji point from baseline 0 -> target Y
    pointBtns.forEach(({ btn, pt, size }, idx) => {
      tween({
        duration: 680,
        delay: 120 + idx * 95,
        easing: easeOutBack,
        onUpdate: (p, raw) => {
          const curY = HIST_BASE_Y + (pt.y - HIST_BASE_Y) * Math.min(1.06, p);
          btn.style.top = `${curY - size / 2}px`;
          btn.style.opacity = `${Math.min(1, raw * 2.2)}`;
          btn.style.transform = `scale(${0.3 + 0.7 * Math.min(1.1, p)})`;
        },
      });
    });

    // 3) Grow active dashed line + count pill 0.0h -> target
    tween({
      duration: 820,
      delay: 320,
      easing: easeOutCubic,
      onUpdate: (p) => {
        if (dashLine) dashLine.setAttribute('y2', `${HIST_BASE_Y + (activePt.y - HIST_BASE_Y) * p}`);
        if (glowEl) glowEl.style.opacity = `${p}`;
        if (pillEl) pillEl.style.opacity = `${p}`;
        if (pillValEl) pillValEl.textContent = `${(activePt.h * p).toFixed(1)}h`;
      },
    });
  }

  /* =========================================================
     3. SCREEN 13: 睡眠监测设置 (CircularSleepDial + Hypnogram Ribbon)
     ========================================================= */
  const S13_SCHEDULES = [
    { bed: '23:00', wake: '07:30', totalMin: 510, ratio: 1.0 },
    { bed: '22:30', wake: '06:30', totalMin: 480, ratio: 0.92 },
    { bed: '23:30', wake: '07:00', totalMin: 450, ratio: 0.84 },
  ];

  function animateMonitorSetupFromZero() {
    const sched = S13_SCHEDULES[state.s13ScheduleIdx];
    const durEl = document.getElementById('s13DurationVal');
    const rangeEl = document.getElementById('s13RangeText');
    const bedPill = document.getElementById('s13BedPill');
    const wakePill = document.getElementById('s13WakePill');
    const arcHalo = document.getElementById('s13ArcHalo');
    const arcCore = document.getElementById('s13ArcCore');
    const ribbonRect = document.getElementById('s13RibbonClipRect');

    if (rangeEl) rangeEl.textContent = `${sched.bed} - ${sched.wake}`;
    if (bedPill) bedPill.textContent = sched.bed;
    if (wakePill) wakePill.textContent = sched.wake;
    if (durEl) durEl.textContent = '0小时00分';

    // Sync home sleep plan display
    document.querySelectorAll('.js-plan-time').forEach((el) => {
      el.textContent = `${sched.bed} / ${sched.wake}`;
    });

    // Arc sweep from 0 -> target
    [arcHalo, arcCore].forEach((arc) => {
      if (!arc) return;
      const len = arc.getTotalLength();
      arc.style.strokeDasharray = `${len}`;
      arc.style.strokeDashoffset = `${len}`;
      tween({
        duration: 1150,
        easing: easeOutQuart,
        onUpdate: (p) => {
          arc.style.strokeDashoffset = `${len * (1 - sched.ratio * p)}`;
        },
      });
    });

    // Duration counter from 0 -> target
    tween({
      duration: 1050,
      easing: easeOutCubic,
      onUpdate: (p) => {
        if (durEl) durEl.textContent = formatHourMin(sched.totalMin * p);
      },
    });

    // Hypnogram ribbon left-to-right fill from 0 -> 324px
    if (ribbonRect) {
      ribbonRect.setAttribute('width', '0');
      tween({
        duration: 1200,
        delay: 140,
        easing: easeOutCubic,
        onUpdate: (p) => {
          ribbonRect.setAttribute('width', `${324 * p}`);
        },
      });
    }
  }

  /* =========================================================
     4. SCREEN 15: 智能闹钟 (12h Clock-Aligned ActiveSleepArc + Draggable Handles)
     ========================================================= */
  const S15_CYCLE_MIN = 12 * 60; // 720 min = 360 deg (1 hour = 30 deg, matches dial 12,1..11)
  const S15_PRESETS = [
    { bedMin: 9 * 60 + 25, wakeMin: 5 * 60 + 15 },  // 21:25 (9:25) -> 05:15 (5:15) = 7h 50m
    { bedMin: 11 * 60, wakeMin: 7 * 60 + 30 },      // 23:00 (11:00) -> 07:30 (7:30) = 8h 30m
    { bedMin: 10 * 60 + 30, wakeMin: 6 * 60 + 45 }, // 22:30 (10:30) -> 06:45 (6:45) = 8h 15m
  ];
  const RINGTONES = ['自然微风', '晨光鸟鸣', '温柔海浪', '森林清泉'];

  const S15_CX = 112;
  const S15_CY = 112;
  const S15_R = 94;
  const S15_MIN_DUR = 30;            // 30 minutes minimum separation
  const S15_MAX_DUR = 11 * 60 + 30;  // 11h 30m maximum on 12-hour dial

  function formatBedClockHHMM(mins) {
    const m = ((Math.round(mins) % S15_CYCLE_MIN) + S15_CYCLE_MIN) % S15_CYCLE_MIN;
    const rawH = Math.floor(m / 60);
    // Evening bedtime mapping on 12h dial: 6..11 -> 18..23, 12 -> 00, 1..5 -> 01..05
    const displayH = rawH === 0 ? 0 : rawH >= 6 ? rawH + 12 : rawH;
    const mm = m % 60;
    return `${displayH < 10 ? '0' + displayH : displayH}:${mm < 10 ? '0' + mm : mm}`;
  }

  function formatWakeClockHHMM(mins) {
    const m = ((Math.round(mins) % S15_CYCLE_MIN) + S15_CYCLE_MIN) % S15_CYCLE_MIN;
    const rawH = Math.floor(m / 60);
    // Morning wake mapping on 12h dial: 12 -> 12, 1..11 -> 01..11
    const displayH = rawH === 0 ? 12 : rawH;
    const mm = m % 60;
    return `${displayH < 10 ? '0' + displayH : displayH}:${mm < 10 ? '0' + mm : mm}`;
  }

  function calcS15Duration(bedMin, wakeMin) {
    let d = ((wakeMin - bedMin) % S15_CYCLE_MIN + S15_CYCLE_MIN) % S15_CYCLE_MIN;
    if (d === 0) d = S15_CYCLE_MIN;
    return d;
  }

  function s15Polar(degFromTop, radius = S15_R) {
    const rad = ((degFromTop - 90) * Math.PI) / 180;
    return {
      x: S15_CX + radius * Math.cos(rad),
      y: S15_CY + radius * Math.sin(rad),
    };
  }

  function buildAlarmDialTicks() {
    const g = document.getElementById('s15DialTicks');
    if (!g || g.childElementCount > 0) return;
    // Generate 96 full-circle radial ticks (3.75 deg spacing)
    const rIn = 89;
    const rOut = 99;
    const count = 96;
    for (let i = 0; i < count; i++) {
      const degFromTop = (i * 360) / count;
      const p1 = s15Polar(degFromTop, rIn);
      const p2 = s15Polar(degFromTop, rOut);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', p1.x.toFixed(2));
      line.setAttribute('y1', p1.y.toFixed(2));
      line.setAttribute('x2', p2.x.toFixed(2));
      line.setAttribute('y2', p2.y.toFixed(2));
      line.setAttribute('stroke', '#241F4A');
      line.setAttribute('stroke-width', '1.6');
      line.setAttribute('stroke-linecap', 'round');
      line.dataset.deg = degFromTop.toFixed(3);
      line.style.opacity = '0';
      g.appendChild(line);
    }
  }

  function renderAlarmDialGeometry(bedMin, sweepMin) {
    buildAlarmDialTicks();
    const arcPath = document.getElementById('s15SleepArcPath');
    const bedHandle = document.getElementById('s15BedHandle');
    const wakeHandle = document.getElementById('s15WakeHandle');
    const ticks = document.querySelectorAll('#s15DialTicks line');

    const startDeg = ((((bedMin % S15_CYCLE_MIN) + S15_CYCLE_MIN) % S15_CYCLE_MIN) / S15_CYCLE_MIN) * 360;
    const sweepDeg = Math.max(0, Math.min(359.5, (sweepMin / S15_CYCLE_MIN) * 360));
    const endDeg = (startDeg + sweepDeg) % 360;

    const pStart = s15Polar(startDeg, S15_R);
    const pEnd = s15Polar(endDeg, S15_R);

    if (arcPath) {
      arcPath.style.strokeDasharray = '';
      arcPath.style.strokeDashoffset = '';
      if (sweepDeg < 0.6) {
        arcPath.setAttribute(
          'd',
          `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)} L ${(pStart.x + 0.05).toFixed(2)} ${pStart.y.toFixed(2)}`
        );
      } else {
        const largeArc = sweepDeg > 180 ? 1 : 0;
        arcPath.setAttribute(
          'd',
          `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)} A ${S15_R} ${S15_R} 0 ${largeArc} 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`
        );
      }
    }

    if (bedHandle) {
      bedHandle.style.left = `${pStart.x.toFixed(2)}px`;
      bedHandle.style.top = `${pStart.y.toFixed(2)}px`;
    }

    if (wakeHandle) {
      wakeHandle.style.left = `${pEnd.x.toFixed(2)}px`;
      wakeHandle.style.top = `${pEnd.y.toFixed(2)}px`;
    }

    const handleMarginDeg = 10.5;
    ticks.forEach((tk) => {
      const deg = Number(tk.dataset.deg || 0);
      const offset = (deg - startDeg + 360) % 360;
      const visible = sweepDeg > handleMarginDeg * 2 && offset >= handleMarginDeg && offset <= sweepDeg - handleMarginDeg;
      tk.style.opacity = visible ? '0.95' : '0';
    });
  }

  function updateAlarmReadouts(bedMin, wakeMin, displayDurationMin) {
    const bedEl = document.getElementById('s15BedTime');
    const wakeEl = document.getElementById('s15WakeTime');
    const durEl = document.getElementById('s15DurationText');
    const hintEl = document.getElementById('s15GoalHint');
    const orbitAlarm = document.getElementById('orbitAlarmLabel');

    const bedStr = formatBedClockHHMM(bedMin);
    const wakeStr = formatWakeClockHHMM(wakeMin);
    if (bedEl) bedEl.textContent = bedStr;
    if (wakeEl) wakeEl.textContent = wakeStr;
    if (orbitAlarm) orbitAlarm.textContent = wakeStr;

    const mins = Math.max(0, Math.round(displayDurationMin));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (durEl) durEl.textContent = `${h} 小时 ${m < 10 ? '0' + m : m} 分钟`;

    if (hintEl) {
      const targetDur = calcS15Duration(bedMin, wakeMin);
      hintEl.textContent =
        targetDur >= 420 ? '此定时满足你的睡眠目标。' : '未达到 7 小时建议睡眠时长。';
    }
  }

  function animateAlarmDialFromZero() {
    buildAlarmDialTicks();
    const bedMin = state.s15BedMin;
    const wakeMin = state.s15WakeMin;
    const totalMin = calcS15Duration(bedMin, wakeMin);

    updateAlarmReadouts(bedMin, wakeMin, 0);
    renderAlarmDialGeometry(bedMin, 0);

    tween({
      duration: 1150,
      easing: easeOutQuart,
      onUpdate: (p) => {
        renderAlarmDialGeometry(bedMin, totalMin * p);
      },
    });

    tween({
      duration: 1050,
      easing: easeOutCubic,
      onUpdate: (p) => {
        updateAlarmReadouts(bedMin, wakeMin, totalMin * p);
      },
    });
  }

  function bindAlarmDialDrag() {
    const dial = document.getElementById('s15ClockDial');
    const bedHandle = document.getElementById('s15BedHandle');
    const wakeHandle = document.getElementById('s15WakeHandle');
    const bedTimeEl = document.getElementById('s15BedTime');
    const wakeTimeEl = document.getElementById('s15WakeTime');
    if (!dial) return;

    let dragMode = null; // 'wake' | 'bed' | 'arc'
    let lastRawMin = 0;
    let accumDur = 0;
    let accumBed = 0;

    const getPointerDialInfo = (ev) => {
      const rect = dial.getBoundingClientRect();
      const scaleX = rect.width / 224 || 1;
      const scaleY = rect.height / 224 || 1;
      const px = (ev.clientX - rect.left) / scaleX;
      const py = (ev.clientY - rect.top) / scaleY;
      const dx = px - S15_CX;
      const dy = py - S15_CY;
      const dist = Math.hypot(dx, dy);
      const degFromTop = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
      const rawMin = (degFromTop / 360) * S15_CYCLE_MIN;
      const snappedMin = (Math.round(rawMin / 5) * 5) % S15_CYCLE_MIN;
      return { px, py, dist, degFromTop, rawMin, snappedMin };
    };

    const setDragClasses = (mode) => {
      dial.classList.toggle('is-dragging', Boolean(mode));
      wakeHandle?.classList.toggle('is-dragging', mode === 'wake' || mode === 'arc');
      bedHandle?.classList.toggle('is-dragging', mode === 'bed' || mode === 'arc');
      wakeTimeEl?.classList.toggle('is-active', mode === 'wake' || mode === 'arc');
      bedTimeEl?.classList.toggle('is-active', mode === 'bed' || mode === 'arc');
    };

    dial.addEventListener('pointerdown', (ev) => {
      const info = getPointerDialInfo(ev);
      const bedDeg = (state.s15BedMin / S15_CYCLE_MIN) * 360;
      const wakeDeg = (state.s15WakeMin / S15_CYCLE_MIN) * 360;
      const pBed = s15Polar(bedDeg, S15_R);
      const pWake = s15Polar(wakeDeg, S15_R);
      const distWake = Math.hypot(info.px - pWake.x, info.py - pWake.y);
      const distBed = Math.hypot(info.px - pBed.x, info.py - pBed.y);

      const hitWake = Boolean(ev.target.closest('#s15WakeHandle')) || (distWake <= 24 && distWake <= distBed);
      const hitBed = !hitWake && (Boolean(ev.target.closest('#s15BedHandle')) || distBed <= 24);

      if (hitWake) {
        dragMode = 'wake';
      } else if (hitBed) {
        dragMode = 'bed';
      } else if (info.dist >= 68 && info.dist <= 118) {
        const curDur = calcS15Duration(state.s15BedMin, state.s15WakeMin);
        const sweepDeg = (curDur / S15_CYCLE_MIN) * 360;
        const relDeg = (info.degFromTop - bedDeg + 360) % 360;
        if (relDeg <= sweepDeg) {
          dragMode = 'arc';
        } else {
          // Clicking anywhere on the outer dark track jumps & drags the alarm handle there
          dragMode = 'wake';
          let jumpDur = ((info.snappedMin - state.s15BedMin) % S15_CYCLE_MIN + S15_CYCLE_MIN) % S15_CYCLE_MIN;
          jumpDur = Math.max(S15_MIN_DUR, Math.min(S15_MAX_DUR, jumpDur));
          state.s15WakeMin = (state.s15BedMin + jumpDur) % S15_CYCLE_MIN;
        }
      } else {
        return;
      }

      ev.preventDefault();
      cancelActiveTweens();

      lastRawMin = info.rawMin;
      accumDur = calcS15Duration(state.s15BedMin, state.s15WakeMin);
      accumBed = state.s15BedMin;

      renderAlarmDialGeometry(state.s15BedMin, accumDur);
      updateAlarmReadouts(state.s15BedMin, state.s15WakeMin, accumDur);
      setDragClasses(dragMode);

      try {
        dial.setPointerCapture(ev.pointerId);
      } catch (_) {
        // Ignore if pointer capture is unavailable
      }
    });

    dial.addEventListener('pointermove', (ev) => {
      if (!dragMode) return;
      ev.preventDefault();
      const info = getPointerDialInfo(ev);
      let delta = info.rawMin - lastRawMin;
      if (delta > S15_CYCLE_MIN / 2) delta -= S15_CYCLE_MIN;
      if (delta < -S15_CYCLE_MIN / 2) delta += S15_CYCLE_MIN;
      lastRawMin = info.rawMin;

      if (dragMode === 'wake') {
        accumDur = Math.max(S15_MIN_DUR, Math.min(S15_MAX_DUR, accumDur + delta));
        const snappedDur = Math.max(
          S15_MIN_DUR,
          Math.min(S15_MAX_DUR, Math.round(accumDur / 5) * 5)
        );
        state.s15WakeMin = (state.s15BedMin + snappedDur) % S15_CYCLE_MIN;
      } else if (dragMode === 'bed') {
        accumDur = Math.max(S15_MIN_DUR, Math.min(S15_MAX_DUR, accumDur - delta));
        const snappedDur = Math.max(
          S15_MIN_DUR,
          Math.min(S15_MAX_DUR, Math.round(accumDur / 5) * 5)
        );
        state.s15BedMin = ((state.s15WakeMin - snappedDur) % S15_CYCLE_MIN + S15_CYCLE_MIN) % S15_CYCLE_MIN;
      } else if (dragMode === 'arc') {
        const dur = calcS15Duration(state.s15BedMin, state.s15WakeMin);
        accumBed = ((accumBed + delta) % S15_CYCLE_MIN + S15_CYCLE_MIN) % S15_CYCLE_MIN;
        state.s15BedMin = (Math.round(accumBed / 5) * 5) % S15_CYCLE_MIN;
        state.s15WakeMin = (state.s15BedMin + dur) % S15_CYCLE_MIN;
      }

      const curDur = calcS15Duration(state.s15BedMin, state.s15WakeMin);
      renderAlarmDialGeometry(state.s15BedMin, curDur);
      updateAlarmReadouts(state.s15BedMin, state.s15WakeMin, curDur);
    });

    const endDrag = (ev) => {
      if (!dragMode) return;
      dragMode = null;
      setDragClasses(null);
      try {
        if (ev?.pointerId != null && dial.hasPointerCapture(ev.pointerId)) {
          dial.releasePointerCapture(ev.pointerId);
        }
      } catch (_) {
        // Ignore
      }
    };

    dial.addEventListener('pointerup', endDrag);
    dial.addEventListener('pointercancel', endDrag);
  }

  /* =========================================================
     5. SCREEN 18: 我的 (SleepGoalRing 0 -> 7.8 小时)
     ========================================================= */
  const GOAL_OPTIONS = [7.0, 7.5, 7.8, 8.0, 8.5];

  function animateGoalRingFromZero() {
    const hours = GOAL_OPTIONS[state.goalHoursIdx];
    const ring = document.getElementById('goalRingArc');
    const valEl = document.getElementById('goalHoursValue');
    if (!ring || !valEl) return;

    const circ = 2 * Math.PI * 50; // r = 50 -> 314.159
    // Map 7.8h to ~0.835 arc matching Figma's visual arc
    const targetRatio = Math.min(0.96, (hours / 9.35));
    ring.style.strokeDasharray = `${circ}`;
    ring.style.strokeDashoffset = `${circ}`;
    valEl.textContent = '0.0 小时';

    tween({
      duration: 1150,
      easing: easeOutQuart,
      onUpdate: (p) => {
        ring.style.strokeDashoffset = `${circ * (1 - targetRatio * p)}`;
        valEl.textContent = `${(hours * p).toFixed(1)} 小时`;
      },
    });
  }

  /* =========================================================
     6. SCREEN 11: 定时关闭 (TimerRing 0 -> target min)
     ========================================================= */
  function animateTimerDialFromZero(targetMinutes) {
    const ring = document.getElementById('timerRingArc');
    const valEl = document.getElementById('timerDialValue');
    const unitEl = document.getElementById('timerDialUnit');
    if (!ring || !valEl) return;

    const circ = 2 * Math.PI * 98; // r = 98 -> 615.75
    // Visually rich arc: 30min matches Figma ~68% arc; scale smoothly for 15..90
    const ratioMap = { 15: 0.36, 30: 0.68, 45: 0.78, 60: 0.86, 90: 0.96 };
    const targetRatio = ratioMap[targetMinutes] || Math.min(0.96, Math.max(0.2, targetMinutes / 90));

    ring.style.strokeDasharray = `${circ}`;
    ring.style.strokeDashoffset = `${circ}`;
    valEl.textContent = '0';
    if (unitEl) unitEl.textContent = '分钟';

    tween({
      duration: 1000,
      easing: easeOutQuart,
      onUpdate: (p) => {
        ring.style.strokeDashoffset = `${circ * (1 - targetRatio * p)}`;
        valEl.textContent = `${Math.round(targetMinutes * p)}`;
      },
    });
  }

  /* =========================================================
     7. SCREEN 09: 声音组合 (Mixer Bars 0% -> target%)
     ========================================================= */
  const MIXER_PRESETS = [
    { rain: 70, forest: 50, waves: 30, name: '雨林海风' },
    { rain: 85, forest: 35, waves: 15, name: '深夜听雨' },
    { rain: 25, forest: 80, waves: 60, name: '海岛森呼吸' },
  ];

  function setMixerRowUI(row, pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const activeBar = row.querySelector('.mixer-track-active');
    const thumb = row.querySelector('.mixer-thumb');
    const pctText = row.querySelector('.mixer-pct');
    if (activeBar) activeBar.style.width = `${clamped}%`;
    if (thumb) thumb.style.left = `${clamped}%`;
    if (pctText) pctText.textContent = `${clamped}%`;
  }

  function animateMixerFromZero() {
    document.querySelectorAll('#screen-09 .mixer-row').forEach((row, idx) => {
      const key = row.dataset.mixer;
      const target = state.mixerValues[key] ?? Number(row.dataset.target || 50);
      setMixerRowUI(row, 0);
      tween({
        duration: 900,
        delay: idx * 120,
        easing: easeOutCubic,
        onUpdate: (p) => setMixerRowUI(row, target * p),
      });
    });
  }

  /* =========================================================
     8. SCREEN 10: 深夜雨声 (48-Bar Waveform 0 -> Target + Live Motion)
     ========================================================= */
  const WAVE_HEIGHTS = [
    6,12,24,18,10,8,14,10,18,12,20,28,22,12,16,14,
    8,12,16,24,28,18,10,22,26,14,10,8,10,8,16,24,
    20,28,26,16,12,16,10,12,22,14,24,28,16,18,22,12,
  ];

  const TRACKS = [
    { title: '深夜雨声', meta: '助眠  ·  30:00', cover: './assets/3d43670ca0fa7fcf.png', sec: 24 * 60 + 36 },
    { title: '屋檐雨声', meta: '自然  ·  60:00', cover: './assets/d576f55590edc756.png', sec: 48 * 60 + 12 },
    { title: '森林小雨', meta: '放松  ·  45:00', cover: './assets/1c9048b9640e9c6e.png', sec: 36 * 60 + 45 },
    { title: '雨中湖畔', meta: '助眠  ·  30:00', cover: './assets/86a8d131947ef1b3.png', sec: 27 * 60 + 18 },
    { title: '风声', meta: '自然  ·  40:00', cover: './assets/d82d07f14a395876.png', sec: 31 * 60 + 50 },
    { title: '海浪', meta: '放松  ·  50:00', cover: './assets/86a8d131947ef1b3.png', sec: 41 * 60 + 20 },
  ];

  function initWaveformBars() {
    const wrap = document.getElementById('audioWaveform10');
    if (!wrap || wrap.childElementCount > 0) return;
    WAVE_HEIGHTS.forEach((h, i) => {
      const bar = document.createElement('div');
      bar.className = 'wave-bar';
      bar.dataset.baseHeight = h;
      bar.style.height = `${h}px`;
      bar.style.background = i % 3 === 0 ? '#e3aeff' : '#b593e8';
      wrap.appendChild(bar);
    });
  }

  function animateWaveformFromZero() {
    initWaveformBars();
    state.waveIntroFactor = 0;
    const bars = document.querySelectorAll('#audioWaveform10 .wave-bar');
    bars.forEach((bar) => {
      bar.style.height = '2px';
      bar.classList.remove('peak');
    });
    tween({
      duration: 720,
      easing: easeOutCubic,
      onUpdate: (p) => {
        state.waveIntroFactor = p;
      },
    });
  }

  function renderWaveformFrame(ts) {
    if (state.currentScreen !== '10') {
      state.waveRaf = 0;
      return;
    }
    if (!state.waveLastTs) state.waveLastTs = ts;
    const dt = Math.min(0.06, (ts - state.waveLastTs) / 1000);
    state.waveLastTs = ts;

    if (state.playerPlaying) {
      state.playerWavePhase += dt * 3.4;
    }

    const bars = document.querySelectorAll('#audioWaveform10 .wave-bar');
    const intro = state.waveIntroFactor;
    const t = state.playerWavePhase;
    bars.forEach((bar, i) => {
      const base = Number(bar.dataset.baseHeight);
      const stagger = Math.max(0, Math.min(1, intro * 1.45 - (i / bars.length) * 0.45));
      if (!state.playerPlaying) {
        const calmH = Math.max(3, base * 0.32 * stagger);
        bar.style.height = `${calmH.toFixed(1)}px`;
        bar.style.opacity = '0.52';
        bar.classList.remove('peak');
        return;
      }
      const h1 = Math.sin(t + i * 0.38);
      const h2 = Math.cos(t * 1.65 - i * 0.24);
      const h3 = Math.sin(t * 2.4 + i * 0.72) * 0.25;
      const env = 0.62 + 0.56 * ((h1 * 0.55 + h2 * 0.3 + h3 + 1) * 0.5) + 0.22 * Math.abs(h1);
      const heightPx = Math.max(3, Math.min(36, base * env * stagger));
      bar.style.height = `${heightPx.toFixed(1)}px`;
      bar.style.opacity = `${(0.66 + (heightPx / 36) * 0.34).toFixed(2)}`;
      bar.classList.toggle('peak', heightPx > 24);
    });

    state.waveRaf = requestAnimationFrame(renderWaveformFrame);
  }

  function startWaveformLoop() {
    initWaveformBars();
    state.waveLastTs = 0;
    if (!state.waveRaf) {
      state.waveRaf = requestAnimationFrame(renderWaveformFrame);
    }
  }

  function stopWaveformLoop() {
    if (state.waveRaf) {
      cancelAnimationFrame(state.waveRaf);
      state.waveRaf = 0;
    }
  }

  function loadTrackByName(name) {
    const idx = TRACKS.findIndex((t) => t.title === name);
    state.playerTrackIdx = idx >= 0 ? idx : 0;
    applyCurrentTrack();
    navigateTo('10');
  }

  function applyCurrentTrack() {
    const t = TRACKS[state.playerTrackIdx];
    state.playerSeconds = t.sec;
    const navT = document.getElementById('playerNavTitle');
    const mainT = document.getElementById('playerTrackTitle');
    const meta = document.getElementById('playerTrackMeta');
    const img = document.getElementById('playerCoverImg');
    const orbitSound = document.getElementById('orbitSoundLabel');
    if (navT) navT.textContent = t.title;
    if (mainT) mainT.textContent = t.title;
    if (meta) meta.textContent = t.meta;
    if (img) img.src = t.cover;
    if (orbitSound) orbitSound.textContent = t.title;
    updatePlayerClockDisplay();
  }

  function updatePlayerClockDisplay() {
    const el = document.getElementById('playerTimerDisplay');
    if (!el) return;
    const m = Math.floor(state.playerSeconds / 60);
    const s = state.playerSeconds % 60;
    el.textContent = `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
  }

  /* =========================================================
     9. SCREEN 12: 冥想与呼吸 — 4-7-8 有机呼吸动效 (含呼气动态波纹!)
     ========================================================= */
  const BREATH_MODES = [
    {
      title: '4-7-8 呼吸法',
      desc: '放松身心，缓解压力',
      phases: [
        { name: '吸气', duration: 4 },
        { name: '停留', duration: 7 },
        { name: '呼气', duration: 8 },
      ],
    },
    {
      title: '4-4-4 箱式呼吸',
      desc: '平稳心率，专注当下',
      phases: [
        { name: '吸气', duration: 4 },
        { name: '停留', duration: 4 },
        { name: '呼气', duration: 4 },
      ],
    },
    {
      title: '4-2-6 助眠呼吸',
      desc: '放缓呼气，温柔入眠',
      phases: [
        { name: '吸气', duration: 4 },
        { name: '停留', duration: 2 },
        { name: '呼气', duration: 6 },
      ],
    },
  ];

  // Radial offsets for each of the 5 Figma petals relative to (120, 120)
  const PETAL_VECTORS = [
    { dx: 0, dy: -18, rotDir: 1 },
    { dx: 18, dy: -6, rotDir: -1 },
    { dx: 12, dy: 16, rotDir: 1 },
    { dx: -12, dy: 16, rotDir: -1 },
    { dx: -18, dy: -6, rotDir: 1 },
  ];

  const PLAY_SVG_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="#13112e"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
  const PAUSE_IMG_ICON = `<img src="./assets/4d632d0c929653bd.svg" alt="" />`;

  function syncBreathModeUI() {
    const mode = BREATH_MODES[state.breathModeIdx];
    const titleEl = document.getElementById('breathModeTitle');
    const descEl = document.getElementById('breathModeDesc');
    if (titleEl) titleEl.textContent = mode.title;
    if (descEl) descEl.textContent = mode.desc;

    const cards = document.querySelectorAll('#breathPhaseCards .breath-phase-card');
    cards.forEach((card, idx) => {
      const secEl = card.querySelector('.phase-sec-text');
      if (secEl && mode.phases[idx]) {
        secEl.textContent = `${mode.phases[idx].duration}秒`;
      }
    });
  }

  function renderBreathFrame(ts) {
    if (state.currentScreen !== '12') {
      state.breathRaf = 0;
      return;
    }

    if (!state.breathLastTs) state.breathLastTs = ts;
    const dt = Math.min(0.08, (ts - state.breathLastTs) / 1000);
    state.breathLastTs = ts;

    const mode = BREATH_MODES[state.breathModeIdx];
    let phase = mode.phases[state.breathPhaseIdx];

    if (state.breathPlaying) {
      state.breathElapsed += dt;
      if (state.breathElapsed >= phase.duration) {
        state.breathElapsed -= phase.duration;
        state.breathPhaseIdx = (state.breathPhaseIdx + 1) % mode.phases.length;
        phase = mode.phases[state.breathPhaseIdx];
      }
    }

    const progress = Math.min(1, state.breathElapsed / phase.duration);
    const remaining = Math.max(0.1, phase.duration - state.breathElapsed);

    // Compute organic breathing level (0 = contracted, 1 = fully expanded)
    let level = 0;
    let petalSpinDeg = 0;
    let exhaleWaveStrength = 0;
    let exhaleBreathPulse = 0;

    if (state.breathPhaseIdx === 0) {
      // 吸气: smooth bloom outward 0 -> 1
      level = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      petalSpinDeg = -10 + 22 * level;
    } else if (state.breathPhaseIdx === 1) {
      // 停留: held full with soft serene harmonic breathing float
      const floatWave = Math.sin(state.breathElapsed * 2.3) * 0.045;
      level = 1.0 + floatWave;
      petalSpinDeg = 12 + Math.sin(state.breathElapsed * 1.4) * 4;
    } else {
      // 呼气: even full-duration contraction 1 -> 0 + organic rhythmic breathing undulation + exhale wave ripples!
      const smoothCosineOut = 0.5 + 0.5 * Math.cos(Math.PI * progress); // 1 -> 0 evenly across 8s
      exhaleBreathPulse = Math.sin(state.breathElapsed * 2.5) * 0.075;
      level = Math.max(0.02, Math.min(1.06, smoothCosineOut + exhaleBreathPulse));
      petalSpinDeg = 12 - 26 * (1 - smoothCosineOut) + Math.sin(state.breathElapsed * 1.8) * 3.5;
      exhaleWaveStrength = 1;
    }

    // Update each of the 5 petals with organic staggered bloom/contraction
    const petals = document.querySelectorAll('#breathPetalGroup .breath-petal');
    petals.forEach((petal, idx) => {
      const vec = PETAL_VECTORS[idx];
      const staggerSpeed = state.breathPhaseIdx === 2 ? 0.0022 : 0.0014;
      const staggerAmp = state.breathPhaseIdx === 2 ? 0.05 : 0.028;
      const stagger = Math.sin(ts * staggerSpeed + idx * 1.25) * staggerAmp;
      const pScale = 0.70 + (level + stagger) * 0.44; // 0.70 -> 1.14
      const radialShift = (level - 0.48) * 0.58;
      const tx = (vec.dx * radialShift).toFixed(2);
      const ty = (vec.dy * radialShift).toFixed(2);
      const rot = (petalSpinDeg * vec.rotDir + idx * 1.2).toFixed(2);
      petal.style.transform = `translate(${tx}px, ${ty}px) rotate(${rot}deg) scale(${pScale.toFixed(3)})`;
      petal.style.opacity = `${Math.max(0.48, Math.min(0.98, 0.58 + level * 0.38)).toFixed(3)}`;
    });

    // Update center glowing orb
    const core = document.getElementById('breathCore');
    if (core) {
      const coreScale = 0.80 + level * 0.32; // 0.80 -> 1.12
      core.style.transform = `scale(${coreScale.toFixed(3)})`;
    }

    // Update luminous inner breathing ring (alive during exhale & subtle during hold)
    const coreRing = document.getElementById('breathCoreRing');
    if (coreRing) {
      if (exhaleWaveStrength > 0) {
        const ringBreath = 0.86 + level * 0.36 + exhaleBreathPulse * 0.9;
        coreRing.style.transform = `scale(${ringBreath.toFixed(3)})`;
        coreRing.style.opacity = `${(0.38 + 0.42 * (0.5 + 0.5 * Math.sin(state.breathElapsed * 2.5))).toFixed(3)}`;
      } else if (state.breathPhaseIdx === 1) {
        coreRing.style.transform = `scale(${(1.10 + Math.sin(state.breathElapsed * 2.3) * 0.05).toFixed(3)})`;
        coreRing.style.opacity = '0.32';
      } else {
        coreRing.style.transform = `scale(${(0.84 + level * 0.28).toFixed(3)})`;
        coreRing.style.opacity = `${(0.18 * level).toFixed(3)}`;
      }
    }

    // Update ambient radial aura
    const glow = document.getElementById('breathAmbientGlow');
    if (glow) {
      const glowScale = 0.76 + level * 0.50;
      glow.style.transform = `scale(${glowScale.toFixed(3)})`;
      glow.style.opacity = `${(0.45 + level * 0.52).toFixed(3)}`;
      glow.style.background =
        state.breathPhaseIdx === 2
          ? 'radial-gradient(circle, rgba(130, 217, 237, 0.42) 0%, rgba(144, 160, 250, 0.22) 48%, rgba(130, 217, 237, 0) 76%)'
          : 'radial-gradient(circle, rgba(144, 160, 250, 0.36) 0%, rgba(186, 148, 255, 0.18) 46%, rgba(144, 160, 250, 0) 74%)';
    }

    // Update 3 soft exhale breath-wave ripples radiating rhythmically during 呼气
    const r1 = document.getElementById('breathRipple1');
    const r2 = document.getElementById('breathRipple2');
    const r3 = document.getElementById('breathRipple3');
    if (r1 && r2 && r3) {
      if (exhaleWaveStrength > 0) {
        const w1 = (progress * 3) % 1;
        const w2 = (progress * 3 + 0.333) % 1;
        const w3 = (progress * 3 + 0.666) % 1;
        r1.style.transform = `scale(${(0.82 + w1 * 1.32).toFixed(3)})`;
        r1.style.opacity = `${(Math.sin(w1 * Math.PI) * 0.78).toFixed(3)}`;
        r2.style.transform = `scale(${(0.82 + w2 * 1.32).toFixed(3)})`;
        r2.style.opacity = `${(Math.sin(w2 * Math.PI) * 0.66).toFixed(3)}`;
        r3.style.transform = `scale(${(0.82 + w3 * 1.32).toFixed(3)})`;
        r3.style.opacity = `${(Math.sin(w3 * Math.PI) * 0.54).toFixed(3)}`;
      } else {
        r1.style.opacity = '0';
        r2.style.opacity = '0';
        r3.style.opacity = '0';
      }
    }

    // Update center label & countdown with subtle breathing scale
    const labelEl = document.getElementById('breathPhaseLabel');
    const timerEl = document.getElementById('breathPhaseTimer');
    if (labelEl) {
      if (labelEl.textContent !== phase.name) labelEl.textContent = phase.name;
      const textScale = 0.93 + level * 0.15;
      labelEl.style.transform = `scale(${textScale.toFixed(3)})`;
    }
    if (timerEl) {
      timerEl.textContent = `${remaining.toFixed(1)}s`;
    }

    // Highlight active phase card & fill its bottom progress bar from 0 -> 100%
    const cards = document.querySelectorAll('#breathPhaseCards .breath-phase-card');
    cards.forEach((card, idx) => {
      const isAct = idx === state.breathPhaseIdx;
      card.classList.toggle('active-phase', isAct);
      card.classList.toggle('exhale-glow', isAct && idx === 2);
      const bar = card.querySelector('.breath-card-progress');
      if (bar) {
        bar.style.width = isAct ? `${(progress * 100).toFixed(1)}%` : '0%';
      }
    });

    state.breathRaf = requestAnimationFrame(renderBreathFrame);
  }

  function startBreathingLoop() {
    syncBreathModeUI();
    state.breathLastTs = 0;
    if (!state.breathRaf) {
      state.breathRaf = requestAnimationFrame(renderBreathFrame);
    }
  }

  function stopBreathingLoop() {
    if (state.breathRaf) {
      cancelAnimationFrame(state.breathRaf);
      state.breathRaf = 0;
    }
  }

  /* =========================================================
     10. WIRE ALL INTERACTIVE CONTROLS ACROSS ALL 18 SCREENS
     ========================================================= */
  function bindInteractions() {
    // Declarative navigation links [data-go], [data-back], [data-toast], [data-play-track]
    document.addEventListener('click', (e) => {
      const backBtn = e.target.closest('[data-back]');
      if (backBtn) {
        e.stopPropagation();
        goBack();
        return;
      }

      const navHeartBtn = e.target.closest('.js-nav-heart');
      if (navHeartBtn) {
        e.stopPropagation();
        const nextLiked = navHeartBtn.dataset.liked !== 'true';
        navHeartBtn.dataset.liked = nextLiked ? 'true' : 'false';
        navHeartBtn.setAttribute('aria-pressed', nextLiked ? 'true' : 'false');
        navHeartBtn.classList.toggle('is-liked', nextLiked);
        const img = navHeartBtn.querySelector('img');
        if (img) {
          img.src = nextLiked ? './assets/nav-heart-red.svg' : './assets/a91905d9af1a9164.svg';
        }
        navHeartBtn.classList.remove('heart-pop');
        void navHeartBtn.offsetWidth;
        navHeartBtn.classList.add('heart-pop');
        if (nextLiked) {
          const rect = navHeartBtn.getBoundingClientRect();
          spawnHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, true);
        }
        showToast(nextLiked ? '已添加到收藏' : '已取消收藏');
        return;
      }

      const heartBtn = e.target.closest('.js-heart');
      if (heartBtn) {
        e.stopPropagation();
        const liked = heartBtn.dataset.liked === 'true';
        heartBtn.dataset.liked = liked ? 'false' : 'true';
        const img = heartBtn.querySelector('img');
        if (img) {
          img.src = liked ? './assets/21693a0a7950981b.svg' : './assets/b1dc6d1e7b2854f2.svg';
        }
        showToast(liked ? '已取消收藏' : '已添加到收藏的声音');
        return;
      }

      const toggleBtn = e.target.closest('.toggle-switch');
      if (toggleBtn) {
        e.stopPropagation();
        const isOn = toggleBtn.classList.toggle('on');
        toggleBtn.setAttribute('aria-checked', isOn ? 'true' : 'false');
        if (toggleBtn.id === 'toggleNightMode') {
          document.getElementById('phoneViewport')?.classList.toggle('night-dim', isOn);
          showToast(isOn ? '夜间模式已开启' : '夜间模式已关闭');
        }
        return;
      }

      const playTrackEl = e.target.closest('[data-play-track]');
      if (playTrackEl) {
        e.stopPropagation();
        loadTrackByName(playTrackEl.dataset.playTrack);
        return;
      }

      const toastEl = e.target.closest('[data-toast]');
      if (toastEl) {
        showToast(toastEl.dataset.toast);
        return;
      }

      const goEl = e.target.closest('[data-go]');
      if (goEl) {
        const isBottomTab = Boolean(goEl.closest('.bottom-tab-bar'));
        navigateTo(goEl.dataset.go, true, isBottomTab ? { instant: true } : {});
      }
    });

    // Side panel quick controls
    document.getElementById('btnReplayAnim')?.addEventListener('click', () => {
      cancelActiveTweens();
      if (state.currentScreen === '12') {
        state.breathPhaseIdx = 2; // Jump straight to 呼气 so user can see exhale breathing too, or restart cycle
        state.breathElapsed = 0;
        state.breathPlaying = true;
        showToast('已切换至「呼气」呼吸动效演示');
      } else {
        triggerScreenEntranceAnimation(state.currentScreen);
        showToast('已重播从 0 填充动画');
      }
    });

    document.getElementById('btnJumpBreath')?.addEventListener('click', () => {
      navigateTo('12');
    });

    // Screen 03: Multi-select Sleep Needs
    document.querySelectorAll('#screen-03 .need-card').forEach((card) => {
      card.addEventListener('click', () => {
        card.classList.toggle('selected');
      });
    });

    document.getElementById('btnConfirmNeeds')?.addEventListener('click', () => {
      const count = document.querySelectorAll('#screen-03 .need-card.selected').length;
      showToast(`已为你定制 ${Math.max(1, count)} 项睡眠改善方案`);
      navigateTo('04');
    });

    // Screen 05: Save Plan -> open centered iOS alert dialog
    const savePlanModal = document.getElementById('savePlanModal');
    const savePlanModalDesc = document.getElementById('savePlanModalDesc');
    const closeSavePlanModal = () => {
      if (!savePlanModal) return;
      savePlanModal.classList.remove('open');
      savePlanModal.setAttribute('aria-hidden', 'true');
    };
    const openSavePlanModal = () => {
      if (!savePlanModal) return;
      if (savePlanModalDesc) {
        const soundName = document.getElementById('orbitSoundLabel')?.textContent || '深夜雨声';
        const timerText = document.getElementById('orbitTimerLabel')?.textContent || '30 分钟';
        const alarmText = document.getElementById('orbitAlarmLabel')?.textContent || '07:30';
        savePlanModalDesc.textContent = `已配置${soundName}、定时关闭 ${timerText} 及智能闹钟 ${alarmText}，保存后将立即应用到今夜睡眠计划。`;
      }
      savePlanModal.classList.add('open');
      savePlanModal.setAttribute('aria-hidden', 'false');
    };

    document.getElementById('btnSavePlan')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openSavePlanModal();
    });
    document.getElementById('btnSavePlanCancel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSavePlanModal();
    });
    document.getElementById('btnSavePlanConfirm')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSavePlanModal();
      showToast('个性化睡眠方案已保存，开始监测');
      navigateTo('14');
    });
    savePlanModal?.addEventListener('click', (e) => {
      if (e.target === savePlanModal) closeSavePlanModal();
    });

    // On-Screen Virtual Keyboard for Search Bars (Screens 04 -> 06, 06, 07)
    const iosKeyboard = document.getElementById('iosKeyboard');
    let activeSearchInput = null;
    let kbLowercase = false;

    let kbOpenTimer = null;
    const openVirtualKeyboard = (inputEl) => {
      if (!iosKeyboard) return;
      if (kbOpenTimer) {
        clearTimeout(kbOpenTimer);
        kbOpenTimer = null;
      }
      if (inputEl) activeSearchInput = inputEl;
      iosKeyboard.classList.add('open');
      iosKeyboard.setAttribute('aria-hidden', 'false');
    };
    const closeVirtualKeyboard = () => {
      if (kbOpenTimer) {
        clearTimeout(kbOpenTimer);
        kbOpenTimer = null;
      }
      if (!iosKeyboard) return;
      iosKeyboard.classList.remove('open');
      iosKeyboard.setAttribute('aria-hidden', 'true');
      activeSearchInput?.blur();
    };

    // Screen 04 search bar -> right-to-left slide to Screen 06, then keyboard slides smoothly up from bottom
    document.getElementById('searchBar04')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateTo('06');
      const inp6 = document.getElementById('searchInput06');
      if (inp6) {
        if (kbOpenTimer) clearTimeout(kbOpenTimer);
        kbOpenTimer = setTimeout(() => {
          kbOpenTimer = null;
          if (state.currentScreen === '06') {
            inp6.focus();
            openVirtualKeyboard(inp6);
          }
        }, 380);
      }
    });

    // Screen 06 & 07 search bars -> tap to show keyboard
    ['searchForm06', 'searchForm07'].forEach((formId) => {
      const form = document.getElementById(formId);
      const inp = form?.querySelector('input');
      if (!form || !inp) return;
      form.addEventListener('click', (e) => {
        if (e.target.closest('.search-submit-btn')) return;
        e.stopPropagation();
        inp.focus();
        openVirtualKeyboard(inp);
      });
      inp.addEventListener('focus', () => openVirtualKeyboard(inp));
    });

    // Virtual keyboard interactive keys
    iosKeyboard?.addEventListener('click', (e) => {
      e.stopPropagation();
      const suggestBtn = e.target.closest('[data-kb-insert]');
      if (suggestBtn && activeSearchInput) {
        activeSearchInput.value = suggestBtn.dataset.kbInsert;
        activeSearchInput.focus();
        return;
      }
      const keyBtn = e.target.closest('.kb-key');
      if (!keyBtn) return;
      const targetInp =
        activeSearchInput ||
        (state.currentScreen === '07'
          ? document.getElementById('searchInput07')
          : document.getElementById('searchInput06'));

      const char = keyBtn.dataset.kbChar;
      const action = keyBtn.dataset.kbAction;
      if (char && targetInp) {
        const out = kbLowercase ? char.toLowerCase() : char;
        targetInp.value = (targetInp.value || '') + out;
        targetInp.focus();
        return;
      }
      if (action === 'backspace' && targetInp) {
        targetInp.value = (targetInp.value || '').slice(0, -1);
        targetInp.focus();
        return;
      }
      if (action === 'shift') {
        kbLowercase = !kbLowercase;
        iosKeyboard.querySelectorAll('[data-kb-char]').forEach((k) => {
          const c = k.dataset.kbChar;
          if (c && c.trim()) k.textContent = kbLowercase ? c.toLowerCase() : c.toUpperCase();
        });
        return;
      }
      if (action === 'search') {
        closeVirtualKeyboard();
        if (state.currentScreen === '06') {
          syncSearchAndGo(document.getElementById('searchInput06')?.value);
        } else if (state.currentScreen === '07') {
          showToast(`已搜索「${document.getElementById('searchInput07')?.value || '全部'}」`);
        }
        return;
      }
    });

    document.getElementById('kbDoneBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeVirtualKeyboard();
    });

    // Clicking blank area anywhere dismisses keyboard
    document.addEventListener('click', (e) => {
      if (!iosKeyboard || !iosKeyboard.classList.contains('open')) return;
      if (e.target.closest('.search-bar') || e.target.closest('#iosKeyboard')) return;
      closeVirtualKeyboard();
    });

    // Escape closes modal or keyboard
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSavePlanModal();
        closeVirtualKeyboard();
      }
    });

    // Screen 06 & 07: Search & Filter Tabs
    const syncSearchAndGo = (query) => {
      closeVirtualKeyboard();
      const q = (query || '').trim() || '雨声';
      const inp6 = document.getElementById('searchInput06');
      const inp7 = document.getElementById('searchInput07');
      if (inp6) inp6.value = q;
      if (inp7) inp7.value = q;
      navigateTo('07');
    };

    document.getElementById('searchForm06')?.addEventListener('submit', (e) => {
      e.preventDefault();
      syncSearchAndGo(document.getElementById('searchInput06')?.value);
    });
    document.getElementById('clearSearch06')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const inp = document.getElementById('searchInput06');
      if (inp) { inp.value = ''; inp.focus(); openVirtualKeyboard(inp); }
    });
    document.querySelectorAll('.js-search-chip').forEach((chip) => {
      chip.addEventListener('click', () => syncSearchAndGo(chip.dataset.query));
    });

    document.getElementById('clearSearch07')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const inp = document.getElementById('searchInput07');
      if (inp) { inp.value = ''; inp.focus(); openVirtualKeyboard(inp); }
    });
    document.getElementById('searchForm07')?.addEventListener('submit', (e) => {
      e.preventDefault();
      closeVirtualKeyboard();
      showToast(`已搜索「${document.getElementById('searchInput07')?.value || '全部'}」`);
    });

    document.querySelectorAll('#filterTabs07 .pill-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#filterTabs07 .pill-btn').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const filter = tab.dataset.filter;
        document.querySelectorAll('#resultList07 .result-card').forEach((card) => {
          const match = filter === '全部' || filter === '功能' || card.dataset.category === filter;
          card.style.display = match ? 'flex' : 'none';
        });
      });
    });

    // Screen 08: Category Filter Tabs
    document.querySelectorAll('#catTabs08 .pill-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#catTabs08 .pill-btn').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const cat = tab.dataset.cat;
        document.querySelectorAll('#catGrid08 .cat-card').forEach((card) => {
          const match = cat === '全部' || card.dataset.catGroup === cat;
          card.classList.toggle('dimmed', !match);
        });
      });
    });

    // Screen 09: Draggable Mixer Sliders & Presets
    document.querySelectorAll('#screen-09 .mixer-row').forEach((row) => {
      const wrap = row.querySelector('.mixer-track-wrap');
      const key = row.dataset.mixer;
      if (!wrap) return;

      const updateFromClientX = (clientX) => {
        const rect = wrap.getBoundingClientRect();
        const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
        state.mixerValues[key] = pct;
        setMixerRowUI(row, pct);
      };

      let dragging = false;
      wrap.addEventListener('pointerdown', (ev) => {
        dragging = true;
        wrap.setPointerCapture(ev.pointerId);
        updateFromClientX(ev.clientX);
      });
      wrap.addEventListener('pointermove', (ev) => {
        if (dragging) updateFromClientX(ev.clientX);
      });
      wrap.addEventListener('pointerup', () => { dragging = false; });
      wrap.addEventListener('pointercancel', () => { dragging = false; });
    });

    // Screen 09: AddSoundBtn -> navigate to 08 助眠分类 (matches Figma 0:1102 -> 0:1016)
    document.getElementById('btnAddSound')?.addEventListener('click', () => {
      navigateTo('08');
    });

    const applyMixerPreset = (delta) => {
      state.mixerPresetIdx = (state.mixerPresetIdx + delta + MIXER_PRESETS.length) % MIXER_PRESETS.length;
      const p = MIXER_PRESETS[state.mixerPresetIdx];
      state.mixerValues = { rain: p.rain, forest: p.forest, waves: p.waves };
      cancelActiveTweens();
      animateMixerFromZero();
      showToast(`已切换混音预设：${p.name}`);
    };
    document.getElementById('mixerPresetPrev')?.addEventListener('click', () => applyMixerPreset(-1));
    document.getElementById('mixerPresetNext')?.addEventListener('click', () => applyMixerPreset(1));
    document.getElementById('mixerPlayToggle')?.addEventListener('click', (e) => {
      state.mixerPlaying = !state.mixerPlaying;
      e.currentTarget.innerHTML = state.mixerPlaying ? PAUSE_IMG_ICON : PLAY_SVG_ICON;
      document.getElementById('mixerCover')?.classList.toggle('paused', !state.mixerPlaying);
      showToast(state.mixerPlaying ? '黑胶混音播放中' : '已暂停黑胶混音');
    });

    // Screen 10: Player Controls
    document.getElementById('playerPrev')?.addEventListener('click', () => {
      state.playerTrackIdx = (state.playerTrackIdx - 1 + TRACKS.length) % TRACKS.length;
      applyCurrentTrack();
      cancelActiveTweens();
      animateWaveformFromZero();
    });
    document.getElementById('playerNext')?.addEventListener('click', () => {
      state.playerTrackIdx = (state.playerTrackIdx + 1) % TRACKS.length;
      applyCurrentTrack();
      cancelActiveTweens();
      animateWaveformFromZero();
    });
    document.getElementById('playerPlayToggle')?.addEventListener('click', (e) => {
      state.playerPlaying = !state.playerPlaying;
      e.currentTarget.innerHTML = state.playerPlaying ? PAUSE_IMG_ICON : PLAY_SVG_ICON;
      document.getElementById('playerCoverWrap')?.classList.toggle('paused', !state.playerPlaying);
      showToast(state.playerPlaying ? '正在播放助眠声音' : '已暂停播放');
    });

    // Screen 11: Timer Presets & Start Countdown
    document.querySelectorAll('#timerPresets .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#timerPresets .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.timerMinutes = Number(btn.dataset.min);
        state.timerRunning = false;
        state.timerRemainingSec = state.timerMinutes * 60;
        const startBtn = document.getElementById('btnStartTimer');
        if (startBtn) startBtn.textContent = '开始计时';
        const orbitTimer = document.getElementById('orbitTimerLabel');
        if (orbitTimer) orbitTimer.textContent = `${state.timerMinutes} 分钟`;
        cancelActiveTweens();
        animateTimerDialFromZero(state.timerMinutes);
      });
    });

    document.getElementById('btnCustomTimer')?.addEventListener('click', () => {
      state.timerMinutes = state.timerMinutes >= 120 ? 10 : state.timerMinutes + 5;
      state.timerRunning = false;
      state.timerRemainingSec = state.timerMinutes * 60;
      document.querySelectorAll('#timerPresets .pill-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.min) === state.timerMinutes);
      });
      cancelActiveTweens();
      animateTimerDialFromZero(state.timerMinutes);
      showToast(`已自定义定时 ${state.timerMinutes} 分钟`);
    });

    // Screen 11: PrimaryButton -> start timer & navigate to 10 深夜雨声 (matches Figma 0:1186 -> 0:1139)
    document.getElementById('btnStartTimer')?.addEventListener('click', () => {
      state.timerRunning = true;
      state.timerRemainingSec = state.timerMinutes * 60;
      state.playerSeconds = state.timerMinutes * 60;
      updatePlayerClockDisplay();
      showToast(`定时关闭已启动（${state.timerMinutes}分钟）`);
      navigateTo('10');
    });

    // Screen 12: Breathing Phase Cards & Controls
    document.querySelectorAll('#breathPhaseCards .breath-phase-card').forEach((card) => {
      card.addEventListener('click', () => {
        state.breathPhaseIdx = Number(card.dataset.phaseIndex);
        state.breathElapsed = 0;
        state.breathPlaying = true;
        const toggleBtn = document.getElementById('breathPlayToggle');
        if (toggleBtn) toggleBtn.innerHTML = PAUSE_IMG_ICON;
        const mode = BREATH_MODES[state.breathModeIdx];
        showToast(`当前阶段：${mode.phases[state.breathPhaseIdx].name} (${mode.phases[state.breathPhaseIdx].duration}秒)`);
      });
    });

    document.getElementById('breathPlayToggle')?.addEventListener('click', (e) => {
      state.breathPlaying = !state.breathPlaying;
      e.currentTarget.innerHTML = state.breathPlaying ? PAUSE_IMG_ICON : PLAY_SVG_ICON;
      showToast(state.breathPlaying ? '继续呼吸练习' : '已暂停呼吸练习');
    });

    const switchBreathMode = (delta) => {
      state.breathModeIdx = (state.breathModeIdx + delta + BREATH_MODES.length) % BREATH_MODES.length;
      state.breathPhaseIdx = 0;
      state.breathElapsed = 0;
      syncBreathModeUI();
      showToast(`已切换：${BREATH_MODES[state.breathModeIdx].title}`);
    };
    document.getElementById('breathPrevMode')?.addEventListener('click', () => switchBreathMode(-1));
    document.getElementById('breathNextMode')?.addEventListener('click', () => switchBreathMode(1));

    // Screen 13: Schedule pill & info replay
    document.getElementById('s13SchedulePill')?.addEventListener('click', () => {
      state.s13ScheduleIdx = (state.s13ScheduleIdx + 1) % S13_SCHEDULES.length;
      cancelActiveTweens();
      animateMonitorSetupFromZero();
    });
    document.getElementById('s13ReplayInfo')?.addEventListener('click', () => {
      cancelActiveTweens();
      animateMonitorSetupFromZero();
      showToast('已重播睡眠结构填充动画');
    });

    // Screen 15: Alarm Dial Drag + Preset Cycle + Weekdays + Ringtone
    bindAlarmDialDrag();

    const cycleAlarmPreset = () => {
      state.s15PresetIdx = (state.s15PresetIdx + 1) % S15_PRESETS.length;
      const preset = S15_PRESETS[state.s15PresetIdx];
      state.s15BedMin = preset.bedMin;
      state.s15WakeMin = preset.wakeMin;
      cancelActiveTweens();
      animateAlarmDialFromZero();
    };
    document.getElementById('s15BedTime')?.addEventListener('click', cycleAlarmPreset);
    document.getElementById('s15WakeTime')?.addEventListener('click', cycleAlarmPreset);

    document.querySelectorAll('#weekdayPills15 .weekday-pill').forEach((pill) => {
      pill.addEventListener('click', () => pill.classList.toggle('active'));
    });

    document.getElementById('ringtoneRow15')?.addEventListener('click', () => {
      state.s15RingtoneIdx = (state.s15RingtoneIdx + 1) % RINGTONES.length;
      const name = RINGTONES[state.s15RingtoneIdx];
      const lbl = document.getElementById('ringtoneName15');
      if (lbl) lbl.textContent = name;
      showToast(`铃声已切换为「${name}」`);
    });

    // Screen 15: PrimaryButton -> save & GO_BACK (matches Figma 0:1698 -> GO_BACK)
    document.getElementById('btnSaveAlarm')?.addEventListener('click', () => {
      showToast('智能闹钟设置已保存');
      goBack();
    });

    // Screen 16: Report Date Switcher (replays 0-to-target chart fill!)
    document.getElementById('reportPrevDate')?.addEventListener('click', () => {
      state.reportDayIdx = (state.reportDayIdx - 1 + REPORT_DAYS.length) % REPORT_DAYS.length;
      cancelActiveTweens();
      animateSleepReportFromZero();
    });
    document.getElementById('reportNextDate')?.addEventListener('click', () => {
      state.reportDayIdx = (state.reportDayIdx + 1) % REPORT_DAYS.length;
      cancelActiveTweens();
      animateSleepReportFromZero();
    });

    // Screen 17: History Period Tabs & Month Arrows
    document.querySelectorAll('#periodTabs17 .pill-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#periodTabs17 .pill-btn').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        state.historyPeriod = tab.dataset.period;
        state.historyActivePointIdx = 6;
        cancelActiveTweens();
        animateHistoryChartFromZero();
      });
    });

    document.getElementById('calPrevMonth')?.addEventListener('click', () => {
      state.historyMonthOffset -= 1;
      renderCalendar17();
      cancelActiveTweens();
      animateHistoryChartFromZero();
    });
    document.getElementById('calNextMonth')?.addEventListener('click', () => {
      state.historyMonthOffset += 1;
      renderCalendar17();
      cancelActiveTweens();
      animateHistoryChartFromZero();
    });

    // Screen 18: Goal Ring interactive cycle (replays 0-to-target!)
    document.getElementById('profileGoalRing')?.addEventListener('click', () => {
      state.goalHoursIdx = (state.goalHoursIdx + 1) % GOAL_OPTIONS.length;
      cancelActiveTweens();
      animateGoalRingFromZero();
      showToast(`睡眠目标已调整为 ${GOAL_OPTIONS[state.goalHoursIdx].toFixed(1)} 小时`);
    });
  }

  /* ---------- Live Background Ticks (Player Timer, Waveform & Countdown) ---------- */
  function startAmbientLoops() {
    // 1-second tick for player & timer countdowns
    setInterval(() => {
      if (state.currentScreen === '10' && state.playerPlaying && state.playerSeconds > 0) {
        state.playerSeconds -= 1;
        updatePlayerClockDisplay();
      }
      if (state.currentScreen === '11' && state.timerRunning && state.timerRemainingSec > 0) {
        state.timerRemainingSec -= 1;
        const valEl = document.getElementById('timerDialValue');
        const unitEl = document.getElementById('timerDialUnit');
        const m = Math.floor(state.timerRemainingSec / 60);
        const s = state.timerRemainingSec % 60;
        if (valEl) valEl.textContent = `${m}:${s < 10 ? '0' + s : s}`;
        if (unitEl) unitEl.textContent = '剩余倒计时';
      }
    }, 1000);
  }

  /* ---------- Init ---------- */
  function init() {
    buildSidePanel();
    initWaveformBars();
    buildAlarmDialTicks();
    renderCalendar17();
    bindGlobalButtonFeedback();
    bindInteractions();
    startAmbientLoops();

    // Respect URL hash (e.g., #16 or #12) if provided, and respond to hash changes
    const applyHashRoute = (isInitial = false) => {
      const hash = window.location.hash.replace('#', '');
      if (hash && document.getElementById(`screen-${hash}`)) {
        if (isInitial) state.history = [hash];
        navigateTo(hash, !isInitial, { instant: isInitial, direction: 'auto' });
      }
    };
    applyHashRoute(true);
    window.addEventListener('hashchange', () => applyHashRoute(false));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
