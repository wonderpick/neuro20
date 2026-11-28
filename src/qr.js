/**
 * Zero-dependency ISO/IEC 18004 QR Code Encoder (Byte mode, ECC Level L, Versions 1..5: up to 106 UTF-8 bytes)
 * Produces an exact scannable boolean matrix (size x size) for embedding duel URLs onto PNG share cards.
 */

const VERSION_SPECS = [
    null,
    { size: 21, totalCodewords: 26, dataCodewords: 19, ecPerBlock: 7, blocks: 1, align: [] },
    { size: 25, totalCodewords: 44, dataCodewords: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
    { size: 29, totalCodewords: 70, dataCodewords: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
    { size: 33, totalCodewords: 100, dataCodewords: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
    { size: 37, totalCodewords: 134, dataCodewords: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
];

// GF(256) with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
        GF_EXP[i] = x;
        GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function rsComputeEcc(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const buf = new Uint8Array(data.length + ecCount);
    buf.set(data);
    for (let i = 0; i < data.length; i++) {
        const coef = buf[i];
        if (coef !== 0) {
            for (let j = 1; j < gen.length; j++) {
                buf[i + j] ^= gfMul(gen[j], coef);
            }
        }
    }
    return Array.from(buf.slice(data.length));
}

function computeFormatBits(ecBits, mask) {
    // ecBits for Level L = 0b01
    const data = ((ecBits & 3) << 3) | (mask & 7);
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
        if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
}

export function encodeQrMatrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text || '')));
    let ver = 1;
    while (ver < VERSION_SPECS.length && bytes.length + 2 > VERSION_SPECS[ver].dataCodewords) {
        ver++;
    }
    if (ver >= VERSION_SPECS.length) throw new Error('QR_TEXT_TOO_LONG');

    const spec = VERSION_SPECS[ver];
    const bits = [];
    const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode indicator (0100) + 8-bit length + bytes + terminator
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const maxDataBits = spec.dataCodewords * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
        dataCodewords.push(b);
    }
    const padBytes = [0xEC, 0x11];
    let pIdx = 0;
    while (dataCodewords.length < spec.dataCodewords) {
        dataCodewords.push(padBytes[pIdx++ % 2]);
    }

    const ecc = rsComputeEcc(dataCodewords, spec.ecPerBlock);
    const allCodewords = [...dataCodewords, ...ecc];
    const allBits = [];
    for (const cw of allCodewords) {
        for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
    }

    const n = spec.size;
    const mat = Array.from({ length: n }, () => new Array(n).fill(false));
    const reserved = Array.from({ length: n }, () => new Array(n).fill(false));

    const setMod = (r, c, val, isRes = true) => {
        if (r < 0 || r >= n || c < 0 || c >= n) return;
        mat[r][c] = Boolean(val);
        if (isRes) reserved[r][c] = true;
    };

    // 3 Finder patterns + separators
    const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = r0 + dr;
                const c = c0 + dc;
                if (r < 0 || r >= n || c < 0 || c >= n) continue;
                const on =
                    dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
                    (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
                setMod(r, c, on, true);
            }
        }
    };
    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment pattern (Version >= 2)
    if (spec.align.length > 0) {
        const center = spec.align[spec.align.length - 1];
        for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
                const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                setMod(center + dr, center + dc, on, true);
            }
        }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
        setMod(6, i, i % 2 === 0, true);
        setMod(i, 6, i % 2 === 0, true);
    }

    // Dark module + reserve format info strips
    setMod(n - 8, 8, true, true);
    for (let i = 0; i < 9; i++) {
        if (i !== 6) {
            reserved[8][i] = true;
            reserved[i][8] = true;
        }
    }
    for (let i = n - 8; i < n; i++) {
        reserved[8][i] = true;
        reserved[i][8] = true;
    }

    // Place data bits in standard 2-column upward/downward zigzag
    let bitIdx = 0;
    let upward = true;
    for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let step = 0; step < n; step++) {
            const r = upward ? n - 1 - step : step;
            for (let dx = 0; dx < 2; dx++) {
                const c = right - dx;
                if (!reserved[r][c]) {
                    const b = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
                    // Apply Mask 0: (r + c) % 2 === 0 (clean & universally decoded)
                    mat[r][c] = Boolean(b ^ (((r + c) & 1) === 0 ? 1 : 0));
                }
            }
        }
        upward = !upward;
    }

    // Write Format Info (EC Level L = 0b01, Mask = 0)
    const fmtBits = computeFormatBits(0b01, 0);
    for (let i = 0; i < 15; i++) {
        const bit = Boolean((fmtBits >> i) & 1);
        // Copy 1: around top-left finder
        if (i < 6) mat[i][8] = bit;
        else if (i < 8) mat[i + 1][8] = bit;
        else if (i === 8) mat[8][7] = bit;
        else mat[8][14 - i] = bit;

        // Copy 2: bottom-left + top-right
        if (i < 8) mat[8][n - 1 - i] = bit;
        else mat[n - 15 + i][8] = bit;
    }

    return { version: ver, size: n, matrix: mat };
}

export function drawQrToCanvas(ctx, text, x, y, drawSize, fg = '#09090B', bg = '#FFFFFF') {
    const { size, matrix } = encodeQrMatrix(text);
    const quiet = 2;
    const total = size + quiet * 2;
    const cell = drawSize / total;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, drawSize, drawSize);
    ctx.fillStyle = fg;
    for (let r = 0; r < size; r++) {
        const y0 = Math.round(y + (r + quiet) * cell);
        const y1 = Math.round(y + (r + quiet + 1) * cell);
        for (let c = 0; c < size; c++) {
            if (matrix[r][c]) {
                const x0 = Math.round(x + (c + quiet) * cell);
                const x1 = Math.round(x + (c + quiet + 1) * cell);
                ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
            }
        }
    }
}
