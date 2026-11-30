const beisenAttendanceRules = (() => {
  const defaults = Object.freeze({
    shiftStart: '08:30',
    shiftEnd: '18:00',
    latestArrival: '09:00',
    lunchStart: '12:00',
    lunchEnd: '13:30',
    overtimeStart: '19:00',
    overtimeFollowsFlex: true
  });
  const timeFields = Object.keys(defaults).filter((field) => typeof defaults[field] === 'string');
  const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

  function validate(rules) {
    if (!rules || typeof rules !== 'object') return { message: '考勤规则格式无效。' };
    for (const field of timeFields) {
      if (typeof rules[field] !== 'string' || !clockPattern.test(rules[field])) {
        return { field, message: '请填写有效时间。' };
      }
    }
    if (rules.shiftEnd <= rules.shiftStart) {
      return { field: 'shiftEnd', message: '标准下班时间须晚于标准上班时间。' };
    }
    if (rules.latestArrival < rules.shiftStart || rules.latestArrival >= rules.shiftEnd) {
      return { field: 'latestArrival', message: '最晚到岗时间须等于或晚于标准上班时间，并早于标准下班时间。' };
    }
    if (rules.lunchEnd < rules.lunchStart) {
      return { field: 'lunchEnd', message: '午休结束时间须等于或晚于午休开始时间。' };
    }
    if (rules.overtimeStart < rules.shiftEnd) {
      return { field: 'overtimeStart', message: '晚间加班起算时间须等于或晚于标准下班时间。' };
    }
    if (typeof rules.overtimeFollowsFlex !== 'boolean') {
      return { field: 'overtimeFollowsFlex', message: '请确认加班起算的顺延规则。' };
    }
    return null;
  }

  return { defaults, validate };
})();

const summarizeBeisenAttendance = (() => {
  const secondsPerDay = 24 * 60 * 60;

  function timeOfDay(clock) {
    const [hours, minutes] = clock.split(':').map(Number);
    return hours * 3600 + minutes * 60;
  }

  function punchTime(date, time) {
    if (!time) return null;

    // 打卡值是当地钟面时间，用 UTC 表示同一日期和时间以便相减。
    const [day, clock] = time.includes(' ') ? time.split(' ') : [date, time];
    const withSeconds = clock.length === 5 ? clock + ':00' : clock;
    const seconds = Date.parse(day + 'T' + withSeconds + 'Z') / 1000;
    return Number.isFinite(seconds) ? seconds : null;
  }

  function shiftCategory(shift) {
    if (shift === '福利日') return 'benefit';
    if (shift === '休息' || shift === '休息日') return 'rest';
    return shift ? 'workday' : null;
  }

  return function summarize(records, compTimeByDate, rules = beisenAttendanceRules.defaults) {
    const shiftStart = timeOfDay(rules.shiftStart);
    const shiftEnd = timeOfDay(rules.shiftEnd);
    const latestArrival = timeOfDay(rules.latestArrival);
    const lunchStart = timeOfDay(rules.lunchStart);
    const lunchLength = timeOfDay(rules.lunchEnd) - lunchStart;
    const overtimeClock = timeOfDay(rules.overtimeStart);

    function lunchBefore(time) {
      const day = Math.floor(time / secondsPerDay);
      const elapsed = time - day * secondsPerDay;
      return day * lunchLength + Math.min(lunchLength, Math.max(0, elapsed - lunchStart));
    }

    function workBetween(start, end) {
      if (end <= start) return 0;

      return end - start - (lunchBefore(end) - lunchBefore(start));
    }

    let dailyOvertime = 0;
    let restOvertime = 0;
    let compTime = 0;
    let benefitTime = 0;
    let workdayTime = 0;
    let lateTime = 0;
    const completeDates = new Set();
    const restTimeByDate = new Map();
    const remainingCompTime = new Map(compTimeByDate);
    const daily = records.map(({ date, punch, shift }) => {
      const category = shiftCategory(shift);
      const start = punchTime(date, punch.start);
      const end = punchTime(date, punch.end);
      const dayStart = Date.parse(date + 'T00:00:00Z') / 1000;
      const late = category === 'workday' && start !== null ? Math.max(0, start - dayStart - latestArrival) : 0;
      lateTime += late;

      let overtime = null;
      let workTime = null;
      let convertedTime = 0;
      if (start !== null && end !== null && end >= start) {
        completeDates.add(date);
        const scheduledStart = dayStart + shiftStart;
        const flexDelay = Math.min(latestArrival - shiftStart, Math.max(0, start - scheduledStart));
        const scheduledEnd = dayStart + shiftEnd + flexDelay;
        const hasScheduledHours = category === 'benefit' || category === 'workday';
        const workStart = hasScheduledHours ? Math.max(start, scheduledStart) : start;
        const workEnd = hasScheduledHours ? Math.min(end, scheduledEnd) : end;
        workTime = workBetween(workStart, workEnd);
        if (category === 'benefit') {
          benefitTime += workTime;
        } else if (category === 'rest') {
          if (workTime) restTimeByDate.set(date, (restTimeByDate.get(date) || 0) + workTime);
          const remaining = remainingCompTime.get(date) || 0;
          convertedTime = Math.min(workTime, remaining);
          if (convertedTime) remainingCompTime.set(date, remaining - convertedTime);
          compTime += convertedTime;
          overtime = workTime - convertedTime;
          restOvertime += overtime;
        } else if (category === 'workday') {
          workdayTime += workTime;
          const overtimeStart = dayStart + overtimeClock + (rules.overtimeFollowsFlex ? flexDelay : 0);
          overtime = workBetween(Math.max(start, scheduledEnd, overtimeStart), end);
          dailyOvertime += overtime;
        }
      }
      return { date, punch, shift, category, overtime, workTime, late, convertedTime };
    });
    return {
      dailyOvertime, restOvertime, compTime, restTimeByDate, benefitTime, workdayTime,
      lateTime, completeDays: completeDates.size, daily
    };
  };
})();
