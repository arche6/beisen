(() => {
  const messageType = 'beisen-helper:records';
  const compTimePrefix = 'beisen-comp-time:';
  const rulesKey = 'beisen-attendance-rules';
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const isTop = window === window.top;
  let records;
  let attendanceError;
  let lastStartedAt = 0;
  let compTimeByDate;
  let attendanceRules = beisenAttendanceRules.defaults;
  let rulesInvalid = false;
  let settingsLoadFailed = false;
  let settingsLoadNumber = 0;
  let panel;

  async function loadSettings() {
    const loadNumber = ++settingsLoadNumber;
    try {
      const saved = await chrome.storage.local.get(null);
      if (loadNumber !== settingsLoadNumber) return;

      const conversions = new Map();
      for (const [key, seconds] of Object.entries(saved)) {
        if (!key.startsWith(compTimePrefix) || !Number.isSafeInteger(seconds) || seconds <= 0) continue;
        const date = key.slice(compTimePrefix.length);
        if (datePattern.test(date)) conversions.set(date, seconds);
      }
      const storedRules = saved[rulesKey];
      rulesInvalid = storedRules !== undefined && Boolean(beisenAttendanceRules.validate(storedRules));
      attendanceRules = storedRules && !rulesInvalid ? storedRules : beisenAttendanceRules.defaults;
      compTimeByDate = conversions;
      settingsLoadFailed = false;
    } catch {
      if (loadNumber !== settingsLoadNumber) return;
      settingsLoadFailed = true;
    }
    renderPanel();
  }

  async function saveCompTime(date, seconds) {
    const key = compTimePrefix + date;
    if (seconds) await chrome.storage.local.set({ [key]: seconds });
    else await chrome.storage.local.remove(key);
    await loadSettings();
  }

  async function saveAttendanceRules(rules) {
    await chrome.storage.local.set({ [rulesKey]: rules });
    await loadSettings();
  }

  function isAttendancePage() {
    return /(?:^|[/#])attendance(?=$|[/#?])/i.test(location.pathname + location.hash);
  }

  function renderPanel() {
    if (!document.body || (!panel && !isAttendancePage() && !lastStartedAt)) return;

    panel ||= createBeisenAttendancePanel({ saveCompTime, saveAttendanceRules, loadSettings });
    const summary = records?.length && (compTimeByDate || settingsLoadFailed)
      ? summarizeBeisenAttendance(records, compTimeByDate, attendanceRules)
      : null;
    panel.update({ records, summary, attendanceError, compTimeByDate, attendanceRules, rulesInvalid, settingsLoadFailed });
  }

  function handleRecords(message) {
    if (message?.type !== messageType || message.kind !== 'attendance'
        || !Number.isFinite(message.startedAt) || message.startedAt < lastStartedAt) {
      return;
    }

    const { startedAt, records: received, error } = message;
    if (error === 'request' || error === 'format') {
      attendanceError = error;
    } else if (Array.isArray(received)) {
      records = received.filter((record) => typeof record?.date === 'string' && datePattern.test(record.date)
        && typeof record.punch?.start === 'string' && typeof record.punch.end === 'string')
        .map(({ date, punch, shift }) => ({ date, punch, shift: typeof shift === 'string' ? shift : '' }));
      attendanceError = undefined;
    } else {
      return;
    }

    lastStartedAt = startedAt;
    renderPanel();
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.type !== messageType) return;

    if (isTop) handleRecords(event.data);
    else chrome.runtime.sendMessage(event.data).catch(() => {
      // 扩展重载后，已打开的页面也需要刷新。
    });
  });

  if (isTop) {
    chrome.runtime.onMessage.addListener(handleRecords);
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && Object.keys(changes).some((key) => key === rulesKey || key.startsWith(compTimePrefix))) {
        loadSettings();
      }
    });
    loadSettings();
    window.navigation?.addEventListener('currententrychange', renderPanel);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderPanel, { once: true });
    } else {
      renderPanel();
    }
  }
})();
