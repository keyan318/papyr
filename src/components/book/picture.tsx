import { mergeAttributes, Node, type Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { createContext, use, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';

import { Icon } from '@/components/book/icons';
import { pictureNode, type Placed } from '@/lib/model';

/** Wider than this and there's no useful room for words beside the picture. */
const WRAP_LIMIT = 0.62;
const SMALLEST = 0.22;

type PictureTools = {
  loadPreview: (mediaId: string) => Promise<string>;
  openMedia: (mediaId: string) => void;
  /** The pictures whose files are on this device. Others are still on their way from someone. */
  here: string[];
  /** Redraws the ruled lines while a picture changes size. */
  rule: () => void;
};
export const PictureContext = createContext<PictureTools>({ loadPreview: async () => '', openMedia: () => {}, here: [], rule: () => {} });

const previews = new Map<string, Promise<string>>();

function PictureView({ node, selected, editor, getPos, updateAttributes }: ReactNodeViewProps) {
  const { loadPreview, openMedia, here, rule } = use(PictureContext);
  const { mediaId, kind, ratio, size, align } = node.attrs;
  const arrived = here.includes(mediaId);
  const [src, setSrc] = useState<string>();
  const [live, setLive] = useState<number | null>(null);
  const pull = useRef({ x: 0, y: 0, size: 0, room: 1 });

  useEffect(() => {
    let wanted = true;
    let preview = previews.get(mediaId);
    if (!preview) {
      preview = loadPreview(mediaId);
      if (arrived) previews.set(mediaId, preview);
    }
    preview.then((s) => {
      if (!s) previews.delete(mediaId);
      if (wanted) setSrc(s);
    });
    return () => {
      wanted = false;
    };
  }, [mediaId, arrived, loadPreview]);

  const shown = live ?? size;
  const wraps = align !== 'center' && shown <= WRAP_LIMIT;
  useLayoutEffect(rule, [rule, shown, align, wraps]);

  const select = () => {
    const pos = getPos();
    if (pos === undefined) return;
    editor.commands.setNodeSelection(pos);
    editor.view.dom.blur(); // puts the keyboard away
  };

  const grab = (e: PointerEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pull.current = { x: e.clientX, y: e.clientY, size, room: editor.view.dom.clientWidth };
    setLive(size);
  };
  const drag = (e: PointerEvent<HTMLElement>) => {
    if (live === null) return;
    const { x, y, size: from, room } = pull.current;
    const side = align === 'right' ? -1 : align === 'center' ? 2 : 1;
    const dx = (e.clientX - x) * side;
    const dy = (e.clientY - y) * ratio;
    const next = from + (Math.abs(dx) > Math.abs(dy) ? dx : dy) / room;
    setLive(Math.min(Math.max(next, SMALLEST), 1));
  };
  const drop = () => {
    if (live === null) return;
    const pos = getPos();
    updateAttributes({ size: Math.round(live * 1000) / 1000 });
    setLive(null);
    if (pos !== undefined) editor.commands.setNodeSelection(pos);
  };

  return (
    <NodeViewWrapper
      className={`bk-picture is-${align}${wraps ? ' wraps' : ''}${selected ? ' is-selected' : ''}`}
      data-picture={wraps ? align : 'block'}
      style={wraps ? { width: `${shown * 100}%` } : undefined}
      contentEditable={false}>
      <div className="bk-frame" style={{ width: wraps ? '100%' : `${shown * 100}%`, aspectRatio: ratio }}>
        <button type="button" className="bk-shot" aria-label={kind === 'video' ? 'Video' : 'Photo'} onMouseDown={(e) => e.preventDefault()} onClick={select}>
          {src ? <img src={src} alt="" draggable={false} /> : src === '' && <span className="bk-away">{kind === 'video' ? 'This video' : 'This photo'} is on another device</span>}
        </button>
        {kind === 'video' && (
          <button type="button" className="bk-play" aria-label="Play video" onMouseDown={(e) => e.preventDefault()} onClick={() => openMedia(mediaId)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
          </button>
        )}
        {selected && (
          <span className="bk-handle" role="slider" aria-label="Resize" aria-valuenow={Math.round(shown * 100)} data-no-turn onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
            <Icon name="expand" size={11} />
          </span>
        )}
      </div>
    </NodeViewWrapper>
  );
}

export const Picture = Node.create({
  name: 'picture',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes() {
    return {
      mediaId: { default: '' },
      kind: { default: 'photo' },
      ratio: { default: 1 },
      size: { default: 1 },
      align: { default: 'left' },
    };
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes)];
  },
  addNodeView() {
    return ReactNodeViewRenderer(PictureView, { stopEvent: ({ event }) => !event.type.startsWith('drag') });
  },
});

/** Sets pictures in here, in place of anything between `from` and `to`, with the first one selected. */
export function insertPicturesAt(editor: Editor, items: Placed[], range: { from: number; to: number }) {
  const at = range.from;
  editor
    .chain()
    .insertContentAt(range, items.map(pictureNode))
    .command(({ tr }) => {
      if (tr.doc.nodeAt(at)?.type.name === 'picture') tr.setSelection(NodeSelection.create(tr.doc, at));
      return true;
    })
    .run();
}
