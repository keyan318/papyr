import { useEditorState, type Editor } from '@tiptap/react';
import { useState, type ReactNode } from 'react';

import { alignPicture, DEFAULT_SIZE, DEFAULT_SPACING, movePicture, removePicture } from '@/components/book/extensions';
import { TYPEFACES, typefaceOf } from '@/components/book/fonts';
import { Icon, type IconName } from '@/components/book/icons';
import type { Align } from '@/lib/model';

const SIZES = [10, 12, 14, 15, 16, 18, 20, 24, 30, 36, 48];
const SPACINGS = [
  { value: 1.15, label: 'Tight' },
  { value: 1.35, label: 'Snug' },
  { value: DEFAULT_SPACING, label: 'Normal' },
  { value: 2, label: 'Roomy' },
  { value: 2.6, label: 'Double' },
];
const INKS = [
  { value: '#1E2A56', label: 'Navy' },
  { value: '#2F49A6', label: 'Cobalt' },
  { value: '#1D5B4C', label: 'Pine' },
  { value: '#7E2A4B', label: 'Plum' },
  { value: '#A85A0A', label: 'Amber' },
  { value: '#5B6478', label: 'Pencil' },
];

type ButtonProps = { icon?: IconName; label: string; on?: boolean; disabled?: boolean; onPress: () => void; className?: string; children?: ReactNode };

/** Pressing a tool must not take the caret (and the keyboard) away from the page. */
export function ToolButton({ icon, label, on, disabled, onPress, className = '', children }: ButtonProps) {
  return (
    <button type="button" className={`bk-tool ${className}`} aria-label={label} aria-pressed={on} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onPress}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

type Panel = 'font' | 'size' | 'spacing' | 'ink' | null;

export function Toolbar({ editor, openMedia }: { editor: Editor; openMedia: (mediaId: string) => void }) {
  const [panel, setPanel] = useState<Panel>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const style = e.getAttributes('textStyle');
      return {
        picture: e.isActive('picture') ? (e.getAttributes('picture') as { align: Align; mediaId: string }) : null,
        family: typefaceOf(style.fontFamily).family,
        size: Math.round(parseFloat(style.fontSize)) || DEFAULT_SIZE,
        color: (style.color as string) ?? INKS[0].value,
        spacing: (e.getAttributes('paragraph').spacing as number) ?? DEFAULT_SPACING,
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        underline: e.isActive('underline'),
        strike: e.isActive('strike'),
        bullets: e.isActive('bulletList'),
        numbers: e.isActive('orderedList'),
        checks: e.isActive('taskList'),
        align: (['center', 'right'] as const).find((a) => e.isActive({ textAlign: a })) ?? 'left',
      };
    },
  });

  if (s.picture) {
    const { align, mediaId } = s.picture;
    return (
      <div className="bk-toolbar bk-spread" role="toolbar" aria-label="Picture" data-no-turn>
        <ToolButton icon="alignLeft" label="Place on the left" on={align === 'left'} onPress={() => alignPicture(editor, 'left')} />
        <ToolButton icon="alignCenter" label="Place in the middle" on={align === 'center'} onPress={() => alignPicture(editor, 'center')} />
        <ToolButton icon="alignRight" label="Place on the right" on={align === 'right'} onPress={() => alignPicture(editor, 'right')} />
        <ToolButton icon="up" label="Move up" onPress={() => movePicture(editor, -1)} />
        <ToolButton icon="down" label="Move down" onPress={() => movePicture(editor, 1)} />
        <ToolButton icon="expand" label="View full screen" onPress={() => openMedia(mediaId)} />
        <ToolButton icon="trash" label="Remove" onPress={() => removePicture(editor)} />
      </div>
    );
  }

  const run = () => editor.chain().focus();
  const toggle = (p: Panel) => () => setPanel(panel === p ? null : p);
  const setSize = (n: number) => run().setFontSize(`${Math.min(Math.max(n, 8), 72)}px`).run();
  const face = typefaceOf(s.family);

  return (
    <div data-no-turn>
      {panel && (
        <div className={`bk-panel bk-panel-${panel}`} role="group">
          {panel === 'font' &&
            TYPEFACES.map((t) => (
              <ToolButton key={t.family} label={t.label} on={t.family === s.family} className="bk-choice" onPress={() => run().setFontFamily(t.stack).run()}>
                <span style={{ fontFamily: t.stack }}>{t.label}</span>
              </ToolButton>
            ))}
          {panel === 'size' &&
            SIZES.map((n) => (
              <ToolButton key={n} label={`Size ${n}`} on={n === s.size} className="bk-choice" onPress={() => setSize(n)}>
                {n}
              </ToolButton>
            ))}
          {panel === 'spacing' &&
            SPACINGS.map((x) => (
              <ToolButton key={x.value} label={`${x.label} line spacing`} on={x.value === s.spacing} className="bk-choice" onPress={() => run().updateAttributes('paragraph', { spacing: x.value }).run()}>
                {x.label}
              </ToolButton>
            ))}
          {panel === 'ink' &&
            INKS.map((x) => (
              <ToolButton key={x.value} label={`${x.label} ink`} on={x.value === s.color} className="bk-choice" onPress={() => run().setColor(x.value).run()}>
                <span className="bk-ink" style={{ background: x.value }} />
              </ToolButton>
            ))}
        </div>
      )}
      <div className="bk-toolbar" role="toolbar" aria-label="Writing">
        <ToolButton label={`Font, ${face.label}`} on={panel === 'font'} className="bk-font" onPress={toggle('font')}>
          <span style={{ fontFamily: face.stack }}>{face.label}</span>
          <Icon name="chevron" size={14} />
        </ToolButton>
        <span className="bk-stepper">
          <ToolButton icon="minus" label="Smaller text" onPress={() => setSize(s.size - 1)} />
          <ToolButton label={`Text size, ${s.size}`} on={panel === 'size'} className="bk-size" onPress={toggle('size')}>
            {s.size}
          </ToolButton>
          <ToolButton icon="plus" label="Larger text" onPress={() => setSize(s.size + 1)} />
        </span>
        <ToolButton icon="bullets" label="Bulleted list" on={s.bullets} onPress={() => run().toggleBulletList().run()} />
        <ToolButton icon="checks" label="Checklist" on={s.checks} onPress={() => run().toggleTaskList().run()} />
        <ToolButton icon="spacing" label="Line spacing" on={panel === 'spacing'} onPress={toggle('spacing')} />
        <ToolButton icon="bold" label="Bold" on={s.bold} onPress={() => run().toggleBold().run()} />
        <ToolButton icon="italic" label="Italic" on={s.italic} onPress={() => run().toggleItalic().run()} />
        <ToolButton icon="underline" label="Underline" on={s.underline} onPress={() => run().toggleUnderline().run()} />
        <ToolButton icon="strike" label="Strikethrough" on={s.strike} onPress={() => run().toggleStrike().run()} />
        <ToolButton icon="color" label="Ink colour" on={panel === 'ink'} onPress={toggle('ink')} />
        <ToolButton icon="numbers" label="Numbered list" on={s.numbers} onPress={() => run().toggleOrderedList().run()} />
        <ToolButton icon="alignLeft" label="Align left" on={s.align === 'left'} onPress={() => run().setTextAlign('left').run()} />
        <ToolButton icon="alignCenter" label="Centre" on={s.align === 'center'} onPress={() => run().setTextAlign('center').run()} />
        <ToolButton icon="alignRight" label="Align right" on={s.align === 'right'} onPress={() => run().setTextAlign('right').run()} />
      </div>
    </div>
  );
}
