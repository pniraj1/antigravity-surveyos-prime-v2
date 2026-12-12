/**
 * Formatted text in report sections (`format: 'html'`). Firm members open each other's claims, so
 * stored HTML is cleaned every time it is shown or pasted and must never run or load anything.
 */
import DOMPurify from 'dompurify';
import { escapeHtml } from '@/lib/reports/report-utils';

const ALLOWED_TAGS = ['p', 'div', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'span', 'ul', 'ol', 'li', 'table', 'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'];
const ALLOWED_ATTR = ['style', 'colspan', 'rowspan'];
const STYLE_PROPS = ['font-family', 'font-size', 'text-align', 'width'];
// no brackets, backslash, slash or colon: rules out url(), expression(), var(), escapes and comments
const PLAIN_VALUE = /^[\w\s,.%'"-]+$/;

/** Read from the attribute text, not el.style, so the result does not depend on a browser's CSS parser. */
function keptStyle(style: string): string {
  return style
    .split(';')
    .flatMap((declaration) => {
      const [prop, ...rest] = declaration.split(':');
      const name = prop.trim().toLowerCase();
      const value = rest.join(':').trim();
      return STYLE_PROPS.includes(name) && PLAIN_VALUE.test(value) ? [`${name}: ${value}`] : [];
    })
    .join('; ');
}

export function cleanHtml(html: string): string {
  // With no DOM, DOMPurify cannot clean: show the source as text rather than pass it through.
  if (!DOMPurify.isSupported) return escapeHtml(html);
  // RETURN_DOM, not a hook: hooks are global to the instance the motor report previews also use.
  const body = DOMPurify.sanitize(html, {
    ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false, RETURN_DOM: true,
  }) as HTMLElement; // RETURN_DOM gives the <body> element
  for (const el of body.querySelectorAll('[style]')) {
    const style = keptStyle(el.getAttribute('style') ?? '');
    if (style) el.setAttribute('style', style);
    else el.removeAttribute('style');
  }
  return body.innerHTML;
}

/** A plain body as paragraphs, one per line. */
export function textToHtml(text: string): string {
  return text.split(/\r?\n/).map((line) => `<p>${escapeHtml(line)}</p>`).join('');
}

/** No text and no table. */
export function isEmptyHtml(html: string): boolean {
  return !/<table/i.test(html) && !html.replace(/<[^>]*>|&nbsp;/g, '').trim();
}
