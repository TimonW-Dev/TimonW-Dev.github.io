function parseIPv4(address) {
  const octets = address.split('.');
  if (octets.length !== 4 || !octets.every(octet => /^\d{1,3}$/.test(octet))) return null;

  const values = octets.map(Number);
  if (values.some(value => value > 255)) return null;
  return values.reduce((result, value) => (result * 256 + value) >>> 0, 0);
}

function formatIPv4(address) {
  return [
    (address >>> 24) & 255,
    (address >>> 16) & 255,
    (address >>> 8) & 255,
    address & 255,
  ].join('.');
}

function maskForPrefix(prefix) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

function prefixFromMask(mask) {
  const inverse = (~mask) >>> 0;
  if ((inverse & (inverse + 1)) !== 0) return null;
  return mask.toString(2).replaceAll('0', '').length;
}

function makeSubnet(address, prefix, lookupOnly = false) {
  const mask = maskForPrefix(prefix);
  const network = address === null ? null : (address & mask) >>> 0;
  const broadcast = network === null ? null : (network | (~mask >>> 0)) >>> 0;
  const totalAddresses = 2 ** (32 - prefix);
  const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : totalAddresses - 2;

  return {
    address,
    prefix,
    mask,
    network,
    broadcast,
    totalAddresses,
    usableHosts,
    firstHost: network === null ? null : prefix <= 30 ? network + 1 : network,
    lastHost: broadcast === null ? null : prefix <= 30 ? broadcast - 1 : broadcast,
    lookupOnly,
  };
}

function parseSubnet(value) {
  const input = value.trim();
  const prefixOnly = /^\/?(\d{1,2})$/.exec(input);
  if (prefixOnly) {
    const prefix = Number(prefixOnly[1]);
    if (prefix > 32) return { error: 'The CIDR prefix must be between 0 and 32.' };
    return makeSubnet(null, prefix, true);
  }

  const maskOnly = /^\/?((?:\d{1,3}\.){3}\d{1,3})$/.exec(input);
  if (maskOnly) {
    const mask = parseIPv4(maskOnly[1]);
    if (mask === null) return { error: 'Enter a valid subnet mask with four octets from 0 to 255.' };
    const prefix = prefixFromMask(mask);
    if (prefix !== null) return makeSubnet(null, prefix, true);
    if (input.startsWith('/') || (mask >>> 24) === 255) {
      return { error: 'The subnet mask must contain contiguous 1 bits, e.g. 255.255.255.0.' };
    }
  }

  const match = /^(\S+?)(?:\/(\d{1,2}|(?:\d{1,3}\.){3}\d{1,3})|\s+((?:\d{1,3}\.){3}\d{1,3}))?$/.exec(input);
  if (!match) return { error: 'Enter an IPv4 address, optionally followed by /prefix or a subnet mask.' };

  const address = parseIPv4(match[1]);
  if (address === null) return { error: 'Enter a valid IPv4 address with four octets from 0 to 255.' };

  let prefix = addressClass(address).defaultPrefix ?? 32;
  const maskInput = match[2] ?? match[3];
  if (maskInput !== undefined) {
    if (/^\d{1,2}$/.test(maskInput)) {
      prefix = Number(maskInput);
      if (prefix > 32) return { error: 'The CIDR prefix must be between 0 and 32.' };
    } else {
      const mask = parseIPv4(maskInput);
      if (mask === null) return { error: 'Enter a valid subnet mask with four octets from 0 to 255.' };
      prefix = prefixFromMask(mask);
      if (prefix === null) return { error: 'The subnet mask must contain contiguous 1 bits, e.g. 255.255.255.0.' };
    }
  }

  return makeSubnet(address, prefix);
}

function addressClass(address) {
  const firstOctet = address >>> 24;
  const secondOctet = (address >>> 16) & 255;
  if (firstOctet < 128) {
    return { name: 'Class A', defaultPrefix: 8, classfulPrefix: 8, parentPrefix: 8 };
  }
  if (firstOctet < 192) {
    const isPrivateRange = firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31;
    return {
      name: 'Class B',
      defaultPrefix: isPrivateRange ? 12 : 16,
      classfulPrefix: 16,
      parentPrefix: isPrivateRange ? 12 : 16,
      privateRange: isPrivateRange ? '172.16.0.0/12' : null,
    };
  }
  if (firstOctet < 224) {
    const isPrivateRange = firstOctet === 192 && secondOctet === 168;
    return {
      name: 'Class C',
      defaultPrefix: 24,
      classfulPrefix: 24,
      parentPrefix: isPrivateRange ? 16 : 24,
      privateRange: isPrivateRange ? '192.168.0.0/16' : null,
    };
  }
  if (firstOctet < 240) {
    return { name: 'Class D', defaultPrefix: null, classfulPrefix: null, parentPrefix: null };
  }
  return { name: 'Class E', defaultPrefix: null, classfulPrefix: null, parentPrefix: null };
}

function addressScope(address) {
  const inRange = (start, prefix) => {
    const mask = maskForPrefix(prefix);
    return (address & mask) >>> 0 === (start & mask) >>> 0;
  };

  if (address === 0) return 'Unspecified';
  if (inRange(0x0a000000, 8) || inRange(0xac100000, 12) || inRange(0xc0a80000, 16)) {
    return 'Private';
  }
  if (inRange(0x7f000000, 8)) return 'Loopback';
  if (inRange(0xa9fe0000, 16)) return 'Link-local';
  if (inRange(0x64400000, 10)) return 'Shared address space';
  if (inRange(0xe0000000, 4)) return 'Multicast';
  if (inRange(0xf0000000, 4)) return 'Reserved';
  if (inRange(0xc0000200, 24) || inRange(0xc6336400, 24) || inRange(0xcb007100, 24)) {
    return 'Documentation';
  }
  if (inRange(0xc6120000, 15)) return 'Benchmarking';
  return 'Unicast';
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function addResult(results, label, value) {
  const row = makeElement('div', 'subnet-calculator-result');
  row.append(makeElement('dt', '', label), makeElement('dd', '', value));
  results.append(row);
}

function renderCalculator(el, fullPage) {
  const form = makeElement('form', 'subnet-calculator-form');
  const label = makeElement('label', '', 'IPv4 address, CIDR prefix or subnet mask');
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = '/24, 255.255.255.0 or 192.168.1.10/24';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-invalid', 'false');
  label.append(input);
  const submit = makeElement('button', 'button', 'Calculate');
  submit.type = 'submit';
  form.append(label, submit);

  const status = makeElement('p', 'subnet-calculator-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const results = makeElement('dl', 'subnet-calculator-results');
  const detailsLink = makeElement('a', 'subnet-calculator-details-link', 'View subnet details');
  detailsLink.href = 'tool.html?name=subnet-calculator';
  detailsLink.hidden = fullPage;

  const binary = fullPage ? makeElement('section', 'subnet-calculator-binary') : null;
  const binaryResults = fullPage ? makeElement('dl', 'subnet-calculator-binary-results') : null;
  if (binary) {
    binary.append(makeElement('h2', '', 'Binary representation'));
    binary.append(binaryResults);
    binary.hidden = true;
  }

  const subnetList = fullPage ? makeElement('section', 'subnet-calculator-subnets') : null;
  let parentForm = null;
  let parentInput = null;
  let parentStatus = null;
  let subnetSummary = null;
  let pageControls = null;
  let subnetTableBody = null;

  if (subnetList) {
    subnetList.append(makeElement('h2', '', 'Subnet breakdown'));
    const classNote = makeElement(
      'p',
      'subnet-calculator-class-note',
      'IPv4 classes and their default masks are legacy conventions; CIDR controls the actual subnet calculation.'
    );
    parentForm = makeElement('form', 'subnet-calculator-parent-form');
    const parentLabel = makeElement('label', '', 'Parent network / supernet');
    parentInput = document.createElement('input');
    parentInput.type = 'text';
    parentInput.placeholder = '192.168.0.0/16';
    parentInput.autocomplete = 'off';
    parentInput.spellcheck = false;
    parentInput.setAttribute('aria-invalid', 'false');
    parentLabel.append(parentInput);
    const splitButton = makeElement('button', 'button', 'Calculate subnet count');
    splitButton.type = 'submit';
    parentForm.append(parentLabel, splitButton);

    parentStatus = makeElement('p', 'subnet-calculator-parent-status');
    parentStatus.setAttribute('role', 'status');
    parentStatus.setAttribute('aria-live', 'polite');
    subnetSummary = makeElement('div', 'subnet-calculator-subnet-summary');
    pageControls = makeElement('div', 'subnet-calculator-pagination');

    const tableWrap = makeElement('div', 'subnet-calculator-table-wrap');
    const subnetTable = document.createElement('table');
    subnetTable.className = 'subnet-calculator-table';
    const caption = makeElement('caption', '', 'Subnet ranges in the parent network');
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const heading of ['Subnet address', 'Network ID', 'Broadcast address']) {
      const cell = makeElement('th', '', heading);
      cell.scope = 'col';
      headerRow.append(cell);
    }
    thead.append(headerRow);
    subnetTableBody = document.createElement('tbody');
    subnetTable.append(caption, thead, subnetTableBody);
    tableWrap.append(subnetTable);
    subnetList.append(classNote, parentForm, parentStatus, subnetSummary, pageControls, tableWrap);
    subnetList.hidden = true;
  }

  let currentSubnet = null;
  let currentClass = null;
  let siblingRanges = null;
  let currentPage = 1;
  let pageSize = 256;

  function updateDetailsLink() {
    detailsLink.href = `tool.html?name=subnet-calculator&network=${encodeURIComponent(input.value.trim())}`;
  }

  function clearSubnetList() {
    siblingRanges = null;
    if (!subnetList) return;
    subnetSummary.textContent = '';
    pageControls.replaceChildren();
    subnetTableBody.replaceChildren();
    parentStatus.textContent = '';
    parentStatus.removeAttribute('data-state');
    parentInput.setAttribute('aria-invalid', 'false');
  }

  function renderBinaryRow(labelText, address) {
    const row = makeElement('div', 'subnet-calculator-binary-result');
    const label = makeElement('dt', '', labelText);
    const value = makeElement('dd', 'subnet-calculator-binary-value');
    const octets = [
      (address >>> 24) & 255,
      (address >>> 16) & 255,
      (address >>> 8) & 255,
      address & 255,
    ];
    octets.forEach((octet, index) => {
      if (index > 0) value.append(makeElement('span', 'subnet-calculator-binary-separator', '.'));
      value.append(makeElement('span', 'subnet-calculator-binary-octet', octet.toString(2).padStart(8, '0')));
    });
    row.append(label, value);
    binaryResults.append(row);
  }

  function renderSubnetPage() {
    if (!subnetList || !siblingRanges) return;

    const { parentNetwork, parentPrefix, count, subnetSize, childPrefix, hostOffset, selectedIndex } = siblingRanges;
    const pageCount = Math.ceil(count / pageSize);
    currentPage = Math.min(Math.max(currentPage, 1), pageCount);
    const start = (currentPage - 1) * pageSize;
    const end = Math.min(start + pageSize, count);
    const networkNoun = count === 1 ? 'network fits' : 'networks fit';
    subnetSummary.replaceChildren(
      makeElement(
        'span',
        'subnet-calculator-subnet-count',
        `${count.toLocaleString('en-US')} /${childPrefix} ${networkNoun} within ${formatIPv4(parentNetwork)}/${parentPrefix}.`
      )
    );
    if (selectedIndex !== null) {
      subnetSummary.append(makeElement('span', 'subnet-calculator-current-legend', 'Current subnet highlighted'));
    }

    pageControls.replaceChildren();
    if (pageCount > 1) {
      const navigation = makeElement('nav', 'subnet-calculator-page-navigation');
      navigation.setAttribute('aria-label', 'Subnet range pages');
      const previous = makeElement('button', 'button button--secondary', 'Previous');
      previous.type = 'button';
      previous.disabled = currentPage === 1;
      previous.addEventListener('click', () => {
        currentPage -= 1;
        renderSubnetPage();
      });

      const pageIndicator = makeElement(
        'span',
        'subnet-calculator-page-indicator',
        `Page ${currentPage.toLocaleString('en-US')} of ${pageCount.toLocaleString('en-US')}`
      );
      const next = makeElement('button', 'button button--secondary', 'Next');
      next.type = 'button';
      next.disabled = currentPage === pageCount;
      next.addEventListener('click', () => {
        currentPage += 1;
        renderSubnetPage();
      });
      navigation.append(previous, pageIndicator, next);

      const pageJump = makeElement('div', 'subnet-calculator-page-jump');
      const pageLabel = makeElement('label', '', 'Go to page');
      const pageInput = document.createElement('input');
      pageInput.type = 'number';
      pageInput.min = '1';
      pageInput.max = String(pageCount);
      pageInput.value = String(currentPage);
      pageInput.setAttribute('aria-label', `Page number, from 1 to ${pageCount.toLocaleString('en-US')}`);
      const go = makeElement('button', 'button button--secondary', 'Go');
      go.type = 'button';
      const pageError = makeElement('span', 'subnet-calculator-page-error');
      pageError.setAttribute('role', 'status');
      pageError.setAttribute('aria-live', 'polite');
      go.addEventListener('click', () => {
        const requestedPage = Number(pageInput.value);
        if (!Number.isInteger(requestedPage) || requestedPage < 1 || requestedPage > pageCount) {
          pageInput.setAttribute('aria-invalid', 'true');
          pageError.textContent = `Enter a whole page number from 1 to ${pageCount.toLocaleString('en-US')}.`;
          return;
        }
        currentPage = requestedPage;
        renderSubnetPage();
      });
      pageInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          go.click();
        }
      });
      pageLabel.append(pageInput);
      pageJump.append(pageLabel, go);

      const sizeLabel = makeElement('label', '', 'Rows per page');
      const sizeSelect = document.createElement('select');
      sizeSelect.setAttribute('aria-label', 'Rows per page');
      for (const size of [25, 100, 256]) {
        const option = makeElement('option', '', String(size));
        option.value = String(size);
        option.selected = pageSize === size;
        sizeSelect.append(option);
      }
      sizeSelect.addEventListener('change', () => {
        pageSize = Number(sizeSelect.value);
        currentPage = selectedIndex === null ? 1 : Math.floor(selectedIndex / pageSize) + 1;
        renderSubnetPage();
      });
      sizeLabel.append(sizeSelect);

      pageControls.append(navigation, pageJump, sizeLabel, pageError);
    }

    subnetTableBody.replaceChildren();
    for (let index = start; index < end; index += 1) {
      const network = parentNetwork + index * subnetSize;
      const broadcast = network + subnetSize - 1;
      const row = document.createElement('tr');
      if (selectedIndex !== null && index === selectedIndex) {
        row.className = 'current-subnet';
        row.setAttribute('aria-current', 'true');
      }
      row.append(
        makeElement('td', 'subnet-calculator-address', `${formatIPv4(network + hostOffset)}/${childPrefix}`),
        makeElement('td', 'subnet-calculator-address', formatIPv4(network)),
        makeElement('td', 'subnet-calculator-address', formatIPv4(broadcast))
      );
      subnetTableBody.append(row);
    }
  }

  function calculateSiblingRanges() {
    if (!currentSubnet || !parentInput || !parentStatus) return;
    const parent = parseSubnet(parentInput.value);
    clearSubnetList();

    if (parent.error || parent.lookupOnly || parent.network === null) {
      parentInput.setAttribute('aria-invalid', 'true');
      parentStatus.textContent = parent.error ?? 'Enter a parent IPv4 network with a CIDR prefix or subnet mask.';
      parentStatus.dataset.state = 'invalid';
      return;
    }

    const childPrefix = Math.max(currentSubnet.prefix, currentClass.defaultPrefix ?? currentSubnet.prefix);
    if (parent.prefix > childPrefix) {
      parentInput.setAttribute('aria-invalid', 'true');
      parentStatus.textContent = `The parent prefix must be /${childPrefix} or shorter to contain /${childPrefix} subnets.`;
      parentStatus.dataset.state = 'invalid';
      return;
    }

    const parentMask = maskForPrefix(parent.prefix);
    const containsNetwork = (currentSubnet.network & parentMask) >>> 0 === parent.network;
    const containsBroadcast = (currentSubnet.broadcast & parentMask) >>> 0 === parent.network;
    if (!containsNetwork || !containsBroadcast) {
      parentInput.setAttribute('aria-invalid', 'true');
      parentStatus.textContent = 'The parent network must contain the selected network.';
      parentStatus.dataset.state = 'invalid';
      return;
    }

    const subnetSize = 2 ** (32 - childPrefix);
    const selectedIndex = Math.floor((currentSubnet.address - parent.network) / subnetSize);
    const hostOffset = currentSubnet.prefix === childPrefix
      ? currentSubnet.address - currentSubnet.network
      : childPrefix <= 30 ? 1 : 0;
    siblingRanges = {
      parentNetwork: parent.network,
      parentPrefix: parent.prefix,
      childPrefix,
      count: 2 ** (childPrefix - parent.prefix),
      subnetSize,
      hostOffset,
      selectedIndex,
    };
    currentPage = selectedIndex === null ? 1 : Math.floor(selectedIndex / pageSize) + 1;
    parentInput.setAttribute('aria-invalid', 'false');
    parentStatus.textContent = 'Parent network accepted.';
    parentStatus.removeAttribute('data-state');
    renderSubnetPage();
  }

  function calculate(value = input.value) {
    const subnet = parseSubnet(value);
    results.replaceChildren();
    if (binaryResults) binaryResults.replaceChildren();
    clearSubnetList();

    if (subnet.error) {
      currentSubnet = null;
      currentClass = null;
      input.setAttribute('aria-invalid', 'true');
      status.textContent = subnet.error;
      status.dataset.state = 'invalid';
      detailsLink.hidden = true;
      if (binary) binary.hidden = true;
      if (subnetList) subnetList.hidden = true;
      return;
    }

    currentSubnet = subnet;
    input.setAttribute('aria-invalid', 'false');
    status.textContent = subnet.prefix <= 30
      ? 'Total addresses includes the network ID and broadcast address; usable hosts excludes both.'
      : subnet.prefix === 31
        ? 'Both addresses in a /31 are usable on point-to-point links.'
        : 'A /32 contains one address, which is treated as a single host.';
    status.removeAttribute('data-state');
    if (subnet.lookupOnly) {
      status.textContent = 'Prefix and subnet mask matched. Total addresses include network and broadcast addresses; usable hosts excludes them, except for /31 and /32.';
      addResult(results, 'Subnet mask', formatIPv4(subnet.mask));
      addResult(results, 'CIDR prefix', `/${subnet.prefix}`);
      addResult(results, 'Total addresses', subnet.totalAddresses.toLocaleString('en-US'));
      addResult(results, 'Usable hosts', subnet.usableHosts.toLocaleString('en-US'));
      detailsLink.hidden = true;
      if (binary) binary.hidden = true;
      if (subnetList) subnetList.hidden = true;
      return;
    }

    currentClass = addressClass(subnet.address);
    detailsLink.hidden = fullPage;
    if (binary) binary.hidden = false;
    if (subnetList) subnetList.hidden = false;

    const classDefault = currentClass.defaultPrefix === null
      ? currentClass.name
      : `${currentClass.name} /${currentClass.defaultPrefix}`;
    const classfulMask = currentClass.classfulPrefix === null
      ? 'Not applicable'
      : `${formatIPv4(maskForPrefix(currentClass.classfulPrefix))} (/${currentClass.classfulPrefix})`;
    const classfulNetwork = currentClass.classfulPrefix === null
      ? 'Not applicable'
      : `${formatIPv4((subnet.address & maskForPrefix(currentClass.classfulPrefix)) >>> 0)}/${currentClass.classfulPrefix}`;
    const defaultParentPrefix = currentClass.parentPrefix ?? subnet.prefix;
    const defaultParentNetwork = (subnet.address & maskForPrefix(defaultParentPrefix)) >>> 0;
    const defaultParentRange = `${formatIPv4(defaultParentNetwork)}/${defaultParentPrefix}`;
    const values = [
      ['Network ID', formatIPv4(subnet.network)],
      ['Subnet mask', formatIPv4(subnet.mask)],
      ['CIDR prefix', `/${subnet.prefix}`],
      ['Wildcard mask', formatIPv4(~subnet.mask >>> 0)],
      ['Broadcast address', formatIPv4(subnet.broadcast)],
      ['First host', formatIPv4(subnet.firstHost)],
      ['Last host', formatIPv4(subnet.lastHost)],
      ['Total addresses', subnet.totalAddresses.toLocaleString('en-US')],
      ['Usable hosts', subnet.usableHosts.toLocaleString('en-US')],
      ['Input address scope', addressScope(subnet.address)],
      ['IP class / default', classDefault],
      ['Classful default mask', classfulMask],
      ['Classful network', classfulNetwork],
      ['Default parent range', defaultParentRange],
    ];
    for (const [labelText, valueText] of values) {
      if (!fullPage && !['Network ID', 'Subnet mask', 'Broadcast address', 'Total addresses', 'Usable hosts', 'IP class / default'].includes(labelText)) continue;
      addResult(results, labelText, valueText);
    }

    if (binaryResults) {
      renderBinaryRow('Address', subnet.address);
      renderBinaryRow('Network ID', subnet.network);
      renderBinaryRow('Subnet mask', subnet.mask);
      renderBinaryRow('Broadcast address', subnet.broadcast);
    }

    if (subnetList) {
      const classfulPrefix = currentClass.classfulPrefix;
      const parentPrefix = currentClass.parentPrefix === null ? subnet.prefix : Math.min(subnet.prefix, currentClass.parentPrefix);
      const parentMask = maskForPrefix(parentPrefix);
      const parentNetwork = (subnet.address & parentMask) >>> 0;
      parentInput.value = `${formatIPv4(parentNetwork)}/${parentPrefix}`;
      const classDefaultText = classfulPrefix === null
        ? `${currentClass.name} has no classful unicast default mask.`
        : `${currentClass.name}: classful default /${classfulPrefix} (${formatIPv4(maskForPrefix(classfulPrefix))}).`;
      const privateRangeText = currentClass.privateRange
        ? ` Private range ${currentClass.privateRange} is used for the parent default.`
        : '';
      subnetList.querySelector('.subnet-calculator-class-note').textContent =
        `${classDefaultText}${privateRangeText} CIDR /${subnet.prefix} is used for the selected subnet. Enter a wider parent network below to list more /${Math.max(subnet.prefix, currentClass.defaultPrefix ?? subnet.prefix)} networks.`;
      calculateSiblingRanges();
    }
    updateDetailsLink();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    calculate();
  });
  input.addEventListener('input', updateDetailsLink);
  if (parentForm) {
    parentForm.addEventListener('submit', event => {
      event.preventDefault();
      calculateSiblingRanges();
    });
  }
  el.append(form, status, results, detailsLink);
  if (binary) el.append(binary, subnetList);

  if (fullPage) {
    const initialNetwork = new URLSearchParams(location.search).get('network');
    if (initialNetwork) {
      input.value = initialNetwork;
      calculate(initialNetwork);
    }
  }
}

export default {
  title: 'IPv4 Subnet Calculator',
  description: 'Calculate IPv4 network details, class defaults and subnet counts locally.',
  tags: ['ipv4', 'ip', 'subnet', 'cidr', 'netmask', 'subnet mask', 'broadcast', 'wildcard', 'network calculator', 'subnet ranges', 'class a', 'class b', 'class c'],
  render(el) {
    renderCalculator(el, Boolean(el.closest('.tool-page-body')));
  },
};
