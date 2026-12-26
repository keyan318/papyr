/** Colours code the way an editor does. It only looks at words and marks, which is plenty for reading. */
import type { Drawn } from './trackers';

/** What a piece of code is: a keyword, a name, some text, a number, a remark, or anything else. */
type Kind = 'k' | 'n' | 's' | 'v' | 'c' | '';

const words = (list: string) => new Set(list.split(' '));
const C_LIKE = 'if else for while do switch case default break continue return new try catch finally throw class interface enum extends implements import package public private protected static const void int long float double char short byte this super';
const JS = 'if else for while do switch case default break continue return new try catch finally throw class extends import export from const let var function async await yield typeof instanceof in of delete void this super static get set';
const KEYWORDS: Record<string, Set<string>> = {
  python: words('import from as def class return if elif else for while break continue pass try except finally raise with lambda yield global nonlocal assert del in is not and or async await match case'),
  javascript: words(JS),
  typescript: words(`${JS} type interface enum implements public private protected readonly as satisfies keyof namespace declare abstract`),
  java: words(`${C_LIKE} final abstract boolean instanceof synchronized throws var record`),
  c: words(`${C_LIKE} struct union typedef unsigned signed sizeof extern goto #include #define #ifdef #ifndef #endif #if`),
  cpp: words(`${C_LIKE} struct union typedef unsigned signed sizeof namespace using template typename auto bool virtual override constexpr delete operator friend #include #define #ifdef #ifndef #endif #if`),
  csharp: words(`${C_LIKE} using namespace struct bool string var foreach in out ref async await override virtual abstract sealed readonly get set is as where select`),
  go: words('package import func return if else for range switch case default break continue go defer select chan map struct interface type var const fallthrough'),
  rust: words('fn let mut const struct enum impl trait pub use mod crate self Self super match if else for while loop in return break continue move ref where async await dyn unsafe as type static'),
  swift: words('import func let var class struct enum protocol extension if else guard for in while repeat switch case default break continue return throw throws try catch do async await self Self super init static private public some where'),
  kotlin: words('import package fun val var class object interface data sealed enum if else when for in while do return break continue try catch finally throw is as override private public internal companion suspend this super'),
  php: words('function class interface extends implements public private protected static const new return if elseif else for foreach as while do switch case default break continue try catch finally throw echo use namespace require include fn match'),
  ruby: words('def end class module if elsif else unless case when while until for in do begin rescue ensure return yield break next self super require require_relative attr_accessor attr_reader then and or not puts'),
  sql: words('select from where insert into values update set delete create table alter drop join left right inner outer full on group by order having limit offset as and or not in is like between union all distinct primary key foreign references index view with case when then else end asc desc exists default unique'),
  shell: words('if then else elif fi for in do done while until case esac function return exit export local source echo cd sudo set unset'),
  css: words('@media @import @keyframes @supports @container @layer @font-face !important'),
  json: words(''),
  html: words(''),
};
const CONSTANTS = words('True False None true false null nil undefined NaN Infinity NULL self this');

const REMARKS: Record<string, string> = {
  python: '#[^\\n]*',
  ruby: '#[^\\n]*',
  shell: '#[^\\n]*',
  sql: '--[^\\n]*|/\\*[\\s\\S]*?(?:\\*/|$)',
  css: '/\\*[\\s\\S]*?(?:\\*/|$)',
  html: '<!--[\\s\\S]*?(?:-->|$)',
  php: '(?://|#)[^\\n]*|/\\*[\\s\\S]*?(?:\\*/|$)',
};
const STRINGS = `"""[\\s\\S]*?(?:"""|$)|'''[\\s\\S]*?(?:'''|$)|"(?:\\\\[\\s\\S]|[^"\\\\\\n])*"?|'(?:\\\\[\\s\\S]|[^'\\\\\\n])*'?|\`(?:\\\\[\\s\\S]|[^\`\\\\])*\`?`;

/** The code in pieces. Put back together, they're exactly what was given. */
export function pieces(code: string, language: string): [Kind, string][] {
  if (language === 'text' || !Object.hasOwn(KEYWORDS, language)) return code ? [['', code]] : [];
  const known = KEYWORDS[language];
  const markup = language === 'html';
  const strings = markup ? `"[^"]*"?` : STRINGS;
  const shape = new RegExp(`(${REMARKS[language] ?? '//[^\\n]*|/\\*[\\s\\S]*?(?:\\*/|$)'})|(${strings})|(#[0-9a-fA-F]{3,8}\\b|\\b\\d[\\w.]*)|([@#!]?[\\p{L}_$][\\p{L}\\p{N}_$]*${markup || language === 'css' ? '(?:-[\\w-]+)*' : ''})|([=<>+*/%!&|^~?.-]+)`, 'gu');
  const found: [Kind, string][] = [];
  const add = (kind: Kind, text: string) => {
    const last = found.at(-1);
    if (last && last[0] === kind) last[1] += text;
    else if (text) found.push([kind, text]);
  };
  let at = 0;
  for (const m of code.matchAll(shape)) {
    add('', code.slice(at, m.index));
    at = m.index + m[0].length;
    const [text, remark, string, number, word] = m;
    const before = code[m.index - 1];
    if (remark) add('c', text);
    else if (string) add('s', text);
    else if (number) add('v', text);
    else if (word) {
      if (markup) add(before === '<' || code.slice(m.index - 2, m.index) === '</' ? 'k' : /^\s*=/.test(code.slice(at, at + 4)) ? 'n' : '', text);
      else if (known.has(language === 'sql' ? word.toLowerCase() : word)) add('k', text);
      else if (CONSTANTS.has(word)) add('v', text);
      // What's called on something is left plain, as in most editors.
      else add(before === '.' ? '' : 'n', text);
    } else add(markup ? '' : 'k', text);
  }
  add('', code.slice(at));
  return found;
}

export const paint = (code: string, language: string): Drawn[] => pieces(code, language).map(([kind, text]) => (kind ? ['span', { class: `t-${kind}` }, text] : text));

const CLUES: [string, RegExp][] = [
  ['html', /^\s*<(!doctype|html|div|head|body|p|span|section|script)\b/i],
  ['php', /<\?php/],
  ['shell', /^#!.*\b(ba|z)?sh\b/],
  ['cpp', /#include\s*<(iostream|vector|string|map)>|\bstd::|\bcout\b/],
  ['c', /#include\s*[<"]/],
  ['csharp', /\busing System\b|\bConsole\.Write/],
  ['java', /\bpublic\s+(static\s+)?(final\s+)?class\b|\bSystem\.out\./],
  ['go', /^\s*package \w+/m],
  ['rust', /\bfn \w+.*\{|\blet mut\b|println!/],
  ['kotlin', /\bfun \w+\(/],
  ['swift', /\bimport (SwiftUI|UIKit|Foundation)\b|\bguard let\b|\bfunc \w+\(.*->/],
  ['python', /^\s*(def|class) \w+.*:\s*$|^\s*(from [\w.]+ )?import [\w., ]+$|\belif\b|^\s*print\(|^\s*(if|for|while) .*:\s*$/m],
  ['typescript', /\binterface \w+ \{|\btype \w+ =|:\s*(string|number|boolean)\b/],
  ['javascript', /\b(const|let|var) \w+\s*=|=>|\bfunction\b|console\.log/],
  ['ruby', /^\s*def \w+[^:]*$[\s\S]*^\s*end\b/m],
  ['sql', /^\s*(select|insert into|create table|update|delete from)\b/i],
  ['css', /^[.#]?[\w-]+(\s*[.#>:]?[\w-]+)*\s*\{\s*[\w-]+\s*:/m],
];
/** The language some pasted code is likely in, or undefined if nothing gives it away. */
export function guessLanguage(code: string): string | undefined {
  if (/^\s*[[{]/.test(code)) {
    try {
      JSON.parse(code);
      return 'json';
    } catch {}
  }
  return CLUES.find(([, clue]) => clue.test(code))?.[0];
}
