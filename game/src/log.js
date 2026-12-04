// Starlight Survey — the survey log: everything the pilot found.
// One job: keep a capped, timestamped list of discoveries for the HUD.

/** A fresh log with its opening entry. */
export function createLog() {
  return {
    entries: [
      { sol: 1, text: 'Departed Hearth Station. Sector Kestrel-9 ahead.', kind: 'info' },
    ],
  };
}

/** Add an entry; the log keeps the newest 8. */
export function addLog(log, sol, text, kind) {
  log.entries.push({ sol, text, kind: kind || 'info' });
  while (log.entries.length > 8) log.entries.shift();
}

/** How many discoveries (scans and finds) the log holds. */
export function discoveryCount(log) {
  return log.entries.filter((e) => e.kind === 'find' || e.kind === 'scan').length;
}

/** The newest entry, for the one-line ticker under the HUD. */
export function latestEntry(log) {
  return log.entries[log.entries.length - 1] || null;
}
