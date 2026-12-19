((DC) => {
  'use strict';

  /** Snap minutes to the nearest grid step within bounds. */
  function snapMinutes(min, step, minBound = 0, maxBound = 1440) {
    const snapped = Math.round(min / step) * step;
    return Math.max(minBound, Math.min(maxBound, snapped));
  }

  /** Convert minutes from midnight to Y pixel offset inside the grid canvas. */
  function minutesToPx(min, dayStartHour, hourHeight) {
    return ((min - dayStartHour * 60) / 60) * hourHeight;
  }

  /** Convert a Y pixel offset inside the grid canvas to snapped minutes from midnight. */
  function pxToSnappedMinutes(px, dayStartHour, dayEndHour, hourHeight, snapStep) {
    const rawMin = dayStartHour * 60 + (px / hourHeight) * 60;
    return snapMinutes(rawMin, snapStep, dayStartHour * 60, dayEndHour * 60);
  }

  /** Format minutes from midnight as 12h ("9:30 AM") or 24h ("09:30"). */
  function formatMinutes(totalMin, clockFormat = '12h') {
    const clamped = Math.max(0, Math.min(1440, Math.round(totalMin)));
    const h24 = Math.floor(clamped / 60) % 24;
    const m = clamped % 60;
    const mm = String(m).padStart(2, '0');

    if (clockFormat === '24h') {
      if (clamped === 1440) return '24:00';
      return `${String(h24).padStart(2, '0')}:${mm}`;
    }

    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${mm} ${period}`;
  }

  /** Format hour label for the time gutter. */
  function formatHourLabel(hour, clockFormat = '12h') {
    if (clockFormat === '24h') return `${String(hour).padStart(2, '0')}:00`;
    if (hour === 0 || hour === 24) return '12 AM';
    if (hour === 12) return '12 PM';
    return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
  }

  /** Convert minutes to "HH:MM" for <input type="time">. */
  function minutesToTimeInput(min) {
    const clamped = Math.max(0, Math.min(1439, Math.round(min)));
    const h = String(Math.floor(clamped / 60)).padStart(2, '0');
    const m = String(clamped % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  /** Parse "HH:MM" from <input type="time"> to minutes from midnight. */
  function timeInputToMinutes(val) {
    if (!val || !val.includes(':')) return 0;
    const [h, m] = val.split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }

  /** Human-readable duration like "45m" or "1h 30m". */
  function formatDuration(mins) {
    const m = Math.max(0, Math.round(mins));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h === 0) return `${rem}m`;
    if (rem === 0) return `${h}h`;
    return `${h}h ${rem}m`;
  }

  /**
   * Compute side-by-side column layout for overlapping blocks.
   * Groups connected overlapping intervals into clusters and assigns each block
   * a column index and total columns in its cluster.
   */
  function computeOverlapLayout(blocks) {
    if (!blocks.length) return [];

    const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
    const placed = [];
    let cluster = [];
    let clusterEnd = -1;

    const flushCluster = () => {
      if (!cluster.length) return;
      const colEnds = [];
      const assigned = [];

      for (const blk of cluster) {
        let colIdx = colEnds.findIndex((end) => end <= blk.startMin);
        if (colIdx === -1) {
          colIdx = colEnds.length;
          colEnds.push(blk.endMin);
        } else {
          colEnds[colIdx] = blk.endMin;
        }
        assigned.push({ block: blk, colIdx });
      }

      const totalCols = colEnds.length;
      for (const item of assigned) {
        placed.push({ ...item, totalCols });
      }
      cluster = [];
      clusterEnd = -1;
    };

    for (const blk of sorted) {
      if (cluster.length === 0 || blk.startMin < clusterEnd) {
        cluster.push(blk);
        clusterEnd = Math.max(clusterEnd, blk.endMin);
      } else {
        flushCluster();
        cluster.push(blk);
        clusterEnd = blk.endMin;
      }
    }
    flushCluster();

    return placed;
  }

  /** Find the earliest free slot of `durationMin` within the visible day window. */
  function findNextFreeSlot(blocks, durationMin, dayStartHour, dayEndHour, snapStep, preferredStartMin = null) {
    const minStart = dayStartHour * 60;
    const maxEnd = dayEndHour * 60;
    const startFrom = preferredStartMin !== null
      ? Math.max(minStart, snapMinutes(preferredStartMin, snapStep, minStart, maxEnd - durationMin))
      : minStart;

    const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin);

    for (let candidate = startFrom; candidate + durationMin <= maxEnd; candidate += snapStep) {
      const candidateEnd = candidate + durationMin;
      const overlaps = sorted.some((b) => b.startMin < candidateEnd && b.endMin > candidate);
      if (!overlaps) return { startMin: candidate, endMin: candidateEnd };
    }

    return {
      startMin: minStart,
      endMin: Math.min(maxEnd, minStart + durationMin)
    };
  }

  DC.layout = {
    snapMinutes,
    minutesToPx,
    pxToSnappedMinutes,
    formatMinutes,
    formatHourLabel,
    minutesToTimeInput,
    timeInputToMinutes,
    formatDuration,
    computeOverlapLayout,
    findNextFreeSlot
  };
})(window.DayCraft = window.DayCraft || {});
