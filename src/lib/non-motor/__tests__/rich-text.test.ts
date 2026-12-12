// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import DOMPurify from 'dompurify';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import { reportHtml } from '../print-report';
import { cleanHtml, textToHtml, isEmptyHtml } from '../rich-text';

const dom = (html: string) => new DOMParser().parseFromString(html, 'text/html').body;

describe('cleanHtml', () => {
  it('runs against a working sanitizer in this file', () => {
    expect(DOMPurify.isSupported).toBe(true);
  });

  it('removes anything that runs or loads, and links', () => {
    const out = cleanHtml(
      '<p onclick="x()" onmouseover="x()">a<script>alert(1)</script></p><img src="https://x.test/a.png" onerror="x()">' +
      '<a href="javascript:alert(1)">link</a><iframe src="https://x.test"></iframe><style>p{color:red}</style>' +
      '<svg onload="x()"><script>x()</script></svg><math><mtext><img src=x onerror=x()></mtext></math>' +
      '<form action="https://x.test"><input name="q"><button>b</button></form><object data="x"></object>' +
      '<video src="x"></video><link rel="stylesheet" href="x"><meta http-equiv="refresh" content="0">',
    );
    expect(out).not.toMatch(/<(script|img|a|iframe|style|svg|math|form|input|button|object|video|link|meta)\b/i);
    expect(out).not.toMatch(/onclick|onmouseover|onerror|onload|href|src=|javascript:|alert/i);
    expect(out).toContain('<p>a</p>');
    expect(out).toContain('link');
  });

  it('drops class, id, data- and aria- attributes', () => {
    expect(cleanHtml('<p class="fixed inset-0" id="a" data-x="1" aria-label="y" title="t">a</p>')).toBe('<p>a</p>');
  });

  it('keeps only the four style properties, and only plain values', () => {
    const style = (s: string) => dom(cleanHtml(`<p style='${s}'>a</p>`)).querySelector('p')!.getAttribute('style');
    expect(style('color: red; font-size: 14pt; position: fixed; TEXT-ALIGN: center')).toBe('font-size: 14pt; text-align: center');
    expect(style('font-family: "Times New Roman", serif; width: 25%')).toBe('font-family: "Times New Roman", serif; width: 25%');
    expect(style('background: url(https://x.test/a); width: 120px')).toBe('width: 120px');
    for (const bad of [
      'font-family: url(https://x.test/a)', 'width: expression(alert(1))', 'width: var(--a)',
      'font-size: \\75rl(x)', 'min-width: 50px', 'background-image: url(x)', 'width: 1px /* c */',
    ]) expect(style(bad)).toBeNull();
  });

  it('keeps what Word and other editors paste: header rows, captions, b, i and div lines', () => {
    const html =
      '<table><caption>C</caption><thead><tr><th>H</th></tr></thead><tbody><tr><td>d</td></tr></tbody>' +
      '<tfoot><tr><td>F</td></tr></tfoot></table><div><b>one</b></div><div><i>two</i></div>';
    expect(cleanHtml(html)).toBe(html);
  });

  it('keeps the formatting the editor writes, and cleaning twice changes nothing', () => {
    const html =
      '<p style="text-align: right"><strong>b</strong><em>i</em><u>u</u><s>s</s><br><span style="font-family: Arial">x</span></p>' +
      '<ul><li><p>one</p></li></ul><ol><li><p>two</p></li></ol>' +
      '<table style="width: 300px"><colgroup><col style="width: 120px"></colgroup><tbody>' +
      '<tr><th colspan="2" rowspan="1"><p>h</p></th></tr><tr><td colspan="1" rowspan="2"><p></p></td></tr></tbody></table>';
    expect(cleanHtml(html)).toBe(html);
    const dirty = cleanHtml('<div><p style="color:red;width:10px">a &lt;img src=x onerror=y&gt;</p></div>');
    expect(cleanHtml(dirty)).toBe(dirty);
    expect(dom(dirty).querySelector('img')).toBeNull();
  });
});

describe('textToHtml', () => {
  it('keeps line breaks and < characters', () => {
    expect(textToHtml('a <b>\nc')).toBe('<p>a &lt;b&gt;</p><p>c</p>');
    expect(textToHtml('a\r\n\r\nb')).toBe('<p>a</p><p></p><p>b</p>');
  });
});

describe('isEmptyHtml', () => {
  it('is true for blank markup and false for text or a table', () => {
    for (const h of ['', '<p></p>', '<p> &nbsp;</p><p><br></p>']) expect(isEmptyHtml(h)).toBe(true);
    for (const h of ['<p>a</p>', '<p>&lt;table&gt;</p>', '<table><tbody><tr><td><p></p></td></tr></tbody></table>']) {
      expect(isEmptyHtml(h)).toBe(false);
    }
  });
});

describe('printing a formatted section', () => {
  const claim = () => newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Test Traders', insurerName: 'Acme', ourRef: 'R1', now: 1 });
  const print = (body: string, format?: 'html') => {
    const c = claim();
    const sections = c.sections.map((s, i) => (i === 0 ? { ...s, body, ...(format && { format }) } : s));
    return reportHtml({ ...c, sections }, useProfileStore.getState().profile);
  };

  it('prints a marked body as cleaned HTML', () => {
    const html = print('<p><strong>Wet</strong><img src=x onerror=alert(1)></p>', 'html');
    expect(html).toContain('<div class="nm-rich mt-1 text-sm"><p><strong>Wet</strong></p></div>');
    expect(html).not.toContain('onerror');
  });

  it('prints an unmarked body as text', () => {
    expect(print('<b>x</b>\ny')).toContain('<p class="mt-1 whitespace-pre-wrap text-sm">&lt;b&gt;x&lt;/b&gt;\ny</p>');
  });
});
