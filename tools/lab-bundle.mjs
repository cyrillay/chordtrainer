// Packs /lab/ into one HTML file that opens from disk (Web MIDI works there in
// Chrome). Usage: node tools/lab-bundle.mjs out.html
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../lab/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8');
const order = ['util', 'band', 'sound', 'input', 'burger', 'pianissimo', 'sail', 'duel', 'garden', 'main'];
const js = order.map((name) => {
  const names = [];
  const src = read(`js/${name}.js`)
    .replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js';$/gm, (_, what, from) => `const {${what}} = M.${from};`)
    .replace(/^export (const|function|class) (\w+)(.*)$/gm, (_, kind, first, rest) => {
      names.push(first); if (kind === 'const' && first === 'W') names.push('H', 'TAU');
      return `${kind} ${first}${rest}`;
    });
  return `// ${name}.js\nM.${name} = (() => {\n${src}\nreturn { ${names.join(', ')} };\n})();`;
}).join('\n\n');
writeFileSync(process.argv[2], read('index.html')
  .replace('<link rel="stylesheet" href="lab.css">', () => `<style>\n${read('lab.css')}</style>`)
  .replace('<script type="module" src="js/main.js"></script>', () => `<script>\n{\nconst M = {};\n${js}\n}\n</script>`));
