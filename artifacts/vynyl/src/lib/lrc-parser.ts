export interface LyricLine {
  timeMs: number;
  text: string;
}

export function parseLrc(lrc: string): LyricLine[] {
  const lines = lrc.split('\n');
  const result: LyricLine[] = [];
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;

  for (const line of lines) {
    const match = timeRegex.exec(line);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      let msStr = match[3];
      if (msStr.length === 2) {
        msStr += '0'; // convert centiseconds to milliseconds
      }
      const ms = parseInt(msStr, 10);
      
      const timeMs = minutes * 60000 + seconds * 1000 + ms;
      const text = line.replace(timeRegex, '').trim();
      
      result.push({ timeMs, text });
    }
  }

  // Sort by time just in case
  return result.sort((a, b) => a.timeMs - b.timeMs);
}
