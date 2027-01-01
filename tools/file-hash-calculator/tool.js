const md5Shifts = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const md5Constants = Array.from({ length: 64 }, (_, index) =>
  Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000));

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function md5(bytes) {
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const message = new Uint8Array(paddedLength);
  message.set(bytes);
  message[bytes.length] = 0x80;

  let bitLength = BigInt(bytes.length) * 8n;
  for (let index = 0; index < 8; index += 1) {
    message[paddedLength - 8 + index] = Number(bitLength & 0xffn);
    bitLength >>= 8n;
  }

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  const words = new Uint32Array(16);

  for (let offset = 0; offset < message.length; offset += 64) {
    for (let index = 0; index < 16; index += 1) {
      const start = offset + index * 4;
      words[index] = message[start]
        | (message[start + 1] << 8)
        | (message[start + 2] << 16)
        | (message[start + 3] << 24);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let index = 0; index < 64; index += 1) {
      let value;
      let wordIndex;
      if (index < 16) {
        value = (b & c) | (~b & d);
        wordIndex = index;
      } else if (index < 32) {
        value = (d & b) | (~d & c);
        wordIndex = (5 * index + 1) % 16;
      } else if (index < 48) {
        value = b ^ c ^ d;
        wordIndex = (3 * index + 5) % 16;
      } else {
        value = c ^ (b | ~d);
        wordIndex = (7 * index) % 16;
      }

      const sum = (a + value + md5Constants[index] + words[wordIndex]) >>> 0;
      const shift = md5Shifts[index];
      const rotated = (sum << shift) | (sum >>> (32 - shift));
      [a, b, c, d] = [d, (b + rotated) >>> 0, b, c];
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const digest = new Uint8Array(16);
  [a0, b0, c0, d0].forEach((word, wordIndex) => {
    for (let byteIndex = 0; byteIndex < 4; byteIndex += 1) {
      digest[wordIndex * 4 + byteIndex] = (word >>> (byteIndex * 8)) & 0xff;
    }
  });
  return digest;
}

export default {
  title: 'File Hash Calculator',
  description: 'Calculate common file checksums from text.',
  tags: ['file', 'hash', 'checksum', 'md5', 'sha-1', 'sha-256', 'sha-512', 'verify'],
  render(el) {
    const form = document.createElement('form');
    form.className = 'file-hash-form';

    const algorithmLabel = document.createElement('label');
    algorithmLabel.className = 'file-hash-field';
    algorithmLabel.textContent = 'Algorithm';

    const algorithm = document.createElement('select');
    algorithm.setAttribute('aria-label', 'Hash algorithm');
    for (const [value, label] of [
      ['SHA-256', 'SHA-256'],
      ['SHA-512', 'SHA-512'],
      ['MD5', 'MD5 (legacy)'],
      ['SHA-1', 'SHA-1 (legacy)'],
    ]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      algorithm.append(option);
    }
    algorithm.value = 'SHA-256';
    algorithmLabel.append(algorithm);
    form.append(algorithmLabel);

    const inputLabel = document.createElement('label');
    inputLabel.className = 'file-hash-field';
    inputLabel.append(document.createTextNode('Text or file contents'));
    const input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Text to hash');
    inputLabel.append(input);
    form.append(inputLabel);

    const help = document.createElement('p');
    help.className = 'file-hash-help';
    form.append(help);
    const calculate = document.createElement('button');
    calculate.type = 'submit';
    calculate.className = 'button file-hash-action';
    calculate.textContent = 'Calculate hash';
    form.append(calculate);

    const result = document.createElement('section');
    result.className = 'file-hash-result';
    result.setAttribute('aria-label', 'Hash result');
    result.hidden = true;
    const resultHeader = document.createElement('div');
    resultHeader.className = 'file-hash-result-header';
    const resultAlgorithm = document.createElement('strong');
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'button button--secondary file-hash-copy';
    copyButton.textContent = 'Copy hash';
    copyButton.disabled = true;
    resultHeader.append(resultAlgorithm, copyButton);

    const resultValue = document.createElement('code');
    resultValue.className = 'file-hash-value';
    resultValue.setAttribute('aria-live', 'polite');
    result.append(resultHeader, resultValue);

    const status = document.createElement('p');
    status.className = 'file-hash-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    const setStatus = (message, state = '') => {
      status.textContent = message;
      if (state) status.dataset.state = state;
      else delete status.dataset.state;
    };

    algorithm.addEventListener('change', () => {
      help.textContent = algorithm.value === 'MD5'
        ? 'MD5 is included for legacy compatibility only; do not use it for security.'
        : algorithm.value === 'SHA-1'
          ? 'SHA-1 is included for legacy compatibility only; do not use it for security.'
          : 'Calculate the text checksum locally. SHA-256 is the usual default for new checksums.';
      result.hidden = true;
      resultValue.textContent = '';
      copyButton.disabled = true;
      setStatus('');
    });

    copyButton.addEventListener('click', async () => {
      try {
        if (!globalThis.navigator?.clipboard?.writeText) {
          throw new Error('Clipboard access is unavailable in this browser.');
        }
        await globalThis.navigator.clipboard.writeText(resultValue.textContent);
        setStatus('Hash copied.', 'success');
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setStatus(`Could not copy hash: ${message}`, 'error');
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      setStatus('');
      result.hidden = true;
      resultValue.textContent = '';
      copyButton.disabled = true;
      if (algorithm.value !== 'MD5' && !globalThis.crypto?.subtle) {
        setStatus('Web Crypto is unavailable. Open this page over HTTPS or localhost.', 'error');
        return;
      }

      calculate.disabled = true;
      setStatus('Calculating…', 'working');
      try {
        const data = new TextEncoder().encode(input.value);
        const digest = algorithm.value === 'MD5'
          ? md5(data)
          : await globalThis.crypto.subtle.digest(algorithm.value, data);
        resultValue.textContent = toHex(digest);
        resultAlgorithm.textContent = algorithm.value;
        setStatus('');
        result.hidden = false;
        copyButton.disabled = false;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setStatus(`Hash calculation failed: ${message}`, 'error');
      } finally {
        calculate.disabled = false;
      }
    });

    help.textContent = 'Calculate the text checksum locally. SHA-256 is the usual default for new checksums.';
    el.append(form, status, result);
  },
};
