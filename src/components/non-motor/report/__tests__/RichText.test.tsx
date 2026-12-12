// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import React, { act, useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Editor } from '@tiptap/react';
import { cleanHtml } from '@/lib/non-motor/rich-text';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import { useProfileStore } from '@/stores/profile-store';
import type { NonMotorClaim, ReportSection } from '@/types/non-motor';
import { RichText } from '../RichText';
import { ReportPage } from '../ReportPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no layout; ProseMirror asks for it when it scrolls the caret into view.
beforeAll(() => {
  const rect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = rect;
  document.elementFromPoint = () => null;
  globalThis.ClipboardEvent ??= class extends Event {} as unknown as typeof ClipboardEvent;
});

let container: HTMLDivElement;
let root: Root;
const onChange = vi.fn<(body: string, html: boolean) => void>();
let setOutside: (s: { body: string; format?: 'html' }) => void;

/** Stateful like the real page: what the editor emits comes back as props. */
function Harness({ initial }: { initial: { body: string; format?: 'html' } }) {
  const [s, set] = useState(initial);
  useEffect(() => { setOutside = set; }, []);
  return (
    <RichText label="Cause text" body={s.body} format={s.format}
      onChange={(body, html) => { onChange(body, html); set({ body, ...(html && { format: 'html' as const }) }); }} />
  );
}

const editorAt = (i = 0) =>
  (container.querySelectorAll('.ProseMirror')[i] as HTMLElement & { editor: Editor }).editor;

async function mount(body: string, format?: 'html') {
  await act(async () => { root.render(<Harness initial={{ body, format }} />); });
  await vi.waitFor(() => expect(container.querySelector('.ProseMirror')).not.toBeNull());
  return editorAt();
}
const run = (fn: () => unknown) => act(async () => { fn(); });
const emitted = () => onChange.mock.lastCall![0];
// The one thing the cleaner may rewrite is the semicolon that ends a style attribute.
const unchanged = (editor: Editor) =>
  expect(cleanHtml(editor.getHTML())).toBe(editor.getHTML().replace(/;(?=")/g, ''));
const focusEditor = () => run(() => (container.querySelector('.ProseMirror') as HTMLElement).focus());
const toolbar = () => container.querySelector('[role="toolbar"]');
const button = (name: string) =>
  Array.from(toolbar()!.querySelectorAll('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)!;
const press = (name: string) => run(() => button(name).click());
const choose = (name: string, value: string) =>
  run(() => {
    const select = toolbar()!.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)!;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });

beforeEach(() => {
  onChange.mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('RichText', () => {
  it('opening, focusing and selecting in a plain section saves nothing', async () => {
    const editor = await mount('Line  one\n\n  a < b');
    await focusEditor();
    await run(() => editor.commands.selectAll());
    expect(onChange).not.toHaveBeenCalled();
    expect(container.querySelectorAll('.ProseMirror p')).toHaveLength(3);
  });

  it('a real edit emits cleaned HTML, keeping lines, spaces and < characters', async () => {
    const editor = await mount('Line  one\n  a < b');
    await run(() => editor.chain().focus('end').insertContent('!').run());
    expect(onChange).toHaveBeenLastCalledWith('<p>Line  one</p><p>  a &lt; b!</p>', true);
  });

  it('typing does not reset the caret', async () => {
    const editor = await mount('ab');
    await run(() => editor.chain().setTextSelection(2).insertContent('X').run());
    await run(() => editor.commands.insertContent('Y'));
    expect(emitted()).toBe('<p>aXYb</p>');
  });

  it('emptying it gives an empty string and no format', async () => {
    const editor = await mount('<p>x</p>', 'html');
    await run(() => editor.chain().selectAll().deleteSelection().run());
    expect(onChange).toHaveBeenLastCalledWith('', false);
  });

  it('shows a body changed from outside without saving it', async () => {
    await mount('<p><strong>old</strong></p>', 'html');
    await run(() => setOutside({ body: 'Draft\ntwo <b>' }));
    expect(Array.from(container.querySelectorAll('.ProseMirror p'), (p) => p.textContent)).toEqual(['Draft', 'two <b>']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Undo does not bring old text back over an outside change', async () => {
    const editor = await mount('<p>old</p>', 'html');
    await run(() => editor.chain().focus('end').insertContent(' typed').run());
    await run(() => setOutside({ body: 'Draft' }));
    onChange.mockClear();
    await run(() => editor.commands.undo());
    expect(editor.getText()).toBe('Draft');
    expect(onChange).not.toHaveBeenCalled();
    // typing after it can still be undone, back to the inserted text and no further
    await run(() => editor.chain().focus('end').insertContent('!').run());
    await run(() => editor.commands.undo());
    await run(() => editor.commands.undo());
    expect(editor.getText()).toBe('Draft');
  });

  it('shows the toolbar only while the section has focus', async () => {
    await mount('a');
    expect(toolbar()).toBeNull();
    await focusEditor();
    expect(toolbar()).not.toBeNull();
    await run(() => (container.querySelector('.ProseMirror') as HTMLElement).blur());
    await vi.waitFor(async () => {
      await run(() => {});
      expect(toolbar()).toBeNull();
    });
  });

  it('every toolbar control has an accessible name, and buttons do not submit', async () => {
    await mount('a');
    await focusEditor();
    const buttons = Array.from(toolbar()!.querySelectorAll('button'));
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Bold', 'Italic', 'Underline', 'Bulleted list', 'Numbered list', 'Align left', 'Align centre', 'Align right',
      'Insert table', 'Add row', 'Remove row', 'Add column', 'Remove column', 'Delete table',
    ]);
    expect(buttons.every((b) => b.type === 'button')).toBe(true);
    expect(Array.from(toolbar()!.querySelectorAll('select'), (s) => s.getAttribute('aria-label'))).toEqual(['Font', 'Font size']);
  });

  it('what the toolbar writes survives the cleaner unchanged', async () => {
    const editor = await mount('word');
    await focusEditor();
    await run(() => editor.commands.selectAll());
    for (const name of ['Bold', 'Italic', 'Underline', 'Align right', 'Bulleted list']) await press(name);
    await choose('Font', 'Times New Roman');
    await choose('Font size', '14pt');
    unchanged(editor);
    for (const bit of ['<strong>', '<em>', '<u>', '<ul>', 'text-align: right', 'Times New Roman', 'font-size: 14pt']) {
      expect(emitted()).toContain(bit);
    }
    await press('Numbered list');
    expect(emitted()).toContain('<ol>');
    unchanged(editor);
  });

  it('table buttons work and the table survives the cleaner unchanged', async () => {
    const editor = await mount('');
    await focusEditor();
    await press('Insert table');
    const count = () => {
      const doc = new DOMParser().parseFromString(emitted(), 'text/html');
      return [doc.querySelectorAll('tr').length, doc.querySelector('tr')?.children.length ?? 0];
    };
    expect(count()).toEqual([3, 3]);
    await press('Add row');
    await press('Add column');
    expect(count()).toEqual([4, 4]);
    await press('Remove row');
    await press('Remove column');
    expect(count()).toEqual([3, 3]);
    await press('Align centre');
    unchanged(editor);
    await press('Delete table');
    expect(onChange).toHaveBeenLastCalledWith('', false);
  });

  it('paste keeps bold, italic and header rows but never images, scripts or links', async () => {
    const editor = await mount('');
    await run(() => editor.view.pasteHTML(
      '<h1>Head</h1><div><b>bold</b> <i>ital</i> <a href="https://x.test">link</a></div>' +
      '<img src="https://x.test/a.png" onerror="x()"><script>alert(1)</script>' +
      '<table><thead><tr><th>H1</th></tr></thead><tbody><tr><td style="color:red">c</td></tr></tbody></table>',
    ));
    const out = emitted();
    for (const bit of ['<p>Head</p>', '<strong>bold</strong>', '<em>ital</em>', 'link', 'H1', '<td']) expect(out).toContain(bit);
    expect(out).not.toMatch(/<(img|a|script|h1)\b|href|onerror|alert|color/);
  });
});

describe('formatted sections on the report page', () => {
  let current: NonMotorClaim;
  function Page({ initial }: { initial: NonMotorClaim }) {
    const [claim, setClaim] = useState(initial);
    current = claim;
    return <ReportPage claim={claim} profile={useProfileStore.getState().profile} mode="edit" onChange={setClaim} />;
  }

  it('edits to two sections both stay, and an emptied one has no format key', async () => {
    const base = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
    await act(async () => { root.render(<Page initial={base} />); });
    const n = base.sections.length;
    await vi.waitFor(async () => {
      await run(() => {});
      expect(container.querySelectorAll('.ProseMirror')).toHaveLength(n);
    });
    await run(() => editorAt(0).commands.insertContent('first'));
    await run(() => editorAt(1).commands.insertContent('second'));
    const [a, b] = current.sections as ReportSection[];
    expect([a.format, b.format]).toEqual(['html', 'html']);
    expect(a.body).toContain('first');
    expect(b.body).toContain('second');
    expect(container.querySelector(`textarea[aria-label="${a.title} text"]`)).toBeNull();

    await run(() => editorAt(0).chain().selectAll().deleteSelection().run());
    expect(current.sections[0].body).toBe('');
    expect('format' in current.sections[0]).toBe(false);
    expect(current.sections[1].body).toContain('second');
  });
});
