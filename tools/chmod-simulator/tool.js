const permissions = [
  { label: 'Owner', digit: 4, id: 'owner', specialBit: 4, specialLower: 's', specialUpper: 'S' },
  { label: 'Group', digit: 2, id: 'group', specialBit: 2, specialLower: 's', specialUpper: 'S' },
  { label: 'Others', digit: 1, id: 'others', specialBit: 1, specialLower: 't', specialUpper: 'T' },
];

const specialBits = [
  {
    id: 'suid',
    bit: 4,
    label: 'Setuid (4)',
    info: 'Runs an executable file with the file owner\'s privileges (4xxx; shown as s/S in owner execute).',
  },
  {
    id: 'sgid',
    bit: 2,
    label: 'Setgid (2)',
    info: 'Runs executables with the file\'s group privileges, or makes new files in a directory inherit its group (2xxx; shown as s/S in group execute).',
  },
  {
    id: 'sticky',
    bit: 1,
    label: 'Sticky bit (1)',
    info: 'Restricts file deletion or renaming inside a directory to the file owner, directory owner, or root (1xxx; shown as t/T in others execute).',
  },
];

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

function symbolicPermissions(value, permission, specialValue = 0) {
  const hasExecute = Boolean(value & 1);
  const hasSpecial = Boolean(permission && (specialValue & permission.specialBit));
  let execChar = hasExecute ? 'x' : '-';
  if (hasSpecial) {
    execChar = hasExecute ? permission.specialLower : permission.specialUpper;
  }
  return [
    value & 4 ? 'r' : '-',
    value & 2 ? 'w' : '-',
    execChar,
  ].join('');
}

function parseSymbolicPermissions(value, permission, allowSpecial = false) {
  const execAllowed = allowSpecial
    ? `x${permission.specialLower}${permission.specialUpper}-`
    : 'x-';
  const pattern = new RegExp(`^[r-][w-][${execAllowed}]$`);
  if (!pattern.test(value)) return null;

  const execChar = value[2];
  const hasExecute = execChar === 'x' || execChar === permission.specialLower;
  const hasSpecial = execChar === permission.specialLower || execChar === permission.specialUpper;

  return {
    digit: (value[0] === 'r' ? 4 : 0) + (value[1] === 'w' ? 2 : 0) + (hasExecute ? 1 : 0),
    hasSpecial,
  };
}

export default {
  title: 'Chmod Simulator',
  description: 'Convert chmod numbers to symbolic permissions and edit either format.',
  tags: ['chmod', 'permissions', 'linux', 'rwx', 'file permissions', 'octal', 'suid', 'sgid', 'setuid', 'setgid', 'sticky bit', 'special bits'],
  render(el) {
    // Unique ids: the tile can be rendered twice (overview + favorites).
    const prefix = `chmod-${Math.random().toString(36).slice(2, 8)}`;
    const form = document.createElement('div');
    form.className = 'chmod-simulator-fields';

    const octalLabel = document.createElement('label');
    octalLabel.className = 'chmod-simulator-field';
    octalLabel.htmlFor = `${prefix}-octal`;
    octalLabel.append(document.createTextNode('Octal permissions'));

    const octalInput = document.createElement('input');
    octalInput.id = `${prefix}-octal`;
    octalInput.type = 'text';
    octalInput.inputMode = 'numeric';
    octalInput.autocomplete = 'off';
    octalInput.maxLength = 3;
    octalInput.value = '777';
    octalInput.setAttribute('aria-label', 'Octal permissions');
    octalInput.setAttribute('aria-invalid', 'false');
    octalLabel.append(octalInput);
    form.append(octalLabel);

    const symbolicFields = new Map();
    const symbolicGroup = document.createElement('div');
    symbolicGroup.className = 'chmod-symbolic-fields';

    for (const permission of permissions) {
      const label = document.createElement('label');
      label.className = 'chmod-simulator-field';
      label.htmlFor = `${prefix}-${permission.id}`;
      label.append(document.createTextNode(permission.label));

      const input = document.createElement('input');
      input.id = `${prefix}-${permission.id}`;
      input.type = 'text';
      input.inputMode = 'text';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.maxLength = 3;
      input.value = 'rwx';
      input.setAttribute('aria-label', `${permission.label} permissions`);
      input.setAttribute('aria-invalid', 'false');
      label.append(input);
      symbolicGroup.append(label);
      symbolicFields.set(permission, input);
    }
    form.append(symbolicGroup);

    // Advanced settings toggle for special permission bits (SUID, SGID, Sticky)
    const advancedRow = document.createElement('div');
    advancedRow.className = 'chmod-advanced-row';
    const advancedLabel = document.createElement('label');
    advancedLabel.className = 'chmod-checkbox-option';
    const advancedCheckbox = document.createElement('input');
    advancedCheckbox.id = `${prefix}-advanced`;
    advancedCheckbox.type = 'checkbox';
    advancedCheckbox.setAttribute('aria-label', 'Advanced settings');
    advancedLabel.append(
      advancedCheckbox,
      document.createTextNode('Advanced settings'),
      createInfoIcon('Show special permission bits (Setuid, Setgid, Sticky bit) and 4-digit octal notation.'),
    );
    advancedRow.append(advancedLabel);

    const specialPanel = document.createElement('fieldset');
    specialPanel.className = 'chmod-special-bits';
    specialPanel.hidden = true;
    const specialLegend = document.createElement('legend');
    specialLegend.textContent = 'Special bits';
    specialPanel.append(specialLegend);

    const specialCheckboxes = new Map();
    for (const special of specialBits) {
      const label = document.createElement('label');
      label.className = 'chmod-checkbox-option';
      const checkbox = document.createElement('input');
      checkbox.id = `${prefix}-${special.id}`;
      checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label', special.label);
      label.append(checkbox, document.createTextNode(special.label), createInfoIcon(special.info));
      specialPanel.append(label);
      specialCheckboxes.set(special.bit, checkbox);
    }
    form.append(advancedRow, specialPanel);

    const terminalOutput = document.createElement('div');
    terminalOutput.className = 'chmod-terminal-output';
    const terminalLabel = document.createElement('span');
    terminalLabel.className = 'chmod-terminal-label';
    terminalLabel.textContent = 'Terminal output';

    const directoryLabel = document.createElement('label');
    directoryLabel.className = 'chmod-directory-option';
    const directoryCheckbox = document.createElement('input');
    directoryCheckbox.type = 'checkbox';
    directoryCheckbox.setAttribute('aria-label', 'Directory');
    directoryLabel.append(
      directoryCheckbox,
      document.createTextNode('Directory'),
      createInfoIcon('The leading d marks a directory; - marks a regular file.'),
    );

    const terminalValue = document.createElement('output');
    terminalValue.className = 'chmod-terminal-value';
    terminalValue.setAttribute('aria-label', 'Terminal output');
    terminalValue.textContent = '-rwxrwxrwx';
    terminalOutput.append(terminalLabel, directoryLabel, terminalValue);

    const status = document.createElement('p');
    status.className = 'chmod-simulator-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    const getSpecialDigit = () => {
      if (!advancedCheckbox.checked) return 0;
      let total = 0;
      for (const [bit, checkbox] of specialCheckboxes) {
        if (checkbox.checked) total += bit;
      }
      return total;
    };

    const setSpecialCheckboxes = (specialDigit) => {
      for (const [bit, checkbox] of specialCheckboxes) {
        checkbox.checked = Boolean(specialDigit & bit);
      }
    };

    const updateTerminalOutput = () => {
      const parsed = permissions.map((permission) => (
        parseSymbolicPermissions(
          symbolicFields.get(permission).value,
          permission,
          advancedCheckbox.checked,
        )
      ));
      if (parsed.includes(null)) {
        terminalValue.textContent = '';
        return;
      }

      const specialDigit = getSpecialDigit();
      const marker = directoryCheckbox.checked ? 'd' : '-';
      terminalValue.textContent = marker + parsed
        .map((entry, index) => symbolicPermissions(entry.digit, permissions[index], specialDigit))
        .join('');
    };

    const syncFromSpecialCheckboxes = () => {
      const specialDigit = getSpecialDigit();
      const parsed = permissions.map((permission) => (
        parseSymbolicPermissions(symbolicFields.get(permission).value, permission, true)
      ));
      if (parsed.includes(null)) {
        updateTerminalOutput();
        return;
      }

      for (let index = 0; index < permissions.length; index += 1) {
        const permission = permissions[index];
        symbolicFields.get(permission).value = symbolicPermissions(
          parsed[index].digit,
          permission,
          specialDigit,
        );
        symbolicFields.get(permission).setAttribute('aria-invalid', 'false');
      }

      const baseOctal = parsed.map((entry) => String(entry.digit)).join('');
      octalInput.value = advancedCheckbox.checked ? `${specialDigit}${baseOctal}` : baseOctal;
      octalInput.setAttribute('aria-invalid', 'false');
      status.textContent = '';
      updateTerminalOutput();
    };

    advancedCheckbox.addEventListener('change', () => {
      const enabled = advancedCheckbox.checked;
      specialPanel.hidden = !enabled;
      octalInput.maxLength = enabled ? 4 : 3;

      if (!enabled) {
        setSpecialCheckboxes(0);
      }

      const parsed = permissions.map((permission) => (
        parseSymbolicPermissions(symbolicFields.get(permission).value, permission, true)
      ));

      if (!parsed.includes(null)) {
        const specialDigit = getSpecialDigit();
        for (let index = 0; index < permissions.length; index += 1) {
          const permission = permissions[index];
          symbolicFields.get(permission).value = symbolicPermissions(
            parsed[index].digit,
            permission,
            specialDigit,
          );
          symbolicFields.get(permission).setAttribute('aria-invalid', 'false');
        }
        const baseOctal = parsed.map((entry) => String(entry.digit)).join('');
        octalInput.value = enabled ? `${specialDigit}${baseOctal}` : baseOctal;
        octalInput.setAttribute('aria-invalid', 'false');
        status.textContent = '';
      } else if (!enabled && octalInput.value.length > 3) {
        octalInput.value = octalInput.value.slice(-3);
      }

      updateTerminalOutput();
    });

    for (const checkbox of specialCheckboxes.values()) {
      checkbox.addEventListener('change', syncFromSpecialCheckboxes);
    }

    directoryCheckbox.addEventListener('change', updateTerminalOutput);

    octalInput.addEventListener('input', () => {
      if (octalInput.value === '') {
        octalInput.setAttribute('aria-invalid', 'false');
        status.textContent = '';
        setSpecialCheckboxes(0);
        for (const input of symbolicFields.values()) {
          input.value = '';
          input.setAttribute('aria-invalid', 'false');
        }
        updateTerminalOutput();
        return;
      }

      const pattern = advancedCheckbox.checked ? /^[0-7]{3,4}$/ : /^[0-7]{3}$/;
      if (!pattern.test(octalInput.value)) {
        octalInput.setAttribute('aria-invalid', 'true');
        status.textContent = advancedCheckbox.checked
          ? 'Enter three or four octal digits (0-7).'
          : 'Enter exactly three octal digits (0-7).';
        for (const input of symbolicFields.values()) {
          input.value = '';
          input.setAttribute('aria-invalid', 'false');
        }
        updateTerminalOutput();
        return;
      }

      const padded = octalInput.value.length === 4 ? octalInput.value : `0${octalInput.value}`;
      const specialDigit = advancedCheckbox.checked ? Number(padded[0]) : 0;
      setSpecialCheckboxes(specialDigit);

      octalInput.setAttribute('aria-invalid', 'false');
      status.textContent = '';
      for (let index = 0; index < permissions.length; index += 1) {
        const permission = permissions[index];
        symbolicFields.get(permission).value = symbolicPermissions(
          Number(padded[index + 1]),
          permission,
          specialDigit,
        );
        symbolicFields.get(permission).setAttribute('aria-invalid', 'false');
      }
      updateTerminalOutput();
    });

    for (const [permission, input] of symbolicFields) {
      input.addEventListener('input', () => {
        const allowSpecial = advancedCheckbox.checked;
        const parsed = parseSymbolicPermissions(input.value, permission, allowSpecial);
        if (parsed === null) {
          const isEmpty = input.value === '';
          input.setAttribute('aria-invalid', isEmpty ? 'false' : 'true');
          octalInput.value = '';
          octalInput.setAttribute('aria-invalid', 'false');
          status.textContent = isEmpty
            ? ''
            : allowSpecial
              ? `Allowed characters: r, w, x, ${permission.specialLower}/${permission.specialUpper} (special), or -.`
              : 'Allowed characters: r (read), w (write), x (execute), or - (no permission).';
          updateTerminalOutput();
          return;
        }

        input.setAttribute('aria-invalid', 'false');
        if (allowSpecial) {
          specialCheckboxes.get(permission.specialBit).checked = parsed.hasSpecial;
        }

        const octalDigits = permissions.map((entry) => {
          if (entry === permission) return String(parsed.digit);
          const result = parseSymbolicPermissions(symbolicFields.get(entry).value, entry, allowSpecial);
          return result === null ? null : String(result.digit);
        });

        if (octalDigits.includes(null)) {
          octalInput.value = '';
          status.textContent = 'Complete each permission field before updating the octal value.';
          updateTerminalOutput();
          return;
        }

        const baseOctal = octalDigits.join('');
        octalInput.value = allowSpecial ? `${getSpecialDigit()}${baseOctal}` : baseOctal;
        octalInput.setAttribute('aria-invalid', 'false');
        status.textContent = '';
        updateTerminalOutput();
      });
    }

    el.append(form, terminalOutput, status);
  },
};
