(() => {
  const messageType = 'beisen-helper:records';
  const listKeys = new Set(['bizdata', 'cmpdata', 'data', 'list', 'items', 'records', 'rows', 'result']);
  const attendanceView = /empattendancedatalis/i;
  const dateFields = ['swipingcarddate', 'attendancedate', 'workdate', 'date', '考勤日期', '日期'];
  const punchInFields = ['上班打卡时间', 'clockintime', 'checkintime'];
  const punchOutFields = ['下班打卡时间', 'clockouttime', 'checkouttime'];
  const shiftFields = ['当前班次', '班次', 'workshiftname', 'shiftname', 'oidworkshift'];
  const shanghaiClock = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  let lastStartedAt = 0;

  function fieldKey(key) {
    return key.normalize('NFKC').toLowerCase().replace(/[\s_()-]/g, '');
  }

  function cellValues(cell) {
    return cell && typeof cell === 'object' ? [cell.text, cell.value, cell.num] : [cell];
  }

  function readDate(value) {
    if (typeof value !== 'string') return null;

    const match = /^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})(?=$|[T\s日])/.exec(value.trim());
    if (!match) return null;

    const [, year, month, day] = match;
    if (+year < 1900 || +month < 1 || +month > 12 || +day < 1 || +day > 31) return null;
    const date = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
    const parsed = new Date(date + 'T00:00:00Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
  }

  function readTime(values, date) {
    for (const value of values) {
      if (typeof value !== 'string') continue;

      const text = value.normalize('NFKC').trim();
      if (/未打卡|缺卡/.test(text)) return '';

      const nextDay = /次日|翌日/.test(text);
      const clockText = text.replace(/次日|翌日/g, '').trim();
      const clock = /(?:^|[T\s])([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?=$|[.\sZ+(-])/.exec(clockText);
      let day = readDate(clockText);
      if (!clock || (!day && clock.index !== 0)) continue;

      let [, hour, minute, second] = clock;
      if (day && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(clockText)) {
        const instant = new Date(clockText.replace(' ', 'T'));
        if (Number.isNaN(instant.getTime())) continue;

        const parts = Object.fromEntries(shanghaiClock.formatToParts(instant).map(({ type, value }) => [type, value]));
        day = [parts.year, parts.month, parts.day].join('-');
        ({ hour, minute, second } = parts);
      } else if (!day && nextDay) {
        day = new Date(Date.parse(date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
      }

      const time = hour.padStart(2, '0') + ':' + minute + (second && second !== '00' ? ':' + second : '');
      return day && day !== date ? day + ' ' + time : time;
    }
    return '';
  }

  function readShift(values) {
    for (const value of values) {
      if (typeof value !== 'string') continue;

      const shift = value.normalize('NFKC').trim();
      if (!/\p{L}/u.test(shift) || /^(?:无|无班次|无排班|未排班|null|undefined)$/i.test(shift)) continue;
      if (/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(shift)) continue;
      return shift.slice(0, 40);
    }
    return '';
  }

  function parseRow(row, knownList, columns) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;

    const fields = new Map(Object.entries(row).map(([key, value]) => [fieldKey(key), value]));
    for (const [key, title] of columns) {
      if (!fields.has(title)) fields.set(title, row[key]);
    }
    const hasIn = punchInFields.some((key) => fields.has(key));
    const hasOut = punchOutFields.some((key) => fields.has(key));
    if (knownList ? !hasIn && !hasOut : !hasIn || !hasOut) return null;

    const values = (keys) => keys.flatMap((key) => cellValues(fields.get(key)));
    const date = values(dateFields).map(readDate).find(Boolean);
    if (!date) return null;
    return {
      date,
      shift: readShift(values(shiftFields)),
      punch: {
        start: readTime(values(punchInFields), date),
        end: readTime(values(punchOutFields), date)
      }
    };
  }

  function* candidateLists(payload, knownList, columns = new Map(), depth = 0, allowEmpty = true) {
    if (Array.isArray(payload)) {
      yield { rows: payload, knownList, columns, allowEmpty };
      return;
    }
    if (!payload || typeof payload !== 'object' || depth >= 6) return;

    knownList ||= attendanceView.test(payload.cmp_name);
    if (Array.isArray(payload.sub_cmps)) {
      // 北森的自定义字段带租户前缀，列标题定义在 TableList 的组件元数据中。
      columns = new Map(columns);
      for (const column of payload.sub_cmps) {
        const key = column?.cmp_name || column?.cmp_data?.name;
        const title = column?.cmp_data?.title;
        if (typeof key === 'string' && typeof title === 'string') columns.set(key, fieldKey(title));
      }
    }
    for (const [name, value] of Object.entries(payload)) {
      const key = fieldKey(name);
      if (!listKeys.has(key)) continue;

      yield* candidateLists(value, knownList, columns, depth + 1, key !== 'cmpdata');
    }
  }

  function publish(request, records, error) {
    window.postMessage(
      { type: messageType, startedAt: request.startedAt, kind: 'attendance', records, error },
      location.origin
    );
  }

  function publishError(request, error) {
    if (request.knownList) publish(request, null, error);
  }

  function readRecords(request, payload) {
    if (payload?.success === false || payload?.Success === false) {
      publishError(request, 'request');
      return;
    }

    let isEmpty = false;
    let recognized = request.knownList;
    for (const { rows, knownList, columns, allowEmpty } of candidateLists(payload, request.knownList)) {
      recognized ||= knownList;
      isEmpty ||= rows.length === 0 && knownList && allowEmpty;
      const records = rows.map((row) => parseRow(row, knownList, columns)).filter(Boolean);
      if (records.length) {
        publish(request, records);
        return;
      }
    }
    if (isEmpty) publish(request, []);
    else if (recognized) publish(request, null, 'format');
  }

  function matchRequest(resource) {
    try {
      const url = new URL(resource instanceof Request ? resource.url : resource, document.baseURI);
      if (!/^https?:$/.test(url.protocol) || !/(^|\.)italent\.cn$/i.test(url.hostname)) return null;

      const path = url.pathname;
      const tableList = /\/api\/v\d+\/ui\/tablelist(?:\/|$)/i.test(path);
      if (!tableList && !(/\/api\//i.test(path) && /attendance/i.test(path))) return null;

      return { tableList, name: [path, ...url.searchParams.values()].join(' ') };
    } catch {
      return null;
    }
  }

  function startRequest(match, body) {
    const name = match.tableList && typeof body === 'string' ? match.name + ' ' + body : match.name;
    // 以请求发起顺序为准，避免切换日期后被较慢的旧响应覆盖。
    const startedAt = Math.max(performance.timeOrigin + performance.now(), lastStartedAt + 0.001);
    lastStartedAt = startedAt;
    return { knownList: attendanceView.test(name), startedAt };
  }

  const originalFetch = window.fetch;
  window.fetch = function (resource, options) {
    const response = originalFetch.apply(this, arguments);
    const match = matchRequest(resource);
    if (match) {
      const request = startRequest(match, options?.body);
      response.then((result) => {
        if (!result.ok) {
          publishError(request, 'request');
          return;
        }
        if (!result.url || matchRequest(result.url)) {
          return result.clone().json().then((data) => readRecords(request, data));
        }
      }, () => publishError(request, 'request')).catch(() => publishError(request, 'format'));
    }
    return response;
  };

  const xhrMatches = new WeakMap();
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    const result = originalOpen.apply(this, arguments);
    const match = matchRequest(url);
    if (match) xhrMatches.set(this, match);
    else xhrMatches.delete(this);
    return result;
  };

  XMLHttpRequest.prototype.send = function (body) {
    const match = xhrMatches.get(this);
    if (!match) return originalSend.apply(this, arguments);

    const request = startRequest(match, body);
    const readResponse = () => {
      if (this.readyState !== XMLHttpRequest.DONE) return;
      this.removeEventListener('readystatechange', readResponse, true);
      if (xhrMatches.get(this) !== match) return;
      if (this.status < 200 || this.status >= 300) {
        publishError(request, 'request');
        return;
      }
      if (this.responseURL && !matchRequest(this.responseURL)) return;

      try {
        if (this.responseType === 'json') {
          readRecords(request, this.response);
        } else if (this.responseType === '' || this.responseType === 'text') {
          readRecords(request, JSON.parse(this.responseText));
        } else {
          publishError(request, 'format');
        }
      } catch {
        publishError(request, 'format');
      }
    };

    this.addEventListener('readystatechange', readResponse, true);
    try {
      return originalSend.apply(this, arguments);
    } catch (error) {
      this.removeEventListener('readystatechange', readResponse, true);
      throw error;
    }
  };
})();
