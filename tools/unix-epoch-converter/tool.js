let instanceCount = 0;

const UNITS = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 's', label: 'Seconds (s)' },
  { value: 'ms', label: 'Milliseconds (ms)' },
  { value: 'us', label: 'Microseconds (µs)' },
  { value: 'ns', label: 'Nanoseconds (ns)' },
];

const UNIT_NAMES = {
  s: 'seconds',
  ms: 'milliseconds',
  us: 'microseconds',
  ns: 'nanoseconds',
};

const MAX_DATE_MS = 8.64e15;
const REFERENCE_TIMESTAMP = '2026-10-10T14:47:40+02:00';

const relativeFormatter = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat
  ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  : null;

function pad(value, length = 2) {
  return String(value).padStart(length, '0');
}

function detectUnit(num) {
  const abs = Math.abs(num);
  if (abs >= 1e17) return 'ns';
  if (abs >= 1e14) return 'us';
  if (abs >= 1e11) return 'ms';
  return 's';
}

function parseEpoch(raw, unitMode) {
  const trimmed = raw.trim();
  if (!trimmed) return { empty: true };
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    return { error: 'Enter a valid numeric Unix timestamp.' };
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { error: 'Timestamp is out of representable range.' };
  }

  const unit = unitMode === 'auto' ? detectUnit(num) : unitMode;
  let ms;
  switch (unit) {
    case 's':
      ms = num * 1000;
      break;
    case 'ms':
      ms = num;
      break;
    case 'us':
      ms = num / 1000;
      break;
    case 'ns':
      ms = num / 1e6;
      break;
    default:
      ms = num * 1000;
  }

  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) {
    return { error: 'Timestamp is outside the valid Date range.' };
  }

  const date = new Date(Math.trunc(ms));
  if (Number.isNaN(date.getTime())) {
    return { error: 'Timestamp could not be converted to a valid date.' };
  }

  return { date, unit };
}

function formatForDatetimeLocal(date, tzMode) {
  const year = tzMode === 'utc' ? date.getUTCFullYear() : date.getFullYear();
  if (year < 0 || year > 9999) return '';
  const month = (tzMode === 'utc' ? date.getUTCMonth() : date.getMonth()) + 1;
  const day = tzMode === 'utc' ? date.getUTCDate() : date.getDate();
  const hours = tzMode === 'utc' ? date.getUTCHours() : date.getHours();
  const minutes = tzMode === 'utc' ? date.getUTCMinutes() : date.getMinutes();
  const seconds = tzMode === 'utc' ? date.getUTCSeconds() : date.getSeconds();
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function parseDatetimeLocal(value, tzMode) {
  if (!value) return { empty: true };
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value);
  if (!match) return { error: 'Enter a valid date and time.' };

  const [, y, mo, d, h, mi, s = '0', ms = '0'] = match;
  const year = Number(y);
  const month = Number(mo) - 1;
  const day = Number(d);
  const hours = Number(h);
  const minutes = Number(mi);
  const seconds = Number(s);
  const millis = Number(ms.padEnd(3, '0'));

  const date = tzMode === 'utc'
    ? new Date(Date.UTC(year, month, day, hours, minutes, seconds, millis))
    : new Date(year, month, day, hours, minutes, seconds, millis);

  if (Number.isNaN(date.getTime())) {
    return { error: 'Date and time could not be parsed.' };
  }
  return { date };
}

function formatEpochForUnit(ms, unitMode) {
  const truncatedMs = Math.trunc(ms);
  switch (unitMode) {
    case 'ms':
      return String(truncatedMs);
    case 'us':
      return (BigInt(truncatedMs) * 1000n).toString();
    case 'ns':
      return (BigInt(truncatedMs) * 1000000n).toString();
    case 's':
    case 'auto':
    default:
      return String(Math.floor(ms / 1000));
  }
}

function formatLocalDate(date) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toString();
  }
}

function formatRelative(date) {
  const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
  if (Math.abs(diffSec) < 5) return 'just now';

  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ];

  for (const [unit, secondsInUnit] of units) {
    if (Math.abs(diffSec) >= secondsInUnit || unit === 'second') {
      const value = Math.round(diffSec / secondsInUnit);
      if (relativeFormatter) return relativeFormatter.format(value, unit);
      const abs = Math.abs(value);
      const plural = abs === 1 ? unit : `${unit}s`;
      return value < 0 ? `${abs} ${plural} ago` : `in ${abs} ${plural}`;
    }
  }
  return 'just now';
}

async function copyText(text, button) {
  if (!text) return;
  const original = button.textContent;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.append(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
    }
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Failed';
  }
  window.setTimeout(() => {
    button.textContent = original;
  }, 1200);
}

export default {
  title: 'Unix Epoch Time Converter',
  description: "Convert timestamps and dates; starts at the repository's first commit.",
  tags: ['unix', 'epoch', 'timestamp', 'time', 'date', 'utc', 'iso 8601', 'milliseconds', 'converter'],
  render(el) {
    const instanceId = ++instanceCount;
    const root = document.createElement('div');
    root.className = 'epoch-converter';

    const useNowButton = document.createElement('button');
    useNowButton.type = 'button';
    useNowButton.className = 'button';
    useNowButton.textContent = 'Use current';

    const showLiveButton = document.createElement('button');
    showLiveButton.type = 'button';
    showLiveButton.className = 'button button--secondary';
    showLiveButton.textContent = 'Show live';
    showLiveButton.setAttribute('aria-pressed', 'false');

    const liveActions = document.createElement('div');
    liveActions.className = 'epoch-live-actions';
    liveActions.append(useNowButton, showLiveButton);

    // Input controls
    const inputsGrid = document.createElement('div');
    inputsGrid.className = 'epoch-inputs';

    // Epoch input + unit
    const epochGroup = document.createElement('div');
    epochGroup.className = 'epoch-field-group';

    const epochField = document.createElement('div');
    epochField.className = 'epoch-field';
    const epochLabel = document.createElement('label');
    const epochInputId = `epoch-ts-${instanceId}`;
    epochLabel.htmlFor = epochInputId;
    epochLabel.textContent = 'Unix timestamp';

    const epochInput = document.createElement('input');
    epochInput.id = epochInputId;
    epochInput.type = 'text';
    epochInput.inputMode = 'numeric';
    epochInput.autocomplete = 'off';
    epochInput.spellcheck = false;
    epochInput.placeholder = 'e.g. 1700000000';
    epochInput.setAttribute('aria-label', 'Unix timestamp');
    epochInput.setAttribute('aria-invalid', 'false');
    epochField.append(epochLabel, epochInput);

    const unitLabel = document.createElement('label');
    unitLabel.className = 'epoch-field epoch-unit-field';
    const unitId = `epoch-unit-${instanceId}`;
    unitLabel.htmlFor = unitId;
    unitLabel.append(document.createTextNode('Unit'));

    const unitSelect = document.createElement('select');
    unitSelect.id = unitId;
    unitSelect.setAttribute('aria-label', 'Timestamp unit');
    for (const unit of UNITS) {
      const option = document.createElement('option');
      option.value = unit.value;
      option.textContent = unit.label;
      unitSelect.append(option);
    }
    unitLabel.append(unitSelect);
    epochGroup.append(epochField, unitLabel, liveActions);

    // Human date input + timezone mode
    const dateGroup = document.createElement('div');
    dateGroup.className = 'epoch-field-group';

    const dateLabel = document.createElement('label');
    dateLabel.className = 'epoch-field';
    const dateInputId = `epoch-date-${instanceId}`;
    dateLabel.htmlFor = dateInputId;
    dateLabel.append(document.createTextNode('Date & time'));

    const dateInput = document.createElement('input');
    dateInput.id = dateInputId;
    dateInput.type = 'datetime-local';
    dateInput.step = '1';
    dateInput.setAttribute('aria-label', 'Date and time');
    dateInput.setAttribute('aria-invalid', 'false');
    dateLabel.append(dateInput);

    const tzLabel = document.createElement('label');
    tzLabel.className = 'epoch-field epoch-unit-field';
    const tzId = `epoch-tz-${instanceId}`;
    tzLabel.htmlFor = tzId;
    tzLabel.append(document.createTextNode('Input timezone'));

    const tzSelect = document.createElement('select');
    tzSelect.id = tzId;
    tzSelect.setAttribute('aria-label', 'Input timezone');
    for (const [value, text] of [['local', 'Local'], ['utc', 'UTC']]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      tzSelect.append(option);
    }
    tzLabel.append(tzSelect);
    dateGroup.append(dateLabel, tzLabel);

    inputsGrid.append(epochGroup, dateGroup);

    // Status message
    const status = document.createElement('p');
    status.className = 'epoch-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    // Formatted outputs
    const outputs = document.createElement('dl');
    outputs.className = 'epoch-outputs';

    const rows = {};
    const outputSpecs = [
      ['utc', 'UTC (RFC)', true],
      ['iso', 'ISO 8601', true],
      ['local', 'Local time', true],
      ['relative', 'Relative', false],
      ['seconds', 'Seconds (s)', true],
      ['milliseconds', 'Milliseconds (ms)', true],
    ];

    for (const [key, title, copyable] of outputSpecs) {
      const row = document.createElement('div');
      row.className = 'epoch-output-row';

      const dt = document.createElement('dt');
      dt.textContent = title;
      if (key === 'iso') {
        const info = document.createElement('span');
        const explanation = 'ISO 8601 uses T to separate date and time; Z means UTC.';
        info.className = 'tool-info';
        info.textContent = 'i';
        info.title = explanation;
        info.setAttribute('aria-label', explanation);
        info.setAttribute('role', 'img');
        info.tabIndex = 0;
        dt.append(info);
      }

      const dd = document.createElement('dd');
      const valueEl = document.createElement('span');
      valueEl.className = 'epoch-output-value';
      valueEl.textContent = '—';
      dd.append(valueEl);

      let copyBtn = null;
      if (copyable) {
        copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'button button--secondary epoch-copy';
        copyBtn.textContent = 'Copy';
        copyBtn.disabled = true;
        copyBtn.setAttribute('aria-label', `Copy ${title}`);
        copyBtn.addEventListener('click', () => copyText(valueEl.textContent, copyBtn));
        dd.append(copyBtn);
      }

      row.append(dt, dd);
      outputs.append(row);
      rows[key] = { valueEl, copyBtn };
    }

    let activeDate = null;

    function clearOutputs() {
      activeDate = null;
      for (const row of Object.values(rows)) {
        row.valueEl.textContent = '—';
        if (row.copyBtn) row.copyBtn.disabled = true;
      }
    }

    function renderOutputs(date) {
      activeDate = date;
      const ms = date.getTime();
      const sec = Math.floor(ms / 1000);
      rows.utc.valueEl.textContent = date.toUTCString();
      rows.iso.valueEl.textContent = date.toISOString();
      rows.local.valueEl.textContent = formatLocalDate(date);
      rows.relative.valueEl.textContent = formatRelative(date);
      rows.seconds.valueEl.textContent = String(sec);
      rows.milliseconds.valueEl.textContent = String(ms);
      for (const row of Object.values(rows)) {
        if (row.copyBtn) row.copyBtn.disabled = false;
      }
    }

    function updateFromEpoch() {
      const result = parseEpoch(epochInput.value, unitSelect.value);
      dateInput.setAttribute('aria-invalid', 'false');

      if (result.empty) {
        epochInput.setAttribute('aria-invalid', 'false');
        dateInput.value = '';
        status.textContent = '';
        status.dataset.state = '';
        clearOutputs();
        return;
      }

      if (result.error) {
        epochInput.setAttribute('aria-invalid', 'true');
        dateInput.value = '';
        status.textContent = result.error;
        status.dataset.state = 'error';
        clearOutputs();
        return;
      }

      epochInput.setAttribute('aria-invalid', 'false');
      dateInput.value = formatForDatetimeLocal(result.date, tzSelect.value);
      status.textContent = unitSelect.value === 'auto'
        ? `Interpreted as ${UNIT_NAMES[result.unit]}.`
        : '';
      status.dataset.state = '';
      renderOutputs(result.date);
    }

    function updateFromDate() {
      const result = parseDatetimeLocal(dateInput.value, tzSelect.value);
      epochInput.setAttribute('aria-invalid', 'false');

      if (result.empty) {
        dateInput.setAttribute('aria-invalid', 'false');
        epochInput.value = '';
        status.textContent = '';
        status.dataset.state = '';
        clearOutputs();
        return;
      }

      if (result.error) {
        dateInput.setAttribute('aria-invalid', 'true');
        epochInput.value = '';
        status.textContent = result.error;
        status.dataset.state = 'error';
        clearOutputs();
        return;
      }

      dateInput.setAttribute('aria-invalid', 'false');
      epochInput.value = formatEpochForUnit(result.date.getTime(), unitSelect.value);
      status.textContent = '';
      status.dataset.state = '';
      renderOutputs(result.date);
    }

    function setNow() {
      const nowMs = Date.now();
      epochInput.value = formatEpochForUnit(nowMs, unitSelect.value);
      updateFromEpoch();
    }

    let liveTimerId = null;
    let savedEpochState = null;

    function updateLiveClock() {
      epochInput.value = formatEpochForUnit(Date.now(), unitSelect.value);
      updateFromEpoch();
    }

    function toggleLiveClock() {
      if (liveTimerId === null) {
        savedEpochState = {
          value: epochInput.value,
          unit: unitSelect.value,
          timezone: tzSelect.value,
        };
        epochInput.readOnly = true;
        epochInput.classList.add('epoch-live-input');
        dateInput.disabled = true;
        unitSelect.disabled = true;
        tzSelect.disabled = true;
        useNowButton.disabled = true;
        showLiveButton.textContent = 'Hide live';
        showLiveButton.setAttribute('aria-pressed', 'true');
        updateLiveClock();
        liveTimerId = window.setInterval(() => {
          if (!root.isConnected) {
            window.clearInterval(liveTimerId);
            liveTimerId = null;
            return;
          }
          updateLiveClock();
        }, 1000);
      } else {
        window.clearInterval(liveTimerId);
        liveTimerId = null;
        epochInput.readOnly = false;
        epochInput.classList.remove('epoch-live-input');
        dateInput.disabled = false;
        unitSelect.disabled = false;
        tzSelect.disabled = false;
        useNowButton.disabled = false;
        showLiveButton.textContent = 'Show live';
        showLiveButton.setAttribute('aria-pressed', 'false');
        if (savedEpochState) {
          epochInput.value = savedEpochState.value;
          unitSelect.value = savedEpochState.unit;
          tzSelect.value = savedEpochState.timezone;
          savedEpochState = null;
        }
        updateFromEpoch();
      }
    }

    epochInput.addEventListener('input', updateFromEpoch);
    unitSelect.addEventListener('change', () => {
      if (epochInput.value.trim()) updateFromEpoch();
      else if (dateInput.value) updateFromDate();
    });
    dateInput.addEventListener('input', updateFromDate);
    tzSelect.addEventListener('change', () => {
      if (activeDate) {
        dateInput.value = formatForDatetimeLocal(activeDate, tzSelect.value);
      } else if (dateInput.value) {
        updateFromDate();
      }
    });
    useNowButton.addEventListener('click', setNow);
    showLiveButton.addEventListener('click', toggleLiveClock);

    root.append(inputsGrid, status, outputs);
    el.append(root);

    epochInput.value = String(Math.floor(Date.parse(REFERENCE_TIMESTAMP) / 1000));
    updateFromEpoch();
  },
};
