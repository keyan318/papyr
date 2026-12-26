import { mergeAttributes, Node, type Editor } from '@tiptap/core';
import { Plugin, Selection, TextSelection } from '@tiptap/pm/state';

import { questionNodes } from '@/lib/guided';
import { isTracker } from '@/lib/trackers';

/** A question printed on the page. It can't be typed into; tapping it puts the caret on the line below. */
export const Prompt = Node.create({
  name: 'prompt',
  group: 'block',
  atom: true,
  selectable: false,
  draggable: false,
  // Its keys have to be asked before the editor's own.
  priority: 1000,
  addAttributes() {
    return {
      text: { default: '', parseHTML: (el) => el.dataset.prompt ?? '', renderHTML: (a) => ({ 'data-prompt': a.text }) },
      by: { default: null, parseHTML: (el) => el.dataset.by ?? null, renderHTML: (a) => (a.by ? { 'data-by': a.by } : {}) },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-prompt]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const by = node.attrs.by ? [['span', { class: 'bk-prompt-by' }, node.attrs.by] as const] : [];
    return ['div', mergeAttributes(HTMLAttributes, { class: 'bk-prompt' }), ['span', {}, node.attrs.text], ...by];
  },
  renderText: ({ node }) => node.attrs.text,
  addKeyboardShortcuts() {
    // Holding the delete key down stops at a question or a tracker instead of rubbing it out.
    const beside = (before: boolean) => () => {
      const { selection, doc } = this.editor.state;
      const { $from, empty } = selection;
      if (!empty || $from.depth !== 1 || $from.parentOffset !== (before ? 0 : $from.parent.content.size)) return false;
      const next = before ? doc.resolve($from.before()).nodeBefore : doc.resolve($from.after()).nodeAfter;
      return next?.type.name === 'prompt' || isTracker(next?.type.name);
    };
    return { Backspace: beside(true), Delete: beside(false) };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleClickOn(view, _pos, node, nodePos) {
            if (node.type.name !== 'prompt') return false;
            view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(nodePos + node.nodeSize), 1)));
            view.focus();
            return true;
          },
        },
      }),
    ];
  },
});

/** Where the caret waits on a page just opened: on the first unanswered question, or after the writing. */
export function restingPlace(doc: Editor['state']['doc']): Selection {
  let at: number | undefined;
  doc.forEach((node, pos, i) => {
    const next = i + 1 < doc.childCount ? doc.child(i + 1) : null;
    if (at === undefined && node.type.name === 'prompt' && next?.type.name === 'paragraph' && next.content.size === 0) at = pos + node.nodeSize + 1;
  });
  return at === undefined ? Selection.atEnd(doc) : TextSelection.create(doc, at);
}

/** Prints another question after everything on the page, ready to be answered. */
export function askQuestion(editor: Editor, question: { text: string; by?: string }) {
  const { doc } = editor.state;
  const at = editor.isEmpty ? { from: 0, to: doc.content.size } : doc.content.size;
  const start = editor.isEmpty ? 0 : doc.content.size;
  editor
    .chain()
    .insertContentAt(at, questionNodes(question.text, 3, question.by), { updateSelection: false })
    .command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(start + 1), 1)).scrollIntoView();
      return true;
    })
    .focus()
    .run();
}
