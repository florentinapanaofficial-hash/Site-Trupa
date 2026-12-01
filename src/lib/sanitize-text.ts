/**
 * Transformă textul trimis de utilizatori în text sigur pentru HTML, fără DOM
 * (compatibil Cloudflare Workers). Rezultatul are același format ca DOMPurify cu
 * `ALLOWED_TAGS: []`: textul fără `<` rămâne neschimbat; altfel tagurile și
 * comentariile dispar, conținutul elementelor executabile este eliminat, iar
 * textul rămas este escapat.
 *
 * Parcurgerea este liniară, ca un input ostil să nu consume CPU în exces.
 */

const DROPPED_CONTENT_ELEMENTS = new Set([
    'audio', 'iframe', 'math', 'noembed', 'noframes', 'noscript', 'script',
    'style', 'svg', 'template', 'textarea', 'title', 'video', 'xmp',
]);

const NAMED_ENTITIES: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0',
    copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
    laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', euro: '€', deg: '°',
};

function stripMarkup(input: string): string {
    const lowerInput = input.toLowerCase();
    let output = '';
    let index = 0;

    while (index < input.length) {
        const open = input.indexOf('<', index);
        if (open === -1) {
            output += input.slice(index);
            break;
        }
        output += input.slice(index, open);

        if (input.startsWith('<!--', open)) {
            const end = input.indexOf('-->', open + 4);
            index = end === -1 ? input.length : end + 3;
            continue;
        }

        const next = input[open + 1] ?? '';
        const tag = /^<(\/?)([a-z][a-z0-9-]*)/i.exec(input.slice(open, open + 64));
        if (!tag && next !== '!' && next !== '?') {
            // `<` urmat de spațiu, cifră etc. este text obișnuit (ex: „te iubesc <3”).
            output += '<';
            index = open + 1;
            continue;
        }

        // Un tag neînchis până la final este ignorat, ca în parserul HTML.
        const close = input.indexOf('>', open);
        if (close === -1) break;
        index = close + 1;

        const tagName = tag?.[2].toLowerCase();
        if (tag && !tag[1] && tagName && DROPPED_CONTENT_ELEMENTS.has(tagName)) {
            const end = lowerInput.indexOf(`</${tagName}`, index);
            if (end === -1) break;
            const endClose = input.indexOf('>', end);
            index = endClose === -1 ? input.length : endClose + 1;
        }
    }

    return output;
}

function decodeEntities(text: string): string {
    return text.replace(/&(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]{2,6});/gi, (entity, body: string) => {
        if (body[0] !== '#') return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
        const codePoint = body[1] === 'x' || body[1] === 'X'
            ? Number.parseInt(body.slice(2), 16)
            : Number.parseInt(body.slice(1), 10);
        const isValid = codePoint > 0 && codePoint <= 0x10ffff && (codePoint < 0xd800 || codePoint > 0xdfff);
        return isValid ? String.fromCodePoint(codePoint) : entity;
    });
}

function escapeHtmlText(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\u00A0/g, '&nbsp;');
}

export function sanitizeText(input: string): string {
    // Ca DOMPurify: fără `<` nu poate exista markup, deci textul rămâne neschimbat
    // (inclusiv `&` din linkuri precum `?si=1&t=2`).
    if (!input.includes('<')) return input.trim();
    return escapeHtmlText(decodeEntities(stripMarkup(input))).trim();
}