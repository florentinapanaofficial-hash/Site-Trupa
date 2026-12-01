const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadSanitizeText() {
    const source = fs.readFileSync(path.join(__dirname, '../src/lib/sanitize-text.ts'), 'utf8');
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    });
    const context = vm.createContext({ exports: {} });
    vm.runInContext(outputText, context);
    return context.exports.sanitizeText;
}

const sanitizeText = loadSanitizeText();

describe('sanitizeText (înlocuitor DOMPurify compatibil Workers)', () => {
    test('elimină tagurile și păstrează textul, ca DOMPurify cu ALLOWED_TAGS: []', () => {
        expect(sanitizeText('  <b>Felicitări</b> <a href="https://x.test">mirilor</a>!  ')).toBe('Felicitări mirilor!');
    });

    test('elimină complet conținutul elementelor executabile și comentariile', () => {
        expect(sanitizeText('<script>alert(1)</script>Bravo<style>body{}</style><!-- ascuns -->!')).toBe('Bravo!');
        expect(sanitizeText('Salut<SCRIPT type="x">fetch("/")</SCRIPT>')).toBe('Salut');
    });

    test('lasă neschimbat textul fără markup, inclusiv linkurile cu &', () => {
        expect(sanitizeText(' https://youtu.be/abc?si=1&t=2 ')).toBe('https://youtu.be/abc?si=1&t=2');
        expect(sanitizeText('A fost "superb" & magic')).toBe('A fost "superb" & magic');
        expect(sanitizeText('&lt;script&gt;')).toBe('&lt;script&gt;');
    });

    test('când există markup, escapează textul fără să dubleze entitățile', () => {
        expect(sanitizeText('Ana & Ion <3 forever > all')).toBe('Ana &amp; Ion &lt;3 forever &gt; all');
        expect(sanitizeText('<i>Tom &amp; Jerry</i> &copy; 2026')).toBe('Tom &amp; Jerry © 2026');
        expect(sanitizeText('<b>&lt;script&gt;</b>')).toBe('&lt;script&gt;');
        expect(sanitizeText('<p>a&nbsp;b &#60;i&#x3E;</p>')).toBe('a&nbsp;b &lt;i&gt;');
    });

    test('ignoră tagurile neînchise și restul unui script neînchis', () => {
        expect(sanitizeText('Text <img src=x onerror=alert(1)')).toBe('Text');
        expect(sanitizeText('Început <script>alert(1) fără final')).toBe('Început');
    });

    test('markup-ul ostil nu lasă < sau > neescapate', () => {
        const inputs = ['<svg><g/onload=alert(1)>', '"><img src=x onerror=alert(1)>', '<<script>>x<</script>', '</textarea><script>1</script>'];
        for (const input of inputs) {
            expect(sanitizeText(input)).not.toMatch(/[<>]/);
        }
    });

    test('procesează liniar inputuri ostile mari', () => {
        const hostile = '<script'.repeat(20000) + '<a'.repeat(20000);
        const startedAt = Date.now();
        expect(sanitizeText(hostile)).not.toMatch(/[<>]/);
        expect(Date.now() - startedAt).toBeLessThan(500);
    });
});