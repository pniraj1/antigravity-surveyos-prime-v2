import { useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { EditorState } from '@tiptap/pm/state';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, List, ListOrdered, Table as TableIcon, Underline } from 'lucide-react';
import { cleanHtml, isEmptyHtml, textToHtml } from '@/lib/non-motor/rich-text';
import { IconButton, TextButton } from './ui';

// Writes a bare table: the stock one adds min-width styles that the cleaner strips. No column widths.
const PlainTable = Table.extend({
  renderHTML: ({ HTMLAttributes }) => ['table', HTMLAttributes, ['tbody', 0]],
});

// Only what cleanHtml keeps. Headings, quotes, code, rules and links are off, so screen and saved text agree.
const extensions = [
  StarterKit.configure({ link: false, heading: false, blockquote: false, code: false, codeBlock: false, horizontalRule: false }),
  TextAlign.configure({ types: ['paragraph'] }),
  TextStyle,
  FontFamily,
  FontSize,
  PlainTable,
  TableRow,
  TableHeader,
  TableCell,
];

const FONTS = ['Arial', 'Times New Roman', 'Calibri'];
const SIZES = ['10pt', '12pt', '14pt', '16pt'];
const PARSE = { preserveWhitespace: 'full' as const }; // plain text may be spaced out by hand
const toContent = (body: string, format?: 'html') => (format ? cleanHtml(body) : textToHtml(body));
const select = 'min-h-9 rounded border border-[var(--color-neutral-200)] bg-white px-1 text-xs';

export function RichText({ label, body, format, onChange }: {
  label: string; body: string; format?: 'html'; onChange: (body: string, html: boolean) => void;
}) {
  const [active, setActive] = useState(false);
  const hiding = useRef<ReturnType<typeof setTimeout>>(undefined);
  const emitted = useRef(body); // resync only when the body is not what this editor last sent

  // Kept the same between renders: a new object makes Tiptap reconfigure every section's editor on each keystroke.
  const editorProps = useMemo(() => ({
    attributes: {
      class: 'nm-rich min-h-20 border border-[var(--color-neutral-200)] bg-white px-2 py-1 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30',
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': label,
    },
  }), [label]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: toContent(body, format),
    parseOptions: PARSE,
    editorProps,
    onUpdate: ({ editor: e }) => {
      const html = cleanHtml(e.getHTML());
      const next = isEmptyHtml(html) ? '' : html;
      emitted.current = next;
      onChange(next, next !== '');
    },
  });

  useEffect(() => {
    if (!editor || body === emitted.current) return;
    emitted.current = body;
    editor.commands.setContent(toContent(body, format), { emitUpdate: false, parseOptions: PARSE });
    // A fresh state has no history, so Undo cannot put the old text back over what came from outside.
    const { doc, plugins } = editor.state;
    editor.view.updateState(EditorState.create({ doc, plugins }));
  }, [editor, body, format]);

  useEffect(() => () => clearTimeout(hiding.current), []);

  const run = () => editor!.chain().focus();
  const tool = (name: string, icon: React.ReactNode, apply: () => void) => (
    <IconButton label={name} onClick={apply}>{icon}</IconButton>
  );

  return (
    <div
      className="mt-1"
      onFocus={() => { clearTimeout(hiding.current); setActive(true); }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        // Late, so the page does not jump between mouse-down and mouse-up on whatever was clicked.
        hiding.current = setTimeout(() => setActive(false), 200);
      }}
    >
      <EditorContent editor={editor} />
      {/* Below the text, so showing it never moves the line being tapped. */}
      {active && editor && (
        <div
          role="toolbar"
          aria-label={`Formatting for ${label}`}
          className="sticky bottom-0 z-10 flex flex-wrap items-center gap-1 border border-[var(--color-neutral-200)] bg-white p-1 shadow"
          // keeps the caret and selection while a button is pressed; a dropdown needs the default to open
          onMouseDown={(e) => { if (!(e.target instanceof HTMLSelectElement)) e.preventDefault(); }}
        >
          {tool('Bold', <Bold size={14} />, () => run().toggleBold().run())}
          {tool('Italic', <Italic size={14} />, () => run().toggleItalic().run())}
          {tool('Underline', <Underline size={14} />, () => run().toggleUnderline().run())}
          {tool('Bulleted list', <List size={14} />, () => run().toggleBulletList().run())}
          {tool('Numbered list', <ListOrdered size={14} />, () => run().toggleOrderedList().run())}
          {tool('Align left', <AlignLeft size={14} />, () => run().setTextAlign('left').run())}
          {tool('Align centre', <AlignCenter size={14} />, () => run().setTextAlign('center').run())}
          {tool('Align right', <AlignRight size={14} />, () => run().setTextAlign('right').run())}
          <select aria-label="Font" className={select} value=""
            onChange={(e) => (e.target.value === 'default' ? run().unsetFontFamily() : run().setFontFamily(e.target.value)).run()}>
            <option value="" disabled>Font</option>
            <option value="default">Default font</option>
            {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select aria-label="Font size" className={select} value=""
            onChange={(e) => (e.target.value === 'default' ? run().unsetFontSize() : run().setFontSize(e.target.value)).run()}>
            <option value="" disabled>Size</option>
            <option value="default">Default size</option>
            {SIZES.map((s) => <option key={s} value={s}>{s.replace('pt', '')}</option>)}
          </select>
          {tool('Insert table', <TableIcon size={14} />, () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
          <TextButton onClick={() => run().addRowAfter().run()}>Add row</TextButton>
          <TextButton onClick={() => run().deleteRow().run()}>Remove row</TextButton>
          <TextButton onClick={() => run().addColumnAfter().run()}>Add column</TextButton>
          <TextButton onClick={() => run().deleteColumn().run()}>Remove column</TextButton>
          <TextButton onClick={() => run().deleteTable().run()}>Delete table</TextButton>
        </div>
      )}
    </div>
  );
}
