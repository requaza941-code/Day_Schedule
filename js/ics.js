((DC) => {
  'use strict';

  function escapeICS(text) {
    return String(text || '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function formatICSTimestamp(dateISO, minutes) {
    const [y, m, d] = dateISO.split('-');
    const clamped = Math.max(0, Math.min(1440, Math.round(minutes)));
    const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
    const mm = String(clamped % 60).padStart(2, '0');
    return `${y}${m}${d}T${hh}${mm}00`;
  }

  /** Generate an RFC 5545 iCalendar string for a single day's blocks. */
  function buildDayICS(dateISO, blocks, categories) {
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//DayCraft//Daily Schedule//EN',
      'CALSCALE:GREGORIAN'
    ];

    for (const blk of blocks) {
      const descParts = [];
      if (blk.notes) descParts.push(blk.notes);
      if (blk.subtasks?.length) {
        descParts.push(blk.subtasks.map((s) => `${s.done ? '[x]' : '[ ]'} ${s.text}`).join('\n'));
      }

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${blk.id}@daycraft.local`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`DTSTART:${formatICSTimestamp(dateISO, blk.startMin)}`);
      lines.push(`DTEND:${formatICSTimestamp(dateISO, blk.endMin)}`);
      lines.push(`SUMMARY:${escapeICS(blk.title)}`);
      const catName = catMap.get(blk.categoryId);
      if (catName) lines.push(`CATEGORIES:${escapeICS(catName)}`);
      if (descParts.length) lines.push(`DESCRIPTION:${escapeICS(descParts.join('\n\n'))}`);
      lines.push('END:VEVENT');
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  /** Trigger a browser file download from text content. */
  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Parse and validate an imported JSON backup file. */
  function parseBackupJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    return DC.state.sanitizeState(parsed);
  }

  DC.ics = { buildDayICS, downloadTextFile, parseBackupJSON };
})(window.DayCraft = window.DayCraft || {});
