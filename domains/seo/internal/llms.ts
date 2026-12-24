import { escapeMarkdownLiteral } from './escape.ts';
import type {
  LlmsLanguageCorpus,
  LlmsOptions,
  LlmsPage,
  SeoBusinessFacts,
  SeoSiteSettings
} from './types.ts';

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

/** Generates concise, grounded llms.txt index without fabricated ratings or claims. */
export function llmsText(settings: SeoSiteSettings, pages: readonly LlmsPage[], options: LlmsOptions = {}): string {
  const blocks: string[] = [`# ${escapeMarkdownLiteral(settings.business.name)}`];
  if (options.summary) {
    blocks.push(`> ${escapeMarkdownLiteral(options.summary)}`);
  }
  if (options.fullTextUrl) {
    blocks.push(`Full structured reference across all languages: ${options.fullTextUrl}`);
  }

  for (const { code, label } of settings.languages) {
    const lines = pages
      .filter(({ language }) => language === code)
      .map(({ title, description, url }) => `- [${escapeMarkdownLiteral(title)}](${url}): ${escapeMarkdownLiteral(description)}`);
    if (lines.length) {
      blocks.push([`## ${escapeMarkdownLiteral(label)}`, ...lines].join('\n'));
    }
  }

  if (options.optionalPages?.length) {
    const optionalLines = options.optionalPages.map(
      ({ title, description, url }) => `- [${escapeMarkdownLiteral(title)}](${url}): ${escapeMarkdownLiteral(description)}`
    );
    blocks.push(['## Optional', ...optionalLines].join('\n'));
  }

  const facts = factLines(settings.business);
  if (facts.length) {
    blocks.push(['## Contact', ...facts].join('\n'));
  }

  return blocks.join('\n\n') + '\n';
}

/** Moves a page's own headings below its `###` title, so they never read as another page or language. */
function nestHeadings(markdown: string): string {
  let inCode = false;
  return markdown.split('\n').map((line) => {
    if (/^ {0,3}(?:```|~~~)/.test(line)) inCode = !inCode;
    return inCode ? line : line.replace(/^( {0,3})(#{1,6})(?=\s)/, (_, indent: string, marks: string) =>
      indent + '#'.repeat(Math.min(6, Math.max(4, marks.length + 2))));
  }).join('\n');
}

/** Generates complete structured Markdown reference (llms-full.txt) across all languages. */
export function llmsFullText(
  settings: SeoSiteSettings,
  corpus: readonly LlmsLanguageCorpus[],
  options: LlmsOptions = {}
): string {
  const blocks: string[] = [`# ${escapeMarkdownLiteral(settings.business.name)}`];
  if (options.summary) {
    blocks.push(`> ${escapeMarkdownLiteral(options.summary)}`);
  }

  const facts = factLines(settings.business);
  if (facts.length) {
    blocks.push(['## Verified facts', ...facts].join('\n'));
  }

  for (const lang of corpus) {
    if (!lang.sections.length) continue;
    const sectionBlocks = lang.sections.map(({ heading, body }) => `### ${escapeMarkdownLiteral(heading)}\n\n${nestHeadings(body.trim())}`);
    blocks.push([`## ${escapeMarkdownLiteral(lang.label)}`, ...sectionBlocks].join('\n\n'));
  }

  return blocks.join('\n\n') + '\n';
}
