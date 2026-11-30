const createBeisenAttendancePanel = (() => {
  const appName = '北森考勤助手';
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const iconPaths = {
    brand: 'M8 3v4m8-4v4M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 10 2 2 4-4',
    calendar: 'M8 3v4m8-4v4M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
    overview: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
    details: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    transfer: 'M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4',
    settings: 'M4 7h8m4 0h4M4 17h4m4 0h8M12 4v6m-4 4v6',
    refresh: 'M20 8a8 8 0 1 0 .3 7M20 4v4h-4',
    minimize: 'M6 12h12',
    expand: 'M6 12h12m-6-6v12',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2',
    check: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm-4-10 3 3 5-6',
    briefcase: 'M3 7h18v13H3zm5 0V4h8v3M3 12a23 23 0 0 0 18 0m-9 1v2',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-14v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    warning: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5m0 4h.01'
  };
  const tabs = [
    ['overview', '概览', 'overview'],
    ['details', '打卡明细', 'details'],
    ['compTime', '调休', 'transfer'],
    ['rules', '规则设置', 'settings']
  ];
  const statDefinitions = {
    total: { label: '总加班', icon: 'clock', read: (data) => data.dailyOvertime + data.restOvertime },
    weekday: { label: '日常加班', read: (data) => data.dailyOvertime },
    weekend: { label: '周末加班余额', read: (data) => data.restOvertime },
    compTime: { label: '已转调休', icon: 'transfer', read: (data) => data.compTime },
    days: { label: '完整打卡', icon: 'check', read: (data) => data.completeDays, unit: '天' },
    late: { label: '迟到时长', icon: 'clock', read: (data) => data.lateTime },
    workday: { label: '工作日时长', icon: 'briefcase', read: (data) => data.workdayTime },
    benefit: { label: '福利日时长', icon: 'sun', read: (data) => data.benefitTime }
  };
  const detailFilters = {
    all: ['全部', () => true],
    overtime: ['有加班', ({ day }) => day.overtime > 0 || day.convertedTime > 0],
    late: ['有迟到', ({ day }) => day.late > 0]
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', iconPaths[name]);
    svg.append(path);
    return svg;
  }

  function button(className, label, iconName) {
    const node = element('button', className);
    node.type = 'button';
    if (iconName) node.append(icon(iconName));
    if (label) node.append(label);
    return node;
  }

  function labelButton(node, label) {
    node.setAttribute('aria-label', label);
    node.title = label;
  }

  function durationParts(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const remaining = seconds % 60;
    const parts = [];
    if (hours) parts.push([hours, '小时']);
    if (minutes) parts.push([minutes, '分钟']);
    if (remaining) parts.push([remaining, '秒']);
    return parts.length ? parts : [[0, '分钟']];
  }

  function formatDuration(seconds) {
    return durationParts(seconds).map(([value, unit]) => value + ' ' + unit).join(' ');
  }

  function formatDurationInput(seconds) {
    const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
    if (seconds % 60) parts.push(seconds % 60);
    return parts.map((part) => String(part).padStart(2, '0')).join(':');
  }

  function readDurationInput(value) {
    const text = value.normalize('NFKC').trim();
    if (!text) return 0;

    const match = /^(\d+)(?::([0-5]\d)(?::([0-5]\d))?)?$/.exec(text);
    if (!match) return null;

    const seconds = Number(match[1]) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }

  function statParts(definition, summary) {
    const value = definition.read(summary);
    return definition.unit ? [[value, definition.unit]] : durationParts(value);
  }

  function createOverview(onReview) {
    const overview = element('div', 'overview');
    const values = new Map();
    function stat(key, className = '') {
      const definition = statDefinitions[key];
      const card = element('div', 'stat ' + className);
      const label = element('div', 'stat-label');
      if (definition.icon) label.append(icon(definition.icon));
      label.append(definition.label);
      const value = element('div', 'stat-value');
      card.append(label, value);
      values.set(key, value);
      return card;
    }

    const hero = element('div', 'hero');
    const breakdown = element('div', 'hero-breakdown');
    breakdown.append(stat('weekday'), stat('weekend'));
    hero.append(stat('total', 'hero-total'), breakdown);

    const quickStats = element('div', 'quick-stats');
    const lateCard = stat('late');
    quickStats.append(stat('days'), stat('compTime'), lateCard, stat('workday', 'stat-wide'), stat('benefit', 'stat-wide'));

    const review = button('secondary', '', 'warning');
    const reviewLabel = element('span');
    review.append(reviewLabel);
    review.addEventListener('click', onReview);
    overview.append(hero, quickStats, review);

    function update(summary, issueCount) {
      overview.hidden = !summary;
      if (!summary) return;

      for (const [key, node] of values) {
        const parts = statParts(statDefinitions[key], summary).flatMap(([value, unit], index) => {
          const part = element('span', 'stat-part', String(value));
          part.append(element('span', 'stat-unit', ' ' + unit));
          return index ? [' ', part] : [part];
        });
        node.replaceChildren(...parts);
      }
      lateCard.toggleAttribute('data-warning', summary.lateTime > 0);
      review.hidden = issueCount === 0;
      reviewLabel.textContent = '定位待核对打卡（' + issueCount + ' 条）';
    }

    return { overview, update };
  }

  function describeDay(day) {
    const { start, end } = day.punch;
    const time = start || end ? (start || '—') + ' 至 ' + (end || '—') : '无打卡';
    let issue = '';
    if (start && end && day.workTime === null) issue = '打卡时间待核对';
    else if (start && !end) issue = '缺下班打卡';
    else if (!start && end) issue = '缺上班打卡';
    else if (start && !day.category) issue = '班次待确认';

    const metrics = [];
    if (issue) metrics.push([issue, 'warning']);
    if (day.workTime !== null) {
      if (day.category === 'workday') {
        metrics.push(['工作日时长 ' + formatDuration(day.workTime)]);
        if (day.overtime) metrics.push(['日常加班 ' + formatDuration(day.overtime), 'positive']);
      } else if (day.category === 'benefit') {
        metrics.push(['福利日时长 ' + formatDuration(day.workTime)]);
      } else if (day.category === 'rest') {
        metrics.push(['周末加班余额 ' + formatDuration(day.overtime), 'positive']);
        if (day.convertedTime) metrics.push(['已转调休 ' + formatDuration(day.convertedTime)]);
      }
    }
    if (day.late) metrics.push(['迟到 ' + formatDuration(day.late), 'warning']);
    return { day, time, issue, metrics };
  }

  function createDetails(onConvert, onFilter) {
    const controls = element('div', 'filter');
    const fields = element('div', 'filter-controls');
    const label = element('label', '', '记录状态');
    label.htmlFor = 'record-filter';
    const selectField = element('span', 'filter-select');
    const select = element('select');
    select.id = label.htmlFor;
    for (const [key, [name]] of Object.entries(detailFilters)) {
      const option = element('option', '', name);
      option.value = key;
      select.append(option);
    }
    selectField.append(select);
    fields.append(label, selectField);
    const count = element('span', 'filter-count');
    count.setAttribute('aria-live', 'polite');
    controls.append(fields, count);
    const list = element('ul', 'record-list');
    list.setAttribute('role', 'list');
    select.addEventListener('change', onFilter);

    function update(rows, canConvert) {
      const visible = rows.filter(detailFilters[select.value][1]);
      count.textContent = visible.length + ' 条';
      list.hidden = !visible.length;
      list.replaceChildren(...visible.map(({ day, time, issue, metrics }) => {
        const row = element('li', 'record-row');
        if (issue) {
          row.setAttribute('data-issue', '');
          row.tabIndex = -1;
        }
        const header = element('div', 'record-heading');
        const title = element('div', 'record-title');
        const date = element('time', '', day.date);
        date.dateTime = day.date;
        title.append(date);
        if (day.shift) {
          const shiftLabel = element('span', 'shift-label', day.shift);
          shiftLabel.dataset.shiftCategory = day.category;
          title.append(shiftLabel);
        }
        header.append(title);
        if (canConvert && day.category === 'rest' && day.workTime > 0) {
          const convert = button('record-action', '转调休');
          convert.setAttribute('aria-label', '设置 ' + day.date + ' 的调休时长');
          convert.addEventListener('click', () => onConvert(day.date));
          header.append(convert);
        }
        row.append(header, element('div', 'record-time', time));
        if (metrics.length) {
          const results = element('div', 'record-metrics');
          results.append(...metrics.map(([text, tone]) => element('span', tone, text)));
          row.append(results);
        }
        return row;
      }));
      return visible.length;
    }

    return { controls, list, select, update };
  }

  function createCompTimeForm(onSave) {
    const form = element('form', 'config-form');
    const heading = element('h3', '', '周末加班转调休');
    heading.id = 'comp-time-title';
    form.setAttribute('aria-labelledby', heading.id);
    const fields = element('fieldset', 'config-fields');
    const grid = element('div', 'config-grid');
    const dateLabel = element('label', '', '加班日期');
    const date = element('select');
    dateLabel.append(date);
    const amountLabel = element('label', '', '转入调休时长');
    const amount = element('input');
    amount.type = 'text';
    amount.placeholder = '如 2:30';
    amount.autocomplete = 'off';
    amount.spellcheck = false;
    amount.setAttribute('aria-describedby', 'comp-time-help comp-time-feedback');
    amountLabel.append(amount);
    grid.append(dateLabel, amountLabel);
    const balance = element('p', 'config-hint');
    const help = element('p', 'config-hint', '按 1:1 更新本地统计。输入时:分，填 0 或留空可清除。');
    help.id = 'comp-time-help';
    const feedback = element('p', 'config-feedback');
    feedback.id = 'comp-time-feedback';
    feedback.setAttribute('role', 'status');
    const actions = element('div', 'config-actions');
    const full = button('secondary', '填入全部');
    const save = button('primary', '保存调休');
    actions.append(full, save);
    fields.append(grid, balance, help, actions);
    form.append(heading, fields, feedback);

    let restDates = new Map();
    let savedByDate;
    let dirty = false;
    let saving = false;

    function setFeedback(text, warning = false) {
      feedback.textContent = text;
      feedback.toggleAttribute('data-warning', warning);
    }

    function updateAmount() {
      const available = restDates.get(date.value) || 0;
      const saved = Math.min(available, savedByDate?.get(date.value) || 0);
      balance.textContent = '当天转换上限 ' + formatDuration(available) + ' · 已转调休 ' + formatDuration(saved);
      if (!dirty) amount.value = saved ? formatDurationInput(saved) : '';
    }

    function changeDate() {
      dirty = false;
      amount.removeAttribute('aria-invalid');
      setFeedback('');
      updateAmount();
    }

    function update(dates, saved, unavailable) {
      restDates = dates;
      savedByDate = saved;
      form.hidden = unavailable || !dates.size;
      const previous = date.value;
      const choices = [...dates.keys()].sort().reverse();
      if (choices.length !== date.options.length || choices.some((key, index) => key !== date.options[index].value)) {
        date.replaceChildren(...choices.map((key) => element('option', '', key)));
        date.value = dates.has(previous) ? previous : choices[0] || '';
      }
      if (date.value !== previous) changeDate();
      else updateAmount();
    }

    date.addEventListener('change', changeDate);
    amount.addEventListener('input', () => {
      dirty = true;
      amount.removeAttribute('aria-invalid');
      setFeedback('');
    });
    full.addEventListener('click', () => {
      const available = restDates.get(date.value);
      if (!available) return;
      dirty = true;
      amount.value = formatDurationInput(available);
      amount.removeAttribute('aria-invalid');
      setFeedback('');
      amount.focus();
    });

    async function saveAmount(event) {
      event.preventDefault();
      const chosen = date.value;
      const available = restDates.get(chosen);
      if (!event.isTrusted || saving || form.hidden || !available) return;

      const seconds = readDurationInput(amount.value);
      if (seconds === null || seconds > available) {
        amount.setAttribute('aria-invalid', 'true');
        setFeedback('请输入 0 至 ' + formatDurationInput(available) + ' 的时长。', true);
        amount.focus();
        return;
      }

      saving = true;
      const focused = form.getRootNode().activeElement;
      fields.disabled = true;
      amount.removeAttribute('aria-invalid');
      setFeedback('正在保存…');
      try {
        await onSave(chosen, seconds);
        dirty = false;
        updateAmount();
        setFeedback(chosen + (seconds ? ' 的调休已保存。' : ' 的调休已清除。'));
      } catch {
        setFeedback('保存失败，请重试。', true);
      } finally {
        saving = false;
        fields.disabled = false;
        const root = form.getRootNode();
        if (document.activeElement === document.body && !root.activeElement && fields.contains(focused)) focused.focus();
      }
    }

    save.addEventListener('click', saveAmount);
    form.addEventListener('submit', (event) => event.preventDefault());
    amount.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) saveAmount(event);
    });

    function selectDate(key) {
      if (fields.disabled || !restDates.has(key)) return;
      date.value = key;
      changeDate();
      date.focus();
    }

    return { form, update, selectDate };
  }

  function createCompTimeHistory() {
    const section = element('section', 'comp-time-history');
    const heading = element('h3', '', '已转调休（本地记录）');
    heading.id = 'comp-time-history-title';
    section.setAttribute('aria-labelledby', heading.id);
    const list = element('ul', 'record-list');
    list.setAttribute('role', 'list');
    const empty = element('p', '', '暂无已转调休记录。');
    section.append(heading, list, empty);

    function update(savedByDate) {
      section.hidden = !savedByDate;
      if (!savedByDate) return;

      const entries = [...savedByDate].sort(([first], [second]) => second.localeCompare(first));
      list.hidden = !entries.length;
      empty.hidden = entries.length > 0;
      list.replaceChildren(...entries.map(([date, seconds]) => {
        const row = element('li', 'record-row comp-time-row');
        const day = element('time', '', date);
        day.dateTime = date;
        row.append(day, element('span', 'comp-time-duration', formatDuration(seconds)));
        return row;
      }));
    }

    return { section, update };
  }

  function createRuleSettings(onSave, onReload) {
    const form = element('form', 'config-form rule-form');
    const title = element('h3', '', '考勤规则');
    title.id = 'rule-title';
    form.setAttribute('aria-labelledby', title.id);
    const notice = element('p', 'config-hint rule-notice');
    notice.setAttribute('role', 'status');
    const retry = button('secondary', '重新读取设置');
    retry.addEventListener('click', onReload);

    const fields = element('fieldset', 'config-fields');
    const grid = element('div', 'config-grid');
    const times = new Map();
    const timeLabels = [
      ['shiftStart', '标准上班时间'],
      ['shiftEnd', '标准下班时间'],
      ['latestArrival', '最晚到岗时间'],
      ['overtimeStart', '晚间加班起算'],
      ['lunchStart', '午休开始时间'],
      ['lunchEnd', '午休结束时间']
    ];
    for (const [key, name] of timeLabels) {
      const label = element('label', '', name);
      const input = element('input');
      input.type = 'time';
      input.name = key;
      input.setAttribute('aria-describedby', 'rule-feedback');
      times.set(key, input);
      label.append(input);
      grid.append(label);
    }

    const flexLabel = element('label', 'rule-toggle');
    const followsFlex = element('input');
    followsFlex.type = 'checkbox';
    followsFlex.name = 'overtimeFollowsFlex';
    flexLabel.append(followsFlex, '加班起算随弹性下班顺延');
    const help = element('p', 'config-hint', '最晚到岗用于判定迟到。最晚到岗与标准上班的差值是弹性下班的最大顺延时长。');
    const overtimeHelp = element('p', 'config-hint', '加班从当天应下班与晚间起算中较晚的时间开始。');
    const actions = element('div', 'config-actions');
    const reset = button('secondary', '填入默认');
    const save = button('primary', '保存规则');
    actions.append(reset, save);
    fields.append(grid, flexLabel, help, overtimeHelp, actions);
    const feedback = element('p', 'config-feedback');
    feedback.id = 'rule-feedback';
    feedback.setAttribute('role', 'status');
    form.append(title, notice, retry, fields, feedback);

    let storedRules = beisenAttendanceRules.defaults;
    let available = false;
    let dirty = false;
    let saving = false;

    function fill(rules) {
      for (const [key, input] of times) input.value = rules[key];
      followsFlex.checked = rules.overtimeFollowsFlex;
    }

    function setFeedback(text, field, warning = Boolean(field)) {
      form.querySelector('[aria-invalid="true"]')?.removeAttribute('aria-invalid');
      feedback.textContent = text;
      feedback.toggleAttribute('data-warning', warning);
      field?.setAttribute('aria-invalid', 'true');
      field?.focus();
    }

    function update(rules, loaded, loadFailed, invalid) {
      storedRules = rules;
      available = loaded && !loadFailed;
      fields.disabled = saving || !available;
      retry.hidden = !loadFailed;
      notice.textContent = loadFailed
        ? '本地设置读取失败，请重新读取。'
        : !loaded
          ? '正在读取考勤规则…'
          : invalid ? '已使用默认考勤规则，可编辑后重新保存。' : '';
      if (!dirty) fill(storedRules);
    }

    form.addEventListener('input', () => {
      dirty = true;
      setFeedback('');
    });
    form.addEventListener('submit', (event) => event.preventDefault());
    reset.addEventListener('click', () => {
      dirty = true;
      fill(beisenAttendanceRules.defaults);
      setFeedback('已填入默认规则，保存后生效。');
    });
    save.addEventListener('click', async (event) => {
      if (!event.isTrusted || saving || !available) return;
      const rules = Object.fromEntries([...times].map(([key, input]) => [key, input.value]));
      rules.overtimeFollowsFlex = followsFlex.checked;
      const error = beisenAttendanceRules.validate(rules);
      if (error) {
        setFeedback(error.message, times.get(error.field) || followsFlex);
        return;
      }

      saving = true;
      fields.disabled = true;
      setFeedback('正在保存…');
      try {
        await onSave(rules);
        dirty = false;
        fill(storedRules);
        setFeedback('考勤规则已保存。');
      } catch {
        setFeedback('保存失败，请重试。', null, true);
      } finally {
        saving = false;
        fields.disabled = !available;
        if (available && document.activeElement === document.body) save.focus();
      }
    });

    return { form, update };
  }

  function addDragging(host, header) {
    let drag;
    function position(left, top) {
      const { width, height } = host.getBoundingClientRect();
      host.style.left = Math.max(0, Math.min(left, innerWidth - width)) + 'px';
      host.style.top = Math.max(0, Math.min(top, innerHeight - height)) + 'px';
      host.style.right = 'auto';
    }

    function keepInViewport() {
      if (!host.style.left) return;
      const { left, top, right, bottom } = host.getBoundingClientRect();
      if (right > innerWidth || bottom > innerHeight) position(left, top);
    }

    header.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.target.closest('button')) return;
      const { left, top } = host.getBoundingClientRect();
      drag = { x: event.clientX - left, y: event.clientY - top };
      header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', (event) => {
      if (drag && header.hasPointerCapture(event.pointerId)) {
        position(event.clientX - drag.x, event.clientY - drag.y);
      }
    });
    header.addEventListener('lostpointercapture', () => { drag = undefined; });
    new ResizeObserver(keepInViewport).observe(host);
    window.addEventListener('resize', keepInViewport);
  }

  function pageRange(rows) {
    const first = rows.at(-1).day.date;
    const last = rows[0].day.date;
    return first === last ? first : first + ' 至 ' + last;
  }

  function currentEmptyState(model, active, detailCount) {
    if (active === 'rules') return null;
    const { records, summary, attendanceError, settingsLoadFailed } = model;
    if (active === 'compTime' && settingsLoadFailed) {
      return ['warning', '无法读取调休设置', '重新读取后即可查看和编辑。', true];
    }
    if (!records?.length && attendanceError) {
      const title = attendanceError === 'format' ? '未识别到考勤字段' : '读取考勤失败';
      return ['warning', title, '请在北森重新查询。'];
    }
    if (!records) return ['calendar', '等待考勤数据', '在北森「我的出勤」选择日期并查询。'];
    if (!records.length) return ['calendar', '本页暂无考勤记录', '可调整查询日期后重试。'];
    if (!summary) return ['clock', '正在准备本页统计', '正在读取考勤规则和调休设置。'];
    if (active === 'details' && !detailCount) return ['details', '没有符合条件的记录', '可切换筛选条件查看本页其他记录。'];
    if (active === 'compTime' && !summary.restTimeByDate.size) {
      return ['transfer', '本页暂无可转调休的周末加班', '请查询包含休息日打卡的日期。'];
    }
    return null;
  }

  return function createPanel({ saveCompTime, saveAttendanceRules, loadSettings }) {
    const host = element('div');
    host.id = 'beisen-attendance-root';
    const root = host.attachShadow({ mode: 'open' });
    const styles = new CSSStyleSheet();
    styles.replaceSync(beisenPanelStyles);
    root.adoptedStyleSheets = [styles];

    const shell = element('aside', 'panel-shell');
    shell.setAttribute('aria-labelledby', 'panel-title');
    const header = element('header', 'panel-heading');
    const brand = element('div', 'brand');
    const mark = element('span', 'brand-mark');
    mark.append(icon('brand'));
    const title = element('h2', 'brand-title', appName);
    title.id = 'panel-title';
    brand.append(mark, title);

    const headerActions = element('div', 'heading-actions');
    const refresh = button('icon-button', '', 'refresh');
    labelButton(refresh, '刷新北森页面');
    refresh.addEventListener('click', () => location.reload());
    const toggle = button('icon-button', '', 'minimize');
    labelButton(toggle, '最小化面板');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-controls', 'panel-body');
    headerActions.append(refresh, toggle);
    header.append(brand, headerActions);
    addDragging(host, header);

    const body = element('div', 'panel-body');
    body.id = 'panel-body';
    toggle.addEventListener('click', () => {
      const collapsed = host.toggleAttribute('data-collapsed');
      body.hidden = refresh.hidden = collapsed;
      toggle.replaceChildren(icon(collapsed ? 'expand' : 'minimize'));
      labelButton(toggle, collapsed ? '展开面板' : '最小化面板');
      toggle.setAttribute('aria-expanded', String(!collapsed));
    });

    const scope = element('div', 'data-scope');
    const range = element('div', 'scope-range');
    const rangeLabel = element('span');
    range.append(icon('calendar'), rangeLabel);
    const count = element('span', 'scope-count');
    scope.append(range, count);
    const tabList = element('div', 'tab-list');
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', '考勤视图');
    const warning = element('div', 'page-notice');
    warning.setAttribute('role', 'status');
    const warningText = element('span');
    warning.append(icon('warning'), warningText);

    const state = element('div', 'empty-state');
    const stateIcon = element('span', 'state-icon');
    const stateTitle = element('h3');
    const stateHelp = element('p');
    const retry = button('secondary', '重新读取调休设置');
    retry.addEventListener('click', loadSettings);
    state.append(stateIcon, stateTitle, stateHelp, retry);

    body.append(scope, tabList);
    shell.append(header, body);
    root.append(shell);
    document.body.append(host);

    let model;
    let rows = [];
    let detailCount = 0;
    let active = 'overview';
    const viewByKey = new Map();
    const config = createCompTimeForm(saveCompTime);
    const compTimeHistory = createCompTimeHistory();
    const ruleSettings = createRuleSettings(saveAttendanceRules, loadSettings);
    const details = createDetails((date) => {
      selectTab('compTime');
      config.selectDate(date);
    }, updateDetails);
    const overview = createOverview(() => {
      details.select.value = 'all';
      updateDetails();
      selectTab('details');
      details.list.querySelector('[data-issue]')?.focus();
    });
    const contentByKey = {
      overview: [overview.overview],
      details: [details.list],
      compTime: [config.form, compTimeHistory.section],
      rules: [ruleSettings.form]
    };

    for (const [key, label, iconName] of tabs) {
      const tab = button('tab', label, iconName);
      tab.id = 'tab-' + key;
      tab.setAttribute('role', 'tab');
      const view = element('section', 'view');
      view.id = 'view-' + key;
      tab.setAttribute('aria-controls', view.id);
      view.setAttribute('role', 'tabpanel');
      view.setAttribute('aria-labelledby', tab.id);
      const scroll = element('div', 'panel-scroll');
      scroll.tabIndex = 0;
      scroll.append(...contentByKey[key]);
      if (key === 'details') view.append(details.controls);
      view.append(scroll);
      tab.addEventListener('click', () => selectTab(key));
      tabList.append(tab);
      body.append(view);
      viewByKey.set(key, { tab, view, scroll });
    }

    tabList.addEventListener('keydown', (event) => {
      const index = tabs.findIndex(([key]) => key === active);
      const last = tabs.length - 1;
      const indexes = { ArrowLeft: index ? index - 1 : last, ArrowRight: index === last ? 0 : index + 1,
        Home: 0, End: last };
      if (!Object.hasOwn(indexes, event.key)) return;
      event.preventDefault();
      selectTab(tabs[indexes[event.key]][0], true);
    });

    function renderState() {
      const { scroll } = viewByKey.get(active);
      warning.hidden = active === 'rules' || !warningText.textContent;
      if (!warning.hidden && warning.parentNode !== scroll) scroll.prepend(warning);
      const message = currentEmptyState(model, active, detailCount);
      state.hidden = !message;
      if (!message) return;
      const [glyph, title, help, allowRetry] = message;
      stateIcon.replaceChildren(icon(glyph));
      stateTitle.textContent = title;
      stateHelp.textContent = help || '';
      stateHelp.hidden = !help;
      retry.hidden = !allowRetry;
      if (state.parentNode !== scroll) scroll.append(state);
    }

    function selectTab(key, focus = false) {
      active = key;
      for (const [name, { tab, view }] of viewByKey) {
        const selected = name === key;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        view.hidden = !selected;
      }
      renderState();
      const { tab, scroll } = viewByKey.get(key);
      scroll.scrollTop = 0;
      if (focus) tab.focus();
    }

    function updateDetails() {
      detailCount = details.update(rows, Boolean(model.compTimeByDate) && !model.settingsLoadFailed);
      renderState();
      viewByKey.get('details').scroll.scrollTop = 0;
    }

    function update(next) {
      const firstRender = !model;
      model = next;
      const { summary, attendanceError, settingsLoadFailed, compTimeByDate, attendanceRules, rulesInvalid } = model;
      rows = summary ? summary.daily.slice().sort((a, b) => b.date.localeCompare(a.date)).map(describeDay) : [];
      const hasRows = rows.length > 0;
      scope.hidden = !hasRows;
      if (hasRows) {
        rangeLabel.textContent = pageRange(rows);
        count.textContent = (attendanceError ? '上次结果' : '本页') + ' · ' + rows.length + ' 条';
      }
      const notices = [];
      if (hasRows && attendanceError) {
        notices.push((attendanceError === 'format' ? '未识别到考勤字段' : '考勤读取失败') + '，暂显示上次结果。请重新查询。');
      }
      if (hasRows && settingsLoadFailed) notices.push('本地设置读取失败，统计可能未包含最新规则和调休记录。');
      if (hasRows && rulesInvalid) notices.push('当前使用默认考勤规则，可在「规则设置」重新保存。');
      warningText.textContent = notices.join(' ');

      details.controls.hidden = !hasRows;
      overview.update(summary, rows.filter(({ issue }) => issue).length);
      const settingsLoaded = Boolean(compTimeByDate);
      config.update(summary?.restTimeByDate || new Map(), compTimeByDate, !settingsLoaded || settingsLoadFailed);
      compTimeHistory.update(settingsLoadFailed ? undefined : compTimeByDate);
      ruleSettings.update(attendanceRules, settingsLoaded, settingsLoadFailed, rulesInvalid);
      detailCount = details.update(rows, settingsLoaded && !settingsLoadFailed);
      if (firstRender) selectTab(active);
      else renderState();
    }

    return { update };
  };
})();
