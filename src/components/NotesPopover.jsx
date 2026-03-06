import { useState, useRef, useEffect } from 'react';

export default function NotesPopover({ notes, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        className="text-[0.55rem] opacity-40 hover:opacity-100 transition-opacity px-1"
        onClick={() => setOpen(!open)}
        title="Notes"
      >
        {notes ? '\u2709' : '\u270E'}
      </button>
      {open && (
        <div className="notes-popover" style={{ bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '4px' }}>
          <textarea
            value={notes}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Add notes..."
            autoFocus
          />
        </div>
      )}
    </div>
  );
}
