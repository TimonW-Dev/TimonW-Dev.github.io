function createUtcDate(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

function getIsoWeek(year, month, day) {
  const isoDate = createUtcDate(year, month, day);
  const weekday = isoDate.getUTCDay() || 7;
  const monday = new Date(isoDate);
  monday.setUTCDate(isoDate.getUTCDate() - weekday + 1);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const thursday = new Date(isoDate);
  thursday.setUTCDate(isoDate.getUTCDate() + 4 - weekday);
  const weekYear = thursday.getUTCFullYear();
  const firstThursday = createUtcDate(weekYear, 0, 4);
  const firstWeekday = firstThursday.getUTCDay() || 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstWeekday + 4);
  const week = 1 + Math.round((thursday - firstThursday) / 604800000);

  return { week, year: weekYear, monday, sunday };
}

function parseDateParts(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = createUtcDate(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null;

  return { year, month: month - 1, day };
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export default {
  title: 'Calendar Week',
  description: 'Find the ISO 8601 calendar week for today or any date, including its Monday-to-Sunday date range.',
  tags: ['calendar', 'week', 'iso', 'iso 8601', 'date', 'week number'],
  render(el) {
    const today = new Date();
    const { week, year, monday, sunday } = getIsoWeek(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const display = document.createElement('div');
    display.className = 'iso-week';

    const label = document.createElement('span');
    label.className = 'iso-week-label';
    label.textContent = 'WEEK';

    const weekInfo = document.createElement('div');
    weekInfo.className = 'iso-week-main';

    const number = document.createElement('strong');
    number.className = 'iso-week-number';
    number.textContent = String(week).padStart(2, '0');

    const info = document.createElement('span');
    info.className = 'tool-info';
    info.textContent = 'i';
    const details = `ISO 8601: weeks run Monday through Sunday; week 1 includes January 4. ISO week-year ${year}, ${formatDate(monday)} through ${formatDate(sunday)}.`;
    info.title = details;
    info.setAttribute('aria-label', details);
    info.setAttribute('role', 'img');
    info.tabIndex = 0;

    weekInfo.append(number, info);
    display.append(label, weekInfo);
    el.append(display);

    if (!el.closest('.tool-page-body')) return;

    const checker = document.createElement('section');
    checker.className = 'iso-week-checker';

    const heading = document.createElement('h2');
    heading.textContent = 'Find a week by date';

    const form = document.createElement('form');
    form.className = 'iso-week-checker-form';

    const dateLabel = document.createElement('label');
    dateLabel.className = 'iso-week-date-field';
    dateLabel.append(document.createTextNode('Date to check'));

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.setAttribute('aria-label', 'Date to check');
    dateInput.setAttribute('aria-invalid', 'false');
    dateLabel.append(dateInput);

    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'button';
    submit.textContent = 'Check week';

    const result = document.createElement('p');
    result.className = 'iso-week-date-result';
    result.setAttribute('role', 'status');
    result.setAttribute('aria-live', 'polite');
    result.textContent = 'Enter a date to find its ISO week.';

    form.append(dateLabel, submit);
    checker.append(heading, form, result);
    el.append(checker);

    dateInput.addEventListener('input', () => {
      dateInput.setAttribute('aria-invalid', 'false');
      result.textContent = 'Select Check week to calculate the ISO week.';
      result.dataset.state = '';
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const date = parseDateParts(dateInput.value);
      if (!date) {
        dateInput.setAttribute('aria-invalid', 'true');
        result.textContent = 'Enter a valid date to check.';
        result.dataset.state = 'error';
        return;
      }

      dateInput.setAttribute('aria-invalid', 'false');
      const checked = getIsoWeek(date.year, date.month, date.day);
      result.textContent = `ISO week ${String(checked.week).padStart(2, '0')} of ${checked.year}: ${formatDate(checked.monday)} – ${formatDate(checked.sunday)}.`;
      result.dataset.state = 'result';
    });
  },
};
