import { lexer } from 'marked';
import { escapeMarkdownLiteral } from './escape.ts';
import type { SeoBusinessFacts, SeoPage, SeoSettings } from './types.ts';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** A range only for three or more days in a row. Anything else is listed, so no closed day reads as open. */
function openDays(days: readonly string[]): string {
  const first = WEEK.indexOf(days[0]);
  const inARow = first >= 0 && days.every((day, index) => day === WEEK[first + index]);
  return inARow && days.length > 2 ? `${days[0]} to ${days[days.length - 1]}` : days.join(', ');
}

function factLines(facts: SeoBusinessFacts): string[] {
  const lines: string[] = [];
  if (facts.practitionerName) lines.push(`- Practitioner: ${escapeMarkdownLiteral(facts.practitionerName)}`);
  if (facts.phone) lines.push(`- Phone: ${escapeMarkdownLiteral(facts.phone)}`);
  if (facts.email) lines.push(`- Email: ${escapeMarkdownLiteral(facts.email)}`);
  if (facts.serviceArea) lines.push(`- Service area: ${escapeMarkdownLiteral(facts.serviceArea)}`);
  if (facts.hours?.length) {
    const formatted = facts.hours
      .map((slot) => `${openDays(slot.days)}, ${slot.opens} to ${slot.closes}`)
      .join('; ');
    lines.push(`- Hours: ${escapeMarkdownLiteral(formatted)}`);
  }
  if (facts.googleProfileUrl) lines.push(`- Google profile: ${facts.googleProfileUrl}`);
  return lines;
}

/** Keeps a page's own headings below its `###` title and its code blocks closed, so nothing reads as another page. */
function nested(markdown: string): string {
  return lexer(markdown).map((token) => {
    if (token.type === 'heading') return `${'#'.repeat(Math.min(6, Math.max(4, token.depth + 2)))} ${token.text.replace(/\s+/g, ' ')}${/\n*$/.exec(token.raw)?.[0]}`;
    const fence = token.type === 'code' ? /^ {0,3}(`{3,}|~{3,})/.exec(token.raw)?.[1] : undefined;
    const closed = !fence || new RegExp(`\\n {0,3}${fence}${fence[0]}*\\s*$`).test(token.raw);
    return closed ? token.raw : `${token.raw.trimEnd()}\n${fence}\n\n`;
  }).join('').trim();
}

const opening = ({ business }: SeoSettings, summary: string | undefined) => [
  `# ${escapeMarkdownLiteral(business.name)}`,
  ...(summary ? [`> ${escapeMarkdownLiteral(summary)}`] : [])
];
const section = (heading: string, facts: readonly string[]) => (facts.length ? [[heading, ...facts].join('\n')] : []);

/** The short index: pages by language, footer pages as optional, and the contact facts. */
export function llmsText(pages: readonly SeoPage[], settings: SeoSettings, summary: string | undefined): string {
  const listed = pages.filter(({ noindex }) => !noindex);
  const entries = (some: readonly SeoPage[]) => some.map(({ title, description, url }) =>
    `- [${escapeMarkdownLiteral(title)}](${url}): ${escapeMarkdownLiteral(description)}`);
  return [
    ...opening(settings, summary),
    `Full structured reference across all languages: ${new URL('/llms-full.txt', settings.origin).href}`,
    ...settings.languages.flatMap(({ code, label }) =>
      section(`## ${escapeMarkdownLiteral(label)}`, entries(listed.filter(({ language, inFooter }) => language === code && !inFooter)))),
    ...section('## Optional', entries(listed.filter(({ inFooter }) => inFooter))),
    ...section('## Contact', factLines(settings.business))
  ].join('\n\n') + '\n';
}

/** The complete reference: the facts, then every page's full text by language. */
export function llmsFullText(pages: readonly SeoPage[], settings: SeoSettings, summary: string | undefined): string {
  return [
    ...opening(settings, summary),
    ...section('## Verified facts', factLines(settings.business)),
    ...settings.languages.flatMap(({ code, label }) => {
      const own = pages.filter(({ language, noindex }) => language === code && !noindex);
      return own.length ? [`## ${escapeMarkdownLiteral(label)}`, ...own.map(({ title, description, body, url }) =>
        [`### ${escapeMarkdownLiteral(title)}`, nested([description, body].filter(Boolean).join('\n\n')), `URL: ${url}`].join('\n\n'))] : [];
    })
  ].join('\n\n') + '\n';
}
