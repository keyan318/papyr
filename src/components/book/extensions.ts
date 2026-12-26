import { Extension, type Editor } from '@tiptap/core';
import { Collaboration } from '@tiptap/extension-collaboration';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TextAlign } from '@tiptap/extension-text-align';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { StarterKit } from '@tiptap/starter-kit';
import type { XmlFragment } from 'yjs';

import { Carets, type Others } from '@/components/book/others';
import { Picture } from '@/components/book/picture';
import { Prompt } from '@/components/book/prompt';
import { pictureNode, type Align, type Placed } from '@/lib/model';

export const DEFAULT_SIZE = 15;
export const DEFAULT_SPACING = 1.6;

const LineSpacing = Extension.create({
  name: 'lineSpacing',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          spacing: {
            default: null,
            parseHTML: (el) => parseFloat(el.style.lineHeight) || null,
            // Only ever a number: this is written straight into the page's style.
            renderHTML: (a) => (Number(a.spacing) > 0 ? { style: `line-height: ${Number(a.spacing)}` } : {}),
          },
        },
      },
    ];
  },
});

/** The single font size used by all of a paragraph's text, if there is one. */
function sizeOfParagraph(node: ProseNode): string | null {
  let size: string | null | undefined;
  node.forEach((child) => {
    if (!child.isText) return;
    const own = child.marks.find((m) => m.type.name === 'textStyle')?.attrs.fontSize ?? null;
    size = size === undefined || size === own ? own : null;
  });
  return size ?? null;
}

/**
 * CSS never makes a line shorter than its paragraph's own font size allows. Giving the paragraph
 * (and its bullet) the size of its text lets small writing sit on closer lines, as in a word processor.
 */
const SizeFollowsText = Extension.create({
  name: 'sizeFollowsText',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const found: Decoration[] = [];
            const typing = state.storedMarks?.find((m) => m.type.name === 'textStyle')?.attrs.fontSize;
            state.doc.descendants((node, pos, parent) => {
              if (node.type.name !== 'paragraph') return true;
              const empty = node.content.size === 0;
              const size = empty ? state.selection.$from.parent === node && typing : sizeOfParagraph(node);
              if (!size) return false;
              const style = `font-size: ${size}`;
              found.push(Decoration.node(pos, pos + node.nodeSize, { style }));
              if (parent && ['listItem', 'taskItem'].includes(parent.type.name) && parent.firstChild === node) {
                found.push(Decoration.node(pos - 1, pos - 1 + parent.nodeSize, { style }));
              }
              return false;
            });
            return DecorationSet.create(state.doc, found);
          },
        },
      }),
    ];
  },
});

const kit = (own: { undoRedo?: false }) => [
  StarterKit.configure({
    ...own,
    heading: false,
    codeBlock: false,
    code: false,
    blockquote: false,
    horizontalRule: false,
    link: false,
    dropcursor: false,
  }),
  TextStyle,
  FontFamily,
  FontSize,
  Color,
  TextAlign.configure({ types: ['paragraph'] }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: ({ editor }) => (editor.isEmpty ? 'Start anywhere.' : '') }),
  LineSpacing,
  SizeFollowsText,
  Picture,
  Prompt,
];
export const extensions = kit({});
/** For a page written with others. Undo there takes back only what was written here. */
export const sharedExtensions = (fragment: XmlFragment, others: Others | null) => [...kit({ undoRedo: false }), Collaboration.configure({ fragment }), Carets.configure({ others })];

/** Sets pictures in before the paragraph holding the caret, so that paragraph wraps around them. */
export function insertPictures(editor: Editor, items: Placed[]) {
  if (items.length === 0) return;
  const { $from } = editor.state.selection;
  const at = $from.depth > 0 ? $from.before(1) : $from.pos;
  editor
    .chain()
    .insertContentAt(at, items.map(pictureNode))
    .command(({ tr }) => {
      if (tr.doc.nodeAt(at)?.type.name === 'picture') tr.setSelection(NodeSelection.create(tr.doc, at));
      return true;
    })
    .run();
}

function selectedPicture(editor: Editor) {
  const { selection } = editor.state;
  return selection instanceof NodeSelection && selection.node.type.name === 'picture' ? selection : null;
}

export function alignPicture(editor: Editor, align: Align) {
  const picked = selectedPicture(editor);
  if (!picked) return;
  const tr = editor.state.tr.setNodeMarkup(picked.from, undefined, { ...picked.node.attrs, align });
  editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, picked.from)));
}

/** Moves the selected picture past the paragraph, list or picture next to it. */
export function movePicture(editor: Editor, by: -1 | 1) {
  const picked = selectedPicture(editor);
  if (!picked) return;
  const { doc, tr } = editor.state;
  const next = by === -1 ? doc.resolve(picked.from).nodeBefore : doc.resolve(picked.to).nodeAfter;
  if (!next) return;
  const to = by === -1 ? picked.from - next.nodeSize : picked.from + next.nodeSize;
  tr.delete(picked.from, picked.to).insert(to, picked.node);
  editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, to)).scrollIntoView());
}

export function removePicture(editor: Editor) {
  const picked = selectedPicture(editor);
  if (!picked) return;
  const tr = editor.state.tr.deleteSelection();
  editor.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(picked.from, tr.doc.content.size)))));
}
