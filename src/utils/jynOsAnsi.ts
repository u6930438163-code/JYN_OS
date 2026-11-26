export type AnsiColor =
  | 'default'
  | 'cyan'
  | 'green'
  | 'yellow'
  | 'red'
  | 'magenta'
  | 'blue'
  | 'white'
  | 'gray';

export interface AnsiSegment {
  text: string;
  color: AnsiColor;
  bold: boolean;
  dim: boolean;
}

const ANSI_SGR_REGEX = /\x1b\[([0-9;]*)m/g;

function mapSgrColor(code: number): AnsiColor | null {
  switch (code) {
    case 30:
    case 90:
      return 'gray';
    case 31:
    case 91:
      return 'red';
    case 32:
    case 92:
      return 'green';
    case 33:
    case 93:
      return 'yellow';
    case 34:
    case 94:
      return 'blue';
    case 35:
    case 95:
      return 'magenta';
    case 36:
    case 96:
      return 'cyan';
    case 37:
    case 97:
      return 'white';
    case 39:
      return 'default';
    default:
      return null;
  }
}

export function stripAnsi(input: string): string {
  if (!input) return '';
  return input.replace(ANSI_SGR_REGEX, '');
}

export function parseAnsiSegments(input: string): AnsiSegment[] {
  if (!input) return [];
  const segments: AnsiSegment[] = [];
  let color: AnsiColor = 'default';
  let bold = false;
  let dim = false;
  let lastIndex = 0;

  ANSI_SGR_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ANSI_SGR_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: input.slice(lastIndex, match.index),
        color,
        bold,
        dim,
      });
    }
    const rawCodes = match[1];
    const codes = rawCodes ? rawCodes.split(';').map((c) => Number.parseInt(c, 10)) : [0];
    for (const code of codes) {
      if (Number.isNaN(code) || code === 0) {
        color = 'default';
        bold = false;
        dim = false;
      } else if (code === 1) {
        bold = true;
      } else if (code === 2) {
        dim = true;
      } else if (code === 22) {
        bold = false;
        dim = false;
      } else {
        const mapped = mapSgrColor(code);
        if (mapped) color = mapped;
      }
    }
    lastIndex = ANSI_SGR_REGEX.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      text: input.slice(lastIndex),
      color,
      bold,
      dim,
    });
  }

  return segments;
}

export function normalizeJynOsCommand(raw: string): string {
  const cleaned = raw.replace(/[\r\n\0]+/g, ' ').trim();
  return cleaned.slice(0, 2000);
}
