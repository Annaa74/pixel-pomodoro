(() => {
  "use strict";

  const STORAGE_KEY = "pixel-pomo-product-v1";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const CIRCUMFERENCE = 2 * Math.PI * 132;
  const scenes = [
    { name: "Rainy desk", file: "desk.webp", poster: "desk-poster.webp", alt: "Pixel art of someone studying at a desk beside a rainy window" },
    { name: "Golden hour", file: "dunes.webp", poster: "dunes-poster.webp", alt: "A quiet pixel-art desert at golden hour" },
    { name: "Reading room", file: "reader.webp", poster: "reader-poster.webp", alt: "A cozy pixel-art reading room with an open book" },
    { name: "Waterfall", file: "falls.webp", poster: "falls-poster.webp", alt: "A pixel-art waterfall tucked into a green valley" }
  ];
  const worldScenes = [
    ...["animated.gif", ...Array.from({ length: 20 }, (_, index) => `animated${index + 1}.gif`)].map((file, index) => ({
      key: file, name: index === 0 ? "Rainy desk" : `Ambient scene ${String(index + 1).padStart(2, "0")}`, thumb: file
    })),
    { key: "assets/scenes/dunes.webp", name: "Golden hour", thumb: "assets/scenes/dunes-poster.webp" },
    { key: "assets/scenes/reader.webp", name: "Reading room", thumb: "assets/scenes/reader-poster.webp" },
    { key: "assets/scenes/falls.webp", name: "Green falls", thumb: "assets/scenes/falls-poster.webp" }
  ];
  const musicTracks = ["music.mp3", ...Array.from({ length: 19 }, (_, index) => `music${index + 1}.mp3`)];
  const residents = [
    { name: "Moss", color: "sage", x: 18, delay: "0s", line: "One page at a time." },
    { name: "Pip", color: "coral", x: 32, delay: "-1.4s", line: "You’re doing just fine." },
    { name: "Jun", color: "blue", x: 51, delay: "-2.8s", line: "Small steps still count." },
    { name: "Clover", color: "gold", x: 68, delay: "-.8s", line: "Stay curious." },
    { name: "Bramble", color: "lilac", x: 83, delay: "-2s", line: "A little focus goes a long way." },
    { name: "Fern", color: "rose", x: 93, delay: "-3.2s", line: "Take your time." }
  ];
  const defaults = {
    settings: { focus: 25, shortBreak: 5, longBreak: 15, cycleLength: 4, autoStart: false, alarm: true, notifications: false, goal: 120 },
    tasks: [], sessions: [],
    timer: { phase: "focus", secondsLeft: 25 * 60, running: false, startedAt: null, endsAt: null, phaseSeconds: 25 * 60, cycle: 0, scene: 0, activeTaskId: null, awaitingNext: false },
    audio: "",
    appearance: { worldScene: "animated.gif", accent: "lime", widget: false }
  };
  const $ = (selector) => document.querySelector(selector);
  const clone = (value) => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  const elements = {
    card: $("#focusCard"), phaseTitle: $("#phaseTitle"), activeTaskLabel: $("#activeTaskLabel"), cycleCaption: $("#cycleCaption"), cycleDots: $("#cycleDots"),
    time: $("#timeDisplay"), timerCaption: $("#timerCaption"), ring: $("#ringProgress"), start: $("#startButton"), startLabel: $("#startLabel"), pause: $("#pauseButton"), skip: $("#skipButton"),
    completion: $("#completionCallout"), completionTitle: $("#completionTitle"), completionMessage: $("#completionMessage"), next: $("#nextPhaseButton"), scene: $("#sceneImage"), sceneName: $("#sceneName"),
    taskForm: $("#taskForm"), taskInput: $("#taskInput"), taskList: $("#taskList"), taskCount: $("#taskCount"), emptyTasks: $("#emptyTasks"), tasksRemaining: $("#tasksRemaining"), clearDone: $("#clearDone"),
    todayLabel: $("#todayLabel"), goalLabel: $("#goalLabel"), todayFocus: $("#todayFocus"), todayFocusDetail: $("#todayFocusDetail"), todaySessions: $("#todaySessions"), streak: $("#streakCount"), tomatoMarks: $("#tomatoMarks"),
    weekTotal: $("#weekTotal"), weekChart: $("#weekChart"), weekReflection: $("#weekReflection"), settings: $("#settingsDialog"), settingsForm: $("#settingsForm"), toast: $("#toast"),
    music: $("#musicPlayer"), musicSelector: $("#musicSelector"), audioToggle: $("#audioToggle"), audioLabel: $("#audioLabel"), soundStatus: $("#soundStatus"), focusMode: $("#focusModeButton"),
    summary: $("#summaryDialog"), sessionNote: $("#sessionNote"), saveNote: $("#saveNote"), world: $("#studyWorld"),
    worldResidents: $("#worldResidents"), worldCount: $("#worldResidentCount"), worldResidentLabel: $("#worldResidentLabel"), worldPlural: $("#worldPlural"),
    worldStatus: $("#worldStatus"), worldTime: $("#worldTime"), worldPhase: $("#worldPhase"), worldTimerToggle: $("#worldTimerToggle"), worldToggleLabel: $("#worldToggleLabel"),
    worldControls: $("#worldControls"), worldSceneOptions: $("#worldSceneOptions"), selectedWorldScene: $("#selectedWorldScene"), worldMusicSelector: $("#worldMusicSelector"),
    timerWidget: $("#timerWidget"), widgetTime: $("#widgetTime"), widgetPhase: $("#widgetPhase"), widgetToggle: $("#widgetToggle"), toggleTimerWidget: $("#toggleTimerWidget")
  };

  function populateMusicSelectors() {
    [elements.musicSelector, elements.worldMusicSelector].forEach((select) => {
      if (!select) return;
      select.replaceChildren(new Option(select === elements.worldMusicSelector ? "Quiet" : "Off", ""));
      musicTracks.forEach((file, index) => select.append(new Option(`Mix ${String(index + 1).padStart(2, "0")}`, file)));
    });
  }
  populateMusicSelectors();

  function loadState() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!stored || typeof stored !== "object") return clone(defaults);
      return {
        ...clone(defaults), ...stored,
        settings: { ...defaults.settings, ...(stored.settings || {}) },
        tasks: Array.isArray(stored.tasks) ? stored.tasks : [],
        sessions: Array.isArray(stored.sessions) ? stored.sessions : [],
        timer: { ...defaults.timer, ...(stored.timer || {}) },
        appearance: { ...defaults.appearance, ...(stored.appearance || {}) }
      };
    } catch { return clone(defaults); }
  }

  let state = loadState();
  let toastTimeout;
  let lastCompletedSessionId = null;
  let sceneLoadToken = 0;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { showToast("This browser could not save your latest changes."); }
  }

  function localDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function dateFromKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function phaseDuration(phase) {
    if (phase === "short") return Number(state.settings.shortBreak) * 60;
    if (phase === "long") return Number(state.settings.longBreak) * 60;
    return Number(state.settings.focus) * 60;
  }

  function phaseName(phase = state.timer.phase) {
    return phase === "short" ? "Short break" : phase === "long" ? "Long break" : "Focus session";
  }

  function secondsLeft() {
    if (!state.timer.running || !state.timer.endsAt) return Math.max(0, state.timer.secondsLeft);
    return Math.max(0, Math.ceil((state.timer.endsAt - Date.now()) / 1000));
  }

  function currentTask() {
    return state.tasks.find((task) => task.id === state.timer.activeTaskId && !task.done) || null;
  }

  function renderTimer() {
    const remaining = secondsLeft();
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    const display = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    const activeTask = currentTask();
    elements.time.textContent = display;
    elements.worldTime.textContent = display;
    elements.worldPhase.textContent = phaseName().toUpperCase();
    if (elements.widgetTime) elements.widgetTime.textContent = display;
    if (elements.widgetPhase) elements.widgetPhase.textContent = phaseName().toUpperCase();
    if (elements.widgetToggle) {
      elements.widgetToggle.textContent = state.timer.running ? "Ⅱ" : "▶";
      elements.widgetToggle.setAttribute("aria-label", state.timer.running ? "Pause pinned timer" : "Start pinned timer");
    }
    elements.time.setAttribute("aria-label", `${mins} minute${mins === 1 ? "" : "s"} and ${secs} seconds remaining`);
    document.title = state.timer.running ? `${display} · ${phaseName()} — Pixelated Pomodoro` : "Pixelated Pomodoro — A little pixel, a lot more focus";
    elements.phaseTitle.textContent = phaseName().toUpperCase();
    elements.activeTaskLabel.textContent = activeTask ? activeTask.title : state.timer.phase === "focus" ? "Choose a task or settle in" : "A small pause counts too";
    elements.card.dataset.phase = state.timer.phase;
    elements.timerCaption.textContent = state.timer.phase === "focus" ? (state.timer.running ? "ONE THING AT A TIME" : "TIME TO SETTLE IN") : "LET YOUR MIND REST";
    elements.startLabel.textContent = state.timer.awaitingNext ? `Start ${state.timer.phase === "focus" ? "focus" : "break"}` : state.timer.running ? "In focus" : `Start ${state.timer.phase === "focus" ? "focus" : "break"}`;
    elements.start.disabled = state.timer.running;
    elements.start.setAttribute("aria-label", state.timer.running ? "Focus timer is running" : `Start ${phaseName().toLowerCase()}`);
    elements.worldToggleLabel.textContent = state.timer.running ? "Pause" : `Start ${state.timer.phase === "focus" ? "focus" : "break"}`;
    elements.worldTimerToggle.setAttribute("aria-label", state.timer.running ? `Pause ${phaseName().toLowerCase()}` : `Start ${phaseName().toLowerCase()}`);
    elements.worldTimerToggle.classList.toggle("is-running", state.timer.running);
    elements.pause.hidden = !state.timer.running;
    elements.pause.textContent = "Pause";
    elements.skip.disabled = !state.timer.running && !state.timer.awaitingNext;
    const progress = state.timer.phaseSeconds ? 1 - remaining / state.timer.phaseSeconds : 0;
    elements.ring.style.strokeDasharray = String(CIRCUMFERENCE);
    elements.ring.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, progress))));
    const blockNo = state.timer.cycle % Number(state.settings.cycleLength) + 1;
    elements.cycleCaption.textContent = `SESSION ${blockNo} OF ${state.settings.cycleLength}`;
    [...elements.cycleDots.children].forEach((dot, index) => {
      dot.classList.toggle("is-done", index < state.timer.cycle % Number(state.settings.cycleLength));
      dot.classList.toggle("is-current", index === state.timer.cycle % Number(state.settings.cycleLength));
    });
    elements.completion.hidden = !state.timer.awaitingNext;
    if (state.timer.awaitingNext) {
      const justFinishedFocus = state.timer.phase !== "focus";
      elements.completionTitle.textContent = justFinishedFocus ? "Focus block complete" : "Break finished";
      elements.completionMessage.textContent = justFinishedFocus ? "Take a short break when you’re ready." : "Ready to settle into another block?";
      elements.next.innerHTML = `${justFinishedFocus ? "Start break" : "Start focus"} <span aria-hidden="true">→</span>`;
    }
  }

  function setScene(index, save = true) {
    state.timer.scene = (index + scenes.length) % scenes.length;
    const scene = scenes[state.timer.scene];
    const token = ++sceneLoadToken;
    elements.scene.classList.add("is-loading");
    elements.scene.alt = scene.alt;
    elements.sceneName.textContent = scene.name;
    const path = `assets/scenes/${reduceMotion.matches ? scene.poster : scene.file}`;
    const image = new Image();
    image.onload = () => {
      if (token !== sceneLoadToken) return;
      elements.scene.src = path;
      elements.scene.classList.remove("is-loading");
    };
    image.onerror = () => {
      if (token !== sceneLoadToken) return;
      elements.scene.src = `assets/scenes/${scene.poster}`;
      elements.scene.classList.remove("is-loading");
    };
    image.src = path;
    if (save) persist();
  }

  function renderTasks() {
    elements.taskList.replaceChildren();
    const pending = state.tasks.filter((task) => !task.done);
    const done = state.tasks.filter((task) => task.done);
    const tasks = [...pending, ...done];
    elements.taskCount.textContent = String(pending.length);
    elements.emptyTasks.hidden = tasks.length > 0;
    elements.clearDone.hidden = done.length === 0;
    elements.tasksRemaining.textContent = pending.length ? `${pending.length} thing${pending.length === 1 ? "" : "s"} on your list` : done.length ? "Everything on your list is done." : "A clear desk begins with a clear next step.";
    tasks.forEach((task) => {
      const item = document.createElement("li");
      item.className = `task-item${task.done ? " is-done" : ""}${task.id === state.timer.activeTaskId ? " is-active" : ""}`;
      const check = document.createElement("button");
      check.type = "button";
      check.className = "task-check";
      check.textContent = "✓";
      check.setAttribute("aria-label", task.done ? `Mark ${task.title} incomplete` : `Complete ${task.title}`);
      check.addEventListener("click", () => toggleTask(task.id));
      const title = document.createElement("button");
      title.type = "button";
      title.className = "task-title";
      title.textContent = task.title;
      title.title = task.title;
      title.setAttribute("aria-pressed", String(task.id === state.timer.activeTaskId));
      title.addEventListener("click", () => selectTask(task.id));
      const start = document.createElement("button");
      start.type = "button";
      start.className = "task-start";
      start.textContent = task.id === state.timer.activeTaskId ? "·" : "→";
      start.setAttribute("aria-label", `Focus on ${task.title}`);
      start.disabled = task.done;
      start.addEventListener("click", () => selectTask(task.id));
      item.append(check, title, start);
      elements.taskList.append(item);
    });
  }

  function todaysSessions() {
    const today = localDate();
    return state.sessions.filter((session) => session.date === today);
  }

  function renderStats() {
    const today = todaysSessions();
    const focused = today.reduce((sum, session) => sum + Number(session.minutes || 0), 0);
    const goal = Number(state.settings.goal) || 120;
    elements.todayFocus.textContent = String(focused);
    elements.todaySessions.textContent = String(today.length);
    elements.goalLabel.textContent = `${focused} / ${goal}`;
    elements.todayFocusDetail.textContent = focused >= goal ? "You made room for your goal." : focused ? `${Math.max(0, goal - focused)} min to your daily target.` : "Your day is still wide open.";
    elements.streak.textContent = String(calculateStreak());
    [...elements.tomatoMarks.children].forEach((mark, index) => mark.classList.toggle("is-filled", index < today.length));
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const key = localDate(date);
      const minutes = state.sessions.filter((session) => session.date === key).reduce((sum, session) => sum + Number(session.minutes || 0), 0);
      return { date, key, minutes };
    });
    const weekMinutes = days.reduce((sum, day) => sum + day.minutes, 0);
    elements.weekTotal.textContent = weekMinutes >= 60 ? `${Math.floor(weekMinutes / 60)}h ${weekMinutes % 60 ? `${weekMinutes % 60}m` : ""}`.trim() : `${weekMinutes}m`;
    const max = Math.max(goal, ...days.map((day) => day.minutes), 1);
    elements.weekChart.replaceChildren();
    days.forEach((day) => {
      const column = document.createElement("div");
      column.className = `day-column${day.key === localDate() ? " is-today" : ""}`;
      const track = document.createElement("div");
      track.className = "bar-track";
      track.setAttribute("aria-hidden", "true");
      const fill = document.createElement("div");
      fill.className = "bar-fill";
      fill.style.height = `${Math.max(day.minutes ? 6 : 3, Math.round((day.minutes / max) * 100))}%`;
      track.append(fill);
      const label = document.createElement("span");
      label.className = "day-label";
      label.textContent = day.date.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);
      column.append(track, label);
      column.title = `${day.date.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}: ${day.minutes} focused minutes`;
      elements.weekChart.append(column);
    });
    elements.weekReflection.textContent = weekMinutes ? `${weekMinutes} focused minute${weekMinutes === 1 ? "" : "s"} this week. Keep your own pace.` : "No rush. Your next session is a fresh start.";
    elements.weekChart.setAttribute("aria-label", days.map((day) => `${day.date.toLocaleDateString(undefined, { weekday: "long" })} ${day.minutes} minutes`).join(", "));
  }

  function calculateStreak() {
    const days = new Set(state.sessions.map((session) => session.date));
    const today = new Date();
    if (!days.has(localDate(today))) today.setDate(today.getDate() - 1);
    let streak = 0;
    while (days.has(localDate(today))) { streak++; today.setDate(today.getDate() - 1); }
    return streak;
  }

  function renderAll() {
    elements.todayLabel.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }).toUpperCase();
    renderTimer();
    renderTasks();
    renderStats();
    renderWorld();
    elements.musicSelector.value = state.audio || "";
    elements.audioToggle.classList.toggle("is-playing", !elements.music.paused && Boolean(elements.music.src));
    elements.audioToggle.textContent = !elements.music.paused && Boolean(elements.music.src) ? "Ⅱ" : "▶";
    elements.audioToggle.setAttribute("aria-label", !elements.music.paused && Boolean(elements.music.src) ? "Pause focus sound" : "Play focus sound");
    elements.audioLabel.textContent = state.audio ? `Mix ${String(musicTracks.indexOf(state.audio) + 1).padStart(2, "0")} selected` : "A little quiet goes a long way";
    elements.soundStatus.textContent = state.audio && !elements.music.paused ? "Sound on" : "Sound off";
  }

  function renderWorld() {
    const selected = worldScenes.find((scene) => scene.key === state.appearance.worldScene) || worldScenes[0];
    const accent = state.appearance.accent || "lime";
    elements.world.style.setProperty("--world-backdrop", `url("${selected.key}")`);
    elements.world.style.setProperty("--world-accent", `var(--accent-${accent})`);
    document.body.style.setProperty("--world-backdrop", `url("${selected.key}")`);
    if (elements.selectedWorldScene) elements.selectedWorldScene.textContent = selected.name;
    if (elements.worldMusicSelector) elements.worldMusicSelector.value = state.audio || "";
    if (elements.timerWidget) elements.timerWidget.hidden = !state.appearance.widget;
    if (elements.toggleTimerWidget) {
      elements.toggleTimerWidget.setAttribute("aria-pressed", String(Boolean(state.appearance.widget)));
      elements.toggleTimerWidget.classList.toggle("is-on", Boolean(state.appearance.widget));
    }
    document.body.dataset.timerAccent = accent;
    const visibleCount = Math.min(residents.length, state.sessions.length + 1);
    const activeFocus = state.timer.running && state.timer.phase === "focus";
    elements.worldResidents.replaceChildren();
    residents.slice(0, visibleCount).forEach((resident, index) => {
      const person = document.createElement("button");
      person.type = "button";
      person.className = `world-person resident-${resident.color}${activeFocus && index === 0 ? " is-studying" : ""}`;
      person.style.setProperty("--resident-x", `${resident.x}%`);
      person.style.setProperty("--resident-delay", resident.delay);
      person.setAttribute("aria-label", `${resident.name}, your tiny study companion`);
      person.title = `${resident.name} · ${resident.line}`;
      person.innerHTML = '<span class="person-name"></span><span class="person-sprite" aria-hidden="true"><i class="person-hair"></i><i class="person-head"></i><i class="person-body"></i><i class="person-arm"></i><i class="person-legs"></i><i class="person-book"></i></span><span class="person-shadow" aria-hidden="true"></span>';
      person.querySelector(".person-name").textContent = resident.name;
      person.addEventListener("click", () => showToast(`${resident.name}: “${resident.line}”`));
      elements.worldResidents.append(person);
    });
    elements.worldCount.textContent = String(visibleCount);
    elements.worldResidentLabel.textContent = visibleCount === 1 ? "tiny neighbor" : "tiny neighbors";
    elements.worldPlural.textContent = visibleCount === 1 ? " is" : " are";
    if (activeFocus) elements.worldStatus.textContent = `${residents[0].name} is keeping you company while you focus.`;
    else if (state.timer.running) elements.worldStatus.textContent = "Break time. Your little neighbors are resting too.";
    else if (visibleCount === residents.length) elements.worldStatus.textContent = "Look at the little grove you’ve grown.";
    else elements.worldStatus.textContent = "A quiet little place for the next thing you want to learn.";
  }

  function renderWorldControls() {
    if (!elements.worldSceneOptions) return;
    elements.worldSceneOptions.replaceChildren();
    const selected = state.appearance.worldScene || "animated.gif";
    worldScenes.forEach((scene) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `world-scene-option${scene.key === selected ? " is-selected" : ""}`;
      button.dataset.scene = scene.key;
      button.innerHTML = `<img src="${scene.thumb}" alt=""><span>${scene.name}</span>`;
      button.addEventListener("click", () => {
        state.appearance.worldScene = scene.key;
        persist(); renderWorld(); renderWorldControls();
      });
      elements.worldSceneOptions.append(button);
    });
    const accent = state.appearance.accent || "lime";
    document.querySelectorAll("[data-accent]").forEach((button) => button.classList.toggle("is-selected", button.dataset.accent === accent));
  }

  function toggleTimerWidget(force) {
    state.appearance.widget = typeof force === "boolean" ? force : !state.appearance.widget;
    persist(); renderWorld();
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => elements.toast.classList.remove("is-visible"), 2500);
  }

  function selectTask(id) {
    const task = state.tasks.find((item) => item.id === id && !item.done);
    if (!task) return;
    state.timer.activeTaskId = id;
    persist(); renderTasks(); renderTimer();
    if (!state.timer.running) elements.start.focus({ preventScroll: true });
  }

  function toggleTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    task.done = !task.done;
    if (task.done && state.timer.activeTaskId === id) state.timer.activeTaskId = null;
    persist(); renderTasks(); renderTimer();
    if (task.done) showToast("One small thing, done.");
  }

  function addTask(title) {
    const trimmed = title.trim();
    if (!trimmed) return;
    const task = { id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, title: trimmed, done: false, createdAt: Date.now() };
    state.tasks.push(task);
    if (!state.timer.activeTaskId) state.timer.activeTaskId = task.id;
    elements.taskInput.value = "";
    persist(); renderTasks(); renderTimer();
    showToast("Added to today's plan.");
  }

  function startTimer() {
    if (state.timer.running) return;
    if (state.timer.secondsLeft <= 0) state.timer.secondsLeft = phaseDuration(state.timer.phase);
    const now = Date.now();
    state.timer.phaseSeconds = state.timer.secondsLeft || phaseDuration(state.timer.phase);
    state.timer.startedAt = now;
    state.timer.endsAt = now + state.timer.secondsLeft * 1000;
    state.timer.running = true;
    state.timer.awaitingNext = false;
    persist(); renderTimer(); renderWorld();
    tick();
  }

  function pauseTimer() {
    if (!state.timer.running) return;
    state.timer.secondsLeft = secondsLeft();
    state.timer.running = false;
    state.timer.startedAt = null;
    state.timer.endsAt = null;
    persist(); renderTimer(); renderWorld();
  }

  function finishPhase() {
    const finishedPhase = state.timer.phase;
    state.timer.running = false;
    state.timer.startedAt = null;
    state.timer.endsAt = null;
    state.timer.secondsLeft = 0;
    if (finishedPhase === "focus") {
      const minutes = Number(state.settings.focus);
      const task = currentTask();
      const session = { id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`, date: localDate(), endedAt: Date.now(), minutes, taskId: task?.id || null, taskTitle: task?.title || "Focus time", note: "" };
      state.sessions.push(session);
      state.timer.cycle++;
      lastCompletedSessionId = session.id;
      const longDue = state.timer.cycle % Number(state.settings.cycleLength) === 0;
      state.timer.phase = longDue ? "long" : "short";
      state.timer.secondsLeft = phaseDuration(state.timer.phase);
      state.timer.phaseSeconds = state.timer.secondsLeft;
      state.timer.awaitingNext = true;
      saveAndRender();
      if (state.settings.alarm) playAlarm();
      if (state.settings.notifications && "Notification" in window && Notification.permission === "granted") {
        new Notification("Focus block complete", { body: "Your break is ready when you are." });
      }
      elements.summary.showModal();
      elements.sessionNote.value = "";
      elements.sessionNote.focus({ preventScroll: true });
      return;
    }
    state.timer.phase = "focus";
    state.timer.secondsLeft = phaseDuration("focus");
    state.timer.phaseSeconds = state.timer.secondsLeft;
    state.timer.awaitingNext = true;
    saveAndRender();
    if (state.settings.autoStart) setTimeout(startTimer, 1200);
  }

  function saveAndRender() { persist(); renderAll(); }

  function playAlarm() {
    const alarm = new Audio("alarm1.wav");
    alarm.preload = "none";
    alarm.volume = 0.42;
    alarm.play().catch(() => {});
  }

  function tick() {
    if (!state.timer.running) return;
    const remaining = secondsLeft();
    if (remaining <= 0) { finishPhase(); return; }
    renderTimer();
  }

  function skipPhase() {
    if (!state.timer.running && !state.timer.awaitingNext) return;
    const wasRunning = state.timer.running;
    state.timer.running = false;
    state.timer.startedAt = null;
    state.timer.endsAt = null;
    if (wasRunning) {
      state.timer.secondsLeft = phaseDuration(state.timer.phase);
      state.timer.phaseSeconds = state.timer.secondsLeft;
    }
    state.timer.phase = state.timer.phase === "focus" ? "short" : "focus";
    state.timer.secondsLeft = phaseDuration(state.timer.phase);
    state.timer.phaseSeconds = state.timer.secondsLeft;
    state.timer.awaitingNext = true;
    saveAndRender();
    showToast("Session skipped. Your progress is still here.");
  }

  function openSettings() {
    const form = elements.settingsForm;
    Object.entries(state.settings).forEach(([key, value]) => {
      const input = form.elements.namedItem(key);
      if (input && input.type === "checkbox") input.checked = Boolean(value);
      else if (input) input.value = String(value);
    });
    elements.settings.showModal();
  }

  function setAudio(source) {
    state.audio = source;
    elements.music.pause();
    elements.music.removeAttribute("src");
    elements.music.load();
    if (source) {
      elements.music.src = source;
      elements.music.volume = 0.32;
      elements.music.play().then(() => showToast("Focus sound is on.")).catch(() => showToast("Tap play again to start this mix."));
    }
    persist(); renderAll();
  }

  async function shareApp() {
    const shareData = { title: "Pixelated Pomodoro", text: "A calm little Pomodoro timer for study and deep work.", url: window.location.href.split("#")[0] };
    try {
      if (navigator.share) await navigator.share(shareData);
      else { await navigator.clipboard.writeText(shareData.url); showToast("Link copied. Pass it on."); }
    } catch (error) {
      if (error?.name !== "AbortError") showToast("Copy this link: " + shareData.url);
    }
  }

  function exportData() {
    const file = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = `pixel-pomo-${localDate()}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Your focus notes are ready to keep.");
  }

  elements.taskForm.addEventListener("submit", (event) => { event.preventDefault(); addTask(elements.taskInput.value); });
  elements.start.addEventListener("click", startTimer);
  elements.worldTimerToggle.addEventListener("click", () => state.timer.running ? pauseTimer() : startTimer());
  elements.widgetToggle?.addEventListener("click", () => state.timer.running ? pauseTimer() : startTimer());
  $("#closeTimerWidget")?.addEventListener("click", () => toggleTimerWidget(false));
  elements.pause.addEventListener("click", pauseTimer);
  elements.skip.addEventListener("click", skipPhase);
  elements.next.addEventListener("click", () => { elements.completion.hidden = true; startTimer(); });
  $("#cycleScene").addEventListener("click", () => setScene(state.timer.scene + 1));
  $("#openSettings").addEventListener("click", openSettings);
  $("#timerSettings").addEventListener("click", openSettings);
  $("#editGoal").addEventListener("click", () => { openSettings(); setTimeout(() => elements.settingsForm.elements.goal.focus(), 0); });
  $(".close-settings").addEventListener("click", () => elements.settings.close());
  elements.settings.addEventListener("click", (event) => { if (event.target === elements.settings) elements.settings.close(); });
  elements.settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(elements.settingsForm);
    state.settings = {
      focus: Number(form.get("focus")), shortBreak: Number(form.get("shortBreak")), longBreak: Number(form.get("longBreak")), cycleLength: Number(form.get("cycleLength")),
      autoStart: form.has("autoStart"), alarm: form.has("alarm"), notifications: form.has("notifications"), goal: Number(form.get("goal"))
    };
    if (!state.timer.running) {
      state.timer.secondsLeft = phaseDuration(state.timer.phase);
      state.timer.phaseSeconds = state.timer.secondsLeft;
    }
    if (state.settings.notifications && "Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch { state.settings.notifications = false; }
    }
    saveAndRender(); elements.settings.close(); showToast("Your focus rhythm is saved.");
  });
  $("#resetData").addEventListener("click", () => {
    if (!window.confirm("Clear your tasks, notes, and focus history from this browser?")) return;
    localStorage.removeItem(STORAGE_KEY);
    state = clone(defaults); lastCompletedSessionId = null;
    if (elements.music) { elements.music.pause(); elements.music.removeAttribute("src"); }
    Object.entries(state.settings).forEach(([key, value]) => {
      const input = elements.settingsForm.elements.namedItem(key);
      if (input?.type === "checkbox") input.checked = Boolean(value);
      else if (input) input.value = String(value);
    });
    renderAll(); showToast("Your local data has been cleared.");
  });
  elements.clearDone.addEventListener("click", () => { state.tasks = state.tasks.filter((task) => !task.done); persist(); renderTasks(); });
  elements.musicSelector.addEventListener("change", (event) => setAudio(event.target.value));
  elements.audioToggle.addEventListener("click", () => {
    if (!state.audio) { elements.musicSelector.value = "music.mp3"; setAudio("music.mp3"); return; }
    if (elements.music.paused) {
      if (!elements.music.src) { elements.music.src = state.audio; elements.music.load(); }
      elements.music.play().then(renderAll).catch(() => showToast("Tap again to start this mix."));
    }
    else elements.music.pause();
    renderAll();
  });
  elements.music.addEventListener("play", renderAll);
  elements.music.addEventListener("pause", renderAll);
  $("#shareButton").addEventListener("click", shareApp);
  $("#shareFooter").addEventListener("click", shareApp);
  $("#exportData").addEventListener("click", (event) => { event.preventDefault(); exportData(); });
  const openWorldButton = $("#openStudyWorld");
  openWorldButton.addEventListener("click", () => { elements.world.showModal(); renderWorld(); });
  $("#closeStudyWorld").addEventListener("click", () => elements.world.close());
  $("#openWorldControls").addEventListener("click", () => { elements.worldControls.hidden = false; renderWorldControls(); });
  $("#closeWorldControls").addEventListener("click", () => { elements.worldControls.hidden = true; });
  elements.worldMusicSelector.addEventListener("change", (event) => setAudio(event.target.value));
  elements.toggleTimerWidget.addEventListener("click", () => toggleTimerWidget());
  document.querySelectorAll("[data-accent]").forEach((button) => button.addEventListener("click", () => {
    state.appearance.accent = button.dataset.accent;
    persist(); renderWorld(); renderWorldControls();
  }));
  elements.world.addEventListener("close", () => openWorldButton.focus({ preventScroll: true }));
  function setFocusMode(active) {
    document.body.classList.toggle("focus-mode", active);
    elements.focusMode.setAttribute("aria-label", active ? "Exit focus mode" : "Enter focus mode");
    elements.focusMode.title = active ? "Exit focus mode" : "Focus mode";
    elements.focusMode.querySelector("span").textContent = active ? "×" : "AB";
    if (active) $("#exitFocusMode").focus({ preventScroll: true });
    else elements.focusMode.focus({ preventScroll: true });
  }
  elements.focusMode.addEventListener("click", () => setFocusMode(!document.body.classList.contains("focus-mode")));
  $("#exitFocusMode").addEventListener("click", () => setFocusMode(false));
  elements.saveNote.addEventListener("click", () => {
    const session = state.sessions.find((item) => item.id === lastCompletedSessionId);
    if (session) session.note = elements.sessionNote.value.trim();
    persist();
    elements.summary.close();
    if (state.settings.autoStart) setTimeout(startTimer, 800);
  });
  $("#closeSummary").addEventListener("click", () => elements.summary.close());
  elements.summary.addEventListener("click", (event) => { if (event.target === elements.summary) elements.summary.close(); });
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const editing = target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName));
    if (event.code === "Space" && !editing && !elements.settings.open && !elements.summary.open) {
      event.preventDefault(); state.timer.running ? pauseTimer() : startTimer();
    }
    if (event.key === "Escape" && document.body.classList.contains("focus-mode")) setFocusMode(false);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  window.addEventListener("storage", (event) => { if (event.key === STORAGE_KEY) { state = loadState(); renderAll(); } });
  reduceMotion.addEventListener?.("change", () => setScene(state.timer.scene, false));

  if (!state.timer.running && !state.timer.awaitingNext && !state.timer.secondsLeft) {
    state.timer.secondsLeft = phaseDuration(state.timer.phase);
    state.timer.phaseSeconds = state.timer.secondsLeft;
  }
  if (state.timer.running && state.timer.endsAt && state.timer.endsAt <= Date.now()) finishPhase();
  else renderAll();
  renderWorld();
  setScene(Number(state.timer.scene) || 0, false);
  elements.world.showModal();
  renderWorld();
  renderWorldControls();
  window.setInterval(tick, 1000);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
