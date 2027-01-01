const PRESETS = [
  {
    id: 'old-logs',
    label: 'Old logs (>30d)',
    state: {
      path: '/var/log',
      name: '*.log',
      caseInsensitive: false,
      type: 'f',
      exclude: '',
      minDepth: '',
      maxDepth: '',
      sizeOp: '',
      sizeVal: '',
      sizeUnit: 'M',
      timeType: 'mtime',
      timeOp: '+',
      timeVal: '30',
      perm: '',
      user: '',
      group: '',
      empty: false,
      suppressErrors: false,
      action: 'delete',
      execCmd: '',
      useExecDir: false,
    },
  },
  {
    id: 'large-files',
    label: 'Large files (>100M)',
    state: {
      path: '/',
      name: '',
      caseInsensitive: false,
      type: 'f',
      exclude: '',
      minDepth: '',
      maxDepth: '',
      sizeOp: '+',
      sizeVal: '100',
      sizeUnit: 'M',
      timeType: '',
      timeOp: '+',
      timeVal: '',
      perm: '',
      user: '',
      group: '',
      empty: false,
      suppressErrors: true,
      action: 'exec-plus',
      execCmd: 'du -sh {}',
      useExecDir: false,
    },
  },
  {
    id: 'empty-dirs',
    label: 'Empty dirs',
    state: {
      path: '.',
      name: '',
      caseInsensitive: false,
      type: 'd',
      exclude: '',
      minDepth: '1',
      maxDepth: '',
      sizeOp: '',
      sizeVal: '',
      sizeUnit: 'M',
      timeType: '',
      timeOp: '+',
      timeVal: '',
      perm: '',
      user: '',
      group: '',
      empty: true,
      suppressErrors: false,
      action: 'print',
      execCmd: '',
      useExecDir: false,
    },
  },
  {
    id: 'fix-perms',
    label: 'Fix file perms',
    state: {
      path: '.',
      name: '',
      caseInsensitive: false,
      type: 'f',
      exclude: '',
      minDepth: '',
      maxDepth: '',
      sizeOp: '',
      sizeVal: '',
      sizeUnit: 'M',
      timeType: '',
      timeOp: '+',
      timeVal: '',
      perm: '',
      user: '',
      group: '',
      empty: false,
      suppressErrors: false,
      action: 'exec-plus',
      execCmd: 'chmod 644 {}',
      useExecDir: false,
    },
  },
  {
    id: 'grep-files',
    label: 'Grep in files',
    state: {
      path: '.',
      name: '*.conf',
      caseInsensitive: false,
      type: 'f',
      exclude: '',
      minDepth: '',
      maxDepth: '',
      sizeOp: '',
      sizeVal: '',
      sizeUnit: 'M',
      timeType: '',
      timeOp: '+',
      timeVal: '',
      perm: '',
      user: '',
      group: '',
      empty: false,
      suppressErrors: false,
      action: 'exec-plus',
      execCmd: 'grep -Hn "pattern" {}',
      useExecDir: false,
    },
  },
];

const EXEC_TEMPLATES = [
  { label: 'chmod 644', cmd: 'chmod 644 {}' },
  { label: 'chown', cmd: 'chown user:group {}' },
  { label: 'rm -rf', cmd: 'rm -rf {}' },
  { label: 'grep -Hn', cmd: 'grep -Hn "pattern" {}' },
  { label: 'mv', cmd: 'mv {} /dest/' },
  { label: 'du -sh', cmd: 'du -sh {}' },
];

const DEFAULT_STATE = {
  path: '.',
  name: '',
  caseInsensitive: false,
  type: '',
  exclude: '',
  minDepth: '',
  maxDepth: '',
  sizeOp: '',
  sizeVal: '',
  sizeUnit: 'M',
  timeType: '',
  timeOp: '+',
  timeVal: '',
  perm: '',
  user: '',
  group: '',
  empty: false,
  suppressErrors: false,
  action: 'print',
  execCmd: '',
  useExecDir: false,
};

const SIZE_UNIT_LABELS = {
  c: 'bytes',
  k: 'KiB',
  M: 'MiB',
  G: 'GiB',
};

const TIME_TYPE_LABELS = {
  mtime: { verb: 'modified', unit: 'days' },
  atime: { verb: 'accessed', unit: 'days' },
  ctime: { verb: 'metadata changed', unit: 'days' },
  mmin: { verb: 'modified', unit: 'minutes' },
};

const TYPE_LABELS = {
  '': 'files and directories',
  f: 'files',
  d: 'directories',
  l: 'symlinks',
};

function createInfoIcon(text) {
  const info = document.createElement('span');
  info.className = 'tool-info';
  info.textContent = 'i';
  info.title = text;
  info.setAttribute('aria-label', text);
  info.setAttribute('role', 'img');
  info.tabIndex = 0;
  return info;
}

function shellQuote(value) {
  if (value === '') return "''";
  if (/^[a-zA-Z0-9_./:@%+=,-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, "'\\''")}'`;
}

function normalizeExclude(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Wrap plain directory names like "node_modules" or ".git" so -path matches anywhere in the tree.
  if (!trimmed.includes('/') && !trimmed.includes('*')) {
    return `*/${trimmed}/*`;
  }
  return trimmed;
}

function isNonNegativeInt(value) {
  return /^\d+$/.test(value);
}

function isDestructive(state) {
  if (state.action === 'delete') return true;
  if (state.action === 'exec-single' || state.action === 'exec-plus' || state.action === 'ok') {
    const cmd = state.execCmd.trim();
    return /(^|[;&|]\s*)(rm|rmdir|shred|unlink|truncate)(\s|$)/.test(cmd);
  }
  return false;
}

function buildResult(state) {
  const errors = {};
  const warnings = [];

  const pathVal = state.path.trim() || '.';
  const baseParts = ['find', shellQuote(pathVal)];

  const minDepthRaw = state.minDepth.trim();
  const maxDepthRaw = state.maxDepth.trim();

  if (minDepthRaw !== '') {
    if (!isNonNegativeInt(minDepthRaw)) {
      errors.minDepth = 'Min depth must be a whole number (0 or greater).';
    } else {
      baseParts.push('-mindepth', minDepthRaw);
    }
  }

  if (maxDepthRaw !== '') {
    if (!isNonNegativeInt(maxDepthRaw)) {
      errors.maxDepth = 'Max depth must be a whole number (0 or greater).';
    } else {
      baseParts.push('-maxdepth', maxDepthRaw);
    }
  }

  if (!errors.minDepth && !errors.maxDepth && minDepthRaw !== '' && maxDepthRaw !== '') {
    if (Number(minDepthRaw) > Number(maxDepthRaw)) {
      errors.maxDepth = 'Max depth must be greater than or equal to min depth.';
    }
  }

  if (state.type) {
    baseParts.push('-type', state.type);
  }

  const nameVal = state.name.trim();
  if (nameVal) {
    baseParts.push(state.caseInsensitive ? '-iname' : '-name', shellQuote(nameVal));
  }

  const excludePattern = normalizeExclude(state.exclude);
  if (excludePattern) {
    baseParts.push('-not', '-path', shellQuote(excludePattern));
  }

  const sizeVal = state.sizeVal.trim();
  if (state.sizeOp && sizeVal !== '') {
    if (!isNonNegativeInt(sizeVal) || Number(sizeVal) === 0) {
      errors.sizeVal = 'Size must be a positive whole number.';
    } else {
      const sign = state.sizeOp === '=' ? '' : state.sizeOp;
      baseParts.push('-size', `${sign}${sizeVal}${state.sizeUnit}`);
    }
  }

  const timeVal = state.timeVal.trim();
  if (state.timeType && timeVal !== '') {
    if (!isNonNegativeInt(timeVal)) {
      errors.timeVal = 'Time value must be a whole number (0 or greater).';
    } else {
      const sign = state.timeOp === '=' ? '' : state.timeOp;
      baseParts.push(`-${state.timeType}`, `${sign}${timeVal}`);
    }
  }

  const permVal = state.perm.trim();
  if (permVal) {
    if (!/^[-/]?([0-7]{3,4}|[ugoa]*[+-=][rwxXst]+(,[ugoa]*[+-=][rwxXst]+)*)$/.test(permVal)) {
      errors.perm = 'Use octal (e.g. 644, /111, -022) or symbolic mode (e.g. /u+x).';
    } else {
      baseParts.push('-perm', shellQuote(permVal));
    }
  }

  const userVal = state.user.trim();
  if (userVal) {
    baseParts.push('-user', shellQuote(userVal));
  }

  const groupVal = state.group.trim();
  if (groupVal) {
    baseParts.push('-group', shellQuote(groupVal));
  }

  if (state.empty) {
    baseParts.push('-empty');
  }

  const dryRunParts = [...baseParts];
  const fullParts = [...baseParts];
  let hasAction = false;

  if (state.action === 'ls') {
    fullParts.push('-ls');
    hasAction = true;
  } else if (state.action === 'print0') {
    fullParts.push('-print0');
    hasAction = true;
  } else if (state.action === 'delete') {
    fullParts.push('-delete');
    hasAction = true;
  } else if (state.action === 'exec-single' || state.action === 'exec-plus' || state.action === 'ok') {
    const rawCmd = state.execCmd.trim();
    if (rawCmd) {
      const normalizedCmd = rawCmd.includes('{}') ? rawCmd : `${rawCmd} {}`;
      const isOk = state.action === 'ok';
      const flag = state.useExecDir ? (isOk ? '-okdir' : '-execdir') : (isOk ? '-ok' : '-exec');
      const terminator = state.action === 'exec-plus' ? '+' : '\\;';

      if (state.action === 'exec-plus' && !/\{\}\s*$/.test(normalizedCmd)) {
        warnings.push('`-exec ... +` requires `{}` at the end of the command. Switch to `-exec ... \\;` or move `{}` to the end (e.g. `mv -t /dest/ {}`).');
      }

      fullParts.push(flag, normalizedCmd, terminator);
      hasAction = true;
    }
  }

  if (state.suppressErrors) {
    fullParts.push('2>/dev/null');
    dryRunParts.push('2>/dev/null');
  }

  const summaryParts = [`Find ${TYPE_LABELS[state.type] || 'items'} in ${pathVal}`];

  if (nameVal) {
    summaryParts.push(`matching "${nameVal}"${state.caseInsensitive ? ' (case-insensitive)' : ''}`);
  }
  if (excludePattern) {
    summaryParts.push(`excluding "${excludePattern}"`);
  }
  if (minDepthRaw && !errors.minDepth && maxDepthRaw && !errors.maxDepth) {
    summaryParts.push(`at depth ${minDepthRaw}–${maxDepthRaw}`);
  } else if (minDepthRaw && !errors.minDepth) {
    summaryParts.push(`at least ${minDepthRaw} level(s) deep`);
  } else if (maxDepthRaw && !errors.maxDepth) {
    summaryParts.push(`up to ${maxDepthRaw} level(s) deep`);
  }
  if (state.sizeOp && sizeVal && !errors.sizeVal) {
    const cmp = state.sizeOp === '+' ? 'larger than' : state.sizeOp === '-' ? 'smaller than' : 'of size';
    summaryParts.push(`${cmp} ${sizeVal} ${SIZE_UNIT_LABELS[state.sizeUnit]}`);
  }
  if (state.timeType && timeVal && !errors.timeVal) {
    const meta = TIME_TYPE_LABELS[state.timeType];
    const cmp = state.timeOp === '+' ? 'more than' : state.timeOp === '-' ? 'less than' : 'exactly';
    summaryParts.push(`${meta.verb} ${cmp} ${timeVal} ${meta.unit} ago`);
  }
  if (permVal && !errors.perm) {
    summaryParts.push(`with permissions ${permVal}`);
  }
  if (userVal) {
    summaryParts.push(`owned by user ${userVal}`);
  }
  if (groupVal) {
    summaryParts.push(`in group ${groupVal}`);
  }
  if (state.empty) {
    summaryParts.push('that are empty');
  }

  let actionSummary = '';
  if (state.action === 'ls') {
    actionSummary = ', and list them in detail';
  } else if (state.action === 'print0') {
    actionSummary = ', separated by null bytes (ready for xargs -0)';
  } else if (state.action === 'delete') {
    actionSummary = ', and delete every match';
  } else if (state.action === 'exec-single' || state.action === 'exec-plus' || state.action === 'ok') {
    const cmd = state.execCmd.trim();
    if (cmd) {
      if (state.action === 'ok') {
        actionSummary = `, prompting before running "${cmd}" on each match`;
      } else if (state.action === 'exec-plus') {
        actionSummary = `, then run "${cmd}" in batches`;
      } else {
        actionSummary = `, then run "${cmd}" once per match`;
      }
    }
  }

  const summary = `${summaryParts.join(', ')}${actionSummary}${state.suppressErrors ? ' (hiding permission errors)' : ''}.`;

  return {
    command: fullParts.join(' '),
    dryRunCommand: dryRunParts.join(' '),
    hasAction,
    destructive: isDestructive(state),
    errors,
    warnings,
    summary,
  };
}

function makeField(labelText, inputEl, infoText = '') {
  const wrap = document.createElement('label');
  wrap.className = 'findgen-field';
  const head = document.createElement('span');
  head.className = 'findgen-label';
  head.append(document.createTextNode(labelText));
  if (infoText) head.append(createInfoIcon(infoText));
  wrap.append(head, inputEl);
  return wrap;
}

function makeCheckbox(id, labelText, infoText = '') {
  const label = document.createElement('label');
  label.className = 'findgen-check';
  label.htmlFor = id;
  const input = document.createElement('input');
  input.id = id;
  input.type = 'checkbox';
  label.append(input, document.createTextNode(labelText));
  if (infoText) label.append(createInfoIcon(infoText));
  return { label, input };
}

async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

export default {
  title: 'Linux find Generator',
  description: 'Build Linux find commands for files, directories, filters, and -exec actions.',
  tags: ['find', 'linux', 'cli', 'command', 'exec', 'files', 'directories', 'search', 'shell', 'bash', 'xargs', 'delete', 'sysadmin'],
  render(el) {
    const prefix = `findgen-${Math.random().toString(36).slice(2, 8)}`;
    const isFullPage = el.classList.contains('tool-page-body');

    const root = document.createElement('div');
    root.className = 'findgen';

    // Quick presets row
    const presetRow = document.createElement('div');
    presetRow.className = 'findgen-presets';
    presetRow.setAttribute('role', 'group');
    presetRow.setAttribute('aria-label', 'Common find presets');

    const presetLabel = document.createElement('span');
    presetLabel.className = 'findgen-presets-label';
    presetLabel.textContent = 'Presets:';
    presetRow.append(presetLabel);

    const presetButtons = new Map();
    for (const preset of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'findgen-chip';
      btn.textContent = preset.label;
      presetRow.append(btn);
      presetButtons.set(preset, btn);
    }

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'findgen-chip findgen-chip-reset';
    resetBtn.textContent = 'Reset';
    presetRow.append(resetBtn);

    // Core grid: path, name, type, action
    const coreGrid = document.createElement('div');
    coreGrid.className = 'findgen-grid';

    const pathInput = document.createElement('input');
    pathInput.id = `${prefix}-path`;
    pathInput.type = 'text';
    pathInput.value = DEFAULT_STATE.path;
    pathInput.placeholder = '. or /var/log';
    pathInput.autocomplete = 'off';
    pathInput.spellcheck = false;

    const nameInput = document.createElement('input');
    nameInput.id = `${prefix}-name`;
    nameInput.type = 'text';
    nameInput.placeholder = '*.log';
    nameInput.autocomplete = 'off';
    nameInput.spellcheck = false;

    const typeSelect = document.createElement('select');
    typeSelect.id = `${prefix}-type`;
    for (const [val, text] of [
      ['', 'Any'],
      ['f', 'Files (-type f)'],
      ['d', 'Directories (-type d)'],
      ['l', 'Symlinks (-type l)'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      typeSelect.append(opt);
    }

    const actionSelect = document.createElement('select');
    actionSelect.id = `${prefix}-action`;
    for (const [val, text] of [
      ['print', 'Print paths (default)'],
      ['ls', 'Detailed list (-ls)'],
      ['print0', 'Null-separated (-print0)'],
      ['exec-single', 'Exec per match (-exec ... \\;)'],
      ['exec-plus', 'Exec batched (-exec ... +)'],
      ['ok', 'Confirm each (-ok ... \\;)'],
      ['delete', 'Delete matches (-delete)'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      actionSelect.append(opt);
    }

    const caseCheck = makeCheckbox(
      `${prefix}-iname`,
      'Case-insensitive (-iname)',
      'Match file names regardless of uppercase or lowercase letters.',
    );

    const suppressCheck = makeCheckbox(
      `${prefix}-stderr`,
      'Hide errors (2>/dev/null)',
      'Redirect stderr so "Permission denied" messages are hidden.',
    );

    coreGrid.append(
      makeField('Search path', pathInput, 'Starting directory for find (defaults to current directory ".").'),
      makeField('Name pattern', nameInput, 'Glob pattern such as *.log or *backup*. Quoted automatically for the shell.'),
      makeField('Type', typeSelect),
      makeField('Action', actionSelect),
    );

    const quickOptions = document.createElement('div');
    quickOptions.className = 'findgen-options-row';
    quickOptions.append(caseCheck.label, suppressCheck.label);

    // -exec builder panel
    const execPanel = document.createElement('div');
    execPanel.className = 'findgen-exec-panel';
    execPanel.hidden = true;

    const execInput = document.createElement('input');
    execInput.id = `${prefix}-exec`;
    execInput.type = 'text';
    execInput.placeholder = 'chmod 644 {}';
    execInput.autocomplete = 'off';
    execInput.spellcheck = false;

    const execDirCheck = makeCheckbox(
      `${prefix}-execdir`,
      'Run in match dir (-execdir)',
      'Runs the command from the directory containing each match; safer for untrusted paths.',
    );

    const execTemplatesRow = document.createElement('div');
    execTemplatesRow.className = 'findgen-templates';
    const execTplLabel = document.createElement('span');
    execTplLabel.className = 'findgen-presets-label';
    execTplLabel.textContent = 'Templates:';
    execTemplatesRow.append(execTplLabel);

    for (const tpl of EXEC_TEMPLATES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'findgen-chip';
      btn.textContent = tpl.label;
      btn.addEventListener('click', () => {
        execInput.value = tpl.cmd;
        update();
        execInput.focus();
      });
      execTemplatesRow.append(btn);
    }

    execPanel.append(
      makeField('Exec command', execInput, 'Use {} where the matched path should be inserted. Added at the end automatically if omitted.'),
      execTemplatesRow,
      execDirCheck.label,
    );

    // Advanced filters (expanded on full page, collapsible in tile)
    const advanced = document.createElement('details');
    advanced.className = 'findgen-advanced';
    advanced.open = isFullPage;

    const advSummary = document.createElement('summary');
    advSummary.textContent = 'Advanced filters (exclude, depth, size, time, permissions)';
    advanced.append(advSummary);

    const advGrid = document.createElement('div');
    advGrid.className = 'findgen-adv-grid';

    // Exclude
    const excludeInput = document.createElement('input');
    excludeInput.id = `${prefix}-exclude`;
    excludeInput.type = 'text';
    excludeInput.placeholder = 'node_modules or */.git/*';
    excludeInput.autocomplete = 'off';
    excludeInput.spellcheck = false;

    // Depth
    const minDepthInput = document.createElement('input');
    minDepthInput.id = `${prefix}-mindepth`;
    minDepthInput.type = 'text';
    minDepthInput.inputMode = 'numeric';
    minDepthInput.placeholder = 'e.g. 1';
    minDepthInput.autocomplete = 'off';

    const maxDepthInput = document.createElement('input');
    maxDepthInput.id = `${prefix}-maxdepth`;
    maxDepthInput.type = 'text';
    maxDepthInput.inputMode = 'numeric';
    maxDepthInput.placeholder = 'e.g. 3';
    maxDepthInput.autocomplete = 'off';

    // Size compound control
    const sizeGroup = document.createElement('div');
    sizeGroup.className = 'findgen-compound';

    const sizeOpSelect = document.createElement('select');
    sizeOpSelect.id = `${prefix}-size-op`;
    sizeOpSelect.setAttribute('aria-label', 'Size comparison');
    for (const [val, text] of [
      ['', 'Any'],
      ['+', 'Larger than (+)'],
      ['-', 'Smaller than (-)'],
      ['=', 'Exactly'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      sizeOpSelect.append(opt);
    }

    const sizeValInput = document.createElement('input');
    sizeValInput.id = `${prefix}-size-val`;
    sizeValInput.type = 'text';
    sizeValInput.inputMode = 'numeric';
    sizeValInput.placeholder = '100';
    sizeValInput.setAttribute('aria-label', 'Size value');
    sizeValInput.autocomplete = 'off';

    const sizeUnitSelect = document.createElement('select');
    sizeUnitSelect.id = `${prefix}-size-unit`;
    sizeUnitSelect.setAttribute('aria-label', 'Size unit');
    for (const [val, text] of [
      ['c', 'Bytes (c)'],
      ['k', 'KiB (k)'],
      ['M', 'MiB (M)'],
      ['G', 'GiB (G)'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      sizeUnitSelect.append(opt);
    }
    sizeUnitSelect.value = DEFAULT_STATE.sizeUnit;
    sizeGroup.append(sizeOpSelect, sizeValInput, sizeUnitSelect);

    // Time compound control
    const timeGroup = document.createElement('div');
    timeGroup.className = 'findgen-compound';

    const timeTypeSelect = document.createElement('select');
    timeTypeSelect.id = `${prefix}-time-type`;
    timeTypeSelect.setAttribute('aria-label', 'Time filter type');
    for (const [val, text] of [
      ['', 'Any'],
      ['mtime', 'Modified days (-mtime)'],
      ['mmin', 'Modified mins (-mmin)'],
      ['atime', 'Accessed days (-atime)'],
      ['ctime', 'Changed days (-ctime)'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      timeTypeSelect.append(opt);
    }

    const timeOpSelect = document.createElement('select');
    timeOpSelect.id = `${prefix}-time-op`;
    timeOpSelect.setAttribute('aria-label', 'Time comparison');
    for (const [val, text] of [
      ['+', 'Older than (+)'],
      ['-', 'Newer than (-)'],
      ['=', 'Exactly'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      timeOpSelect.append(opt);
    }

    const timeValInput = document.createElement('input');
    timeValInput.id = `${prefix}-time-val`;
    timeValInput.type = 'text';
    timeValInput.inputMode = 'numeric';
    timeValInput.placeholder = '30';
    timeValInput.setAttribute('aria-label', 'Time value');
    timeValInput.autocomplete = 'off';

    timeGroup.append(timeTypeSelect, timeOpSelect, timeValInput);

    // Permissions, owner, group, empty
    const permInput = document.createElement('input');
    permInput.id = `${prefix}-perm`;
    permInput.type = 'text';
    permInput.placeholder = '644 or /111';
    permInput.autocomplete = 'off';
    permInput.spellcheck = false;

    const userInput = document.createElement('input');
    userInput.id = `${prefix}-user`;
    userInput.type = 'text';
    userInput.placeholder = 'www-data';
    userInput.autocomplete = 'off';
    userInput.spellcheck = false;

    const groupInput = document.createElement('input');
    groupInput.id = `${prefix}-group`;
    groupInput.type = 'text';
    groupInput.placeholder = 'adm';
    groupInput.autocomplete = 'off';
    groupInput.spellcheck = false;

    const emptyCheck = makeCheckbox(
      `${prefix}-empty`,
      'Empty only (-empty)',
      'Match only empty files (0 bytes) or empty directories.',
    );

    const sizeWrap = document.createElement('div');
    sizeWrap.className = 'findgen-field findgen-span-2';
    const sizeLabel = document.createElement('span');
    sizeLabel.className = 'findgen-label';
    sizeLabel.append(
      document.createTextNode('Size (-size)'),
      createInfoIcon('Filter by file size: + means larger than, - means smaller than.'),
    );
    sizeWrap.append(sizeLabel, sizeGroup);

    const timeWrap = document.createElement('div');
    timeWrap.className = 'findgen-field findgen-span-2';
    const timeLabel = document.createElement('span');
    timeLabel.className = 'findgen-label';
    timeLabel.append(
      document.createTextNode('Time'),
      createInfoIcon('+N means older than N days/minutes; -N means within the last N.'),
    );
    timeWrap.append(timeLabel, timeGroup);

    advGrid.append(
      makeField('Exclude path', excludeInput, 'Plain folder names like .git become */.git/* automatically.'),
      makeField('Min depth', minDepthInput, 'Skip results shallower than this level (1 skips the start directory itself).'),
      makeField('Max depth', maxDepthInput, 'Limit directory recursion depth (1 = current directory only).'),
      sizeWrap,
      timeWrap,
      makeField('Permissions (-perm)', permInput, 'Exact (644), any bit (/111), or all bits (-022).'),
      makeField('Owner (-user)', userInput),
      makeField('Group (-group)', groupInput),
    );

    const advFlags = document.createElement('div');
    advFlags.className = 'findgen-options-row';
    advFlags.append(emptyCheck.label);

    advanced.append(advGrid, advFlags);

    // Safety warning banner
    const warningBox = document.createElement('div');
    warningBox.className = 'findgen-warning';
    warningBox.setAttribute('role', 'alert');
    warningBox.hidden = true;

    // Generated command output + copy controls
    const outputWrap = document.createElement('div');
    outputWrap.className = 'findgen-output-wrap';

    const cmdOutput = document.createElement('output');
    cmdOutput.className = 'findgen-command';
    cmdOutput.setAttribute('aria-label', 'Generated find command');

    const btnRow = document.createElement('div');
    btnRow.className = 'findgen-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'findgen-copy';
    copyBtn.textContent = 'Copy command';

    const dryRunBtn = document.createElement('button');
    dryRunBtn.type = 'button';
    dryRunBtn.className = 'findgen-copy-secondary';
    dryRunBtn.textContent = 'Copy dry-run';
    dryRunBtn.hidden = true;

    btnRow.append(copyBtn, dryRunBtn);
    outputWrap.append(cmdOutput, btnRow);

    // Human-readable summary + live status
    const summaryEl = document.createElement('p');
    summaryEl.className = 'findgen-summary';

    const statusEl = document.createElement('p');
    statusEl.className = 'findgen-status';
    statusEl.setAttribute('role', 'status');
    statusEl.setAttribute('aria-live', 'polite');

    root.append(
      presetRow,
      coreGrid,
      quickOptions,
      execPanel,
      advanced,
      warningBox,
      outputWrap,
      summaryEl,
      statusEl,
    );
    el.append(root);

    const getState = () => ({
      path: pathInput.value,
      name: nameInput.value,
      caseInsensitive: caseCheck.input.checked,
      type: typeSelect.value,
      exclude: excludeInput.value,
      minDepth: minDepthInput.value,
      maxDepth: maxDepthInput.value,
      sizeOp: sizeOpSelect.value,
      sizeVal: sizeValInput.value,
      sizeUnit: sizeUnitSelect.value,
      timeType: timeTypeSelect.value,
      timeOp: timeOpSelect.value,
      timeVal: timeValInput.value,
      perm: permInput.value,
      user: userInput.value,
      group: groupInput.value,
      empty: emptyCheck.input.checked,
      suppressErrors: suppressCheck.input.checked,
      action: actionSelect.value,
      execCmd: execInput.value,
      useExecDir: execDirCheck.input.checked,
    });

    const applyState = (next) => {
      pathInput.value = next.path;
      nameInput.value = next.name;
      caseCheck.input.checked = next.caseInsensitive;
      typeSelect.value = next.type;
      excludeInput.value = next.exclude;
      minDepthInput.value = next.minDepth;
      maxDepthInput.value = next.maxDepth;
      sizeOpSelect.value = next.sizeOp;
      sizeValInput.value = next.sizeVal;
      sizeUnitSelect.value = next.sizeUnit;
      timeTypeSelect.value = next.timeType;
      timeOpSelect.value = next.timeOp;
      timeValInput.value = next.timeVal;
      permInput.value = next.perm;
      userInput.value = next.user;
      groupInput.value = next.group;
      emptyCheck.input.checked = next.empty;
      suppressCheck.input.checked = next.suppressErrors;
      actionSelect.value = next.action;
      execInput.value = next.execCmd;
      execDirCheck.input.checked = next.useExecDir;
      update();
    };

    let lastResult = null;
    let copyResetTimer = 0;

    const fieldMap = {
      minDepth: minDepthInput,
      maxDepth: maxDepthInput,
      sizeVal: sizeValInput,
      timeVal: timeValInput,
      perm: permInput,
    };

    const update = () => {
      const state = getState();
      const showExec = state.action === 'exec-single' || state.action === 'exec-plus' || state.action === 'ok';
      execPanel.hidden = !showExec;

      // Enable compound sub-inputs only when their selector is active
      const sizeActive = state.sizeOp !== '';
      sizeValInput.disabled = !sizeActive;
      sizeUnitSelect.disabled = !sizeActive;

      const timeActive = state.timeType !== '';
      timeOpSelect.disabled = !timeActive;
      timeValInput.disabled = !timeActive;

      const result = buildResult(state);
      lastResult = result;

      for (const [key, input] of Object.entries(fieldMap)) {
        input.setAttribute('aria-invalid', result.errors[key] ? 'true' : 'false');
      }

      cmdOutput.textContent = result.command;
      summaryEl.textContent = result.summary;
      dryRunBtn.hidden = !result.hasAction;

      const messages = [];
      if (result.destructive) {
        messages.push('Destructive action: preview matches with "Copy dry-run" before running.');
      }
      for (const warn of result.warnings) {
        messages.push(warn);
      }

      if (messages.length > 0) {
        warningBox.textContent = messages.join(' ');
        warningBox.hidden = false;
      } else {
        warningBox.textContent = '';
        warningBox.hidden = true;
      }

      const errorList = Object.values(result.errors);
      statusEl.textContent = errorList.length > 0 ? errorList[0] : '';
      statusEl.classList.toggle('is-error', errorList.length > 0);
    };

    for (const [preset, btn] of presetButtons) {
      btn.addEventListener('click', () => applyState(preset.state));
    }

    resetBtn.addEventListener('click', () => applyState(DEFAULT_STATE));

    const controls = [
      pathInput,
      nameInput,
      caseCheck.input,
      typeSelect,
      actionSelect,
      execInput,
      execDirCheck.input,
      excludeInput,
      minDepthInput,
      maxDepthInput,
      sizeOpSelect,
      sizeValInput,
      sizeUnitSelect,
      timeTypeSelect,
      timeOpSelect,
      timeValInput,
      permInput,
      userInput,
      groupInput,
      emptyCheck.input,
      suppressCheck.input,
    ];

    for (const ctrl of controls) {
      ctrl.addEventListener('input', update);
      ctrl.addEventListener('change', update);
    }

    const handleCopy = async (text, btn, defaultLabel) => {
      try {
        await copyText(text);
        btn.textContent = 'Copied!';
        statusEl.textContent = 'Copied to clipboard.';
        statusEl.classList.remove('is-error');
        clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(() => {
          btn.textContent = defaultLabel;
          if (statusEl.textContent === 'Copied to clipboard.') {
            statusEl.textContent = '';
          }
        }, 1800);
      } catch {
        statusEl.textContent = 'Clipboard copy failed — select and copy the command manually.';
        statusEl.classList.add('is-error');
      }
    };

    copyBtn.addEventListener('click', () => {
      if (lastResult) handleCopy(lastResult.command, copyBtn, 'Copy command');
    });

    dryRunBtn.addEventListener('click', () => {
      if (lastResult) handleCopy(lastResult.dryRunCommand, dryRunBtn, 'Copy dry-run');
    });

    update();
  },
};
