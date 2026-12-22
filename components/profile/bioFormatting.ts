export type BioFormatAction =
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "bullets"
  | "numbered";

export interface BioMarks {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
}

export interface BioRun {
  text: string;
  marks: BioMarks;
}

const EMPTY_MARKS = (): BioMarks => ({
  bold: false,
  italic: false,
  underline: false,
  strike: false,
});

function sameMarks(a: BioMarks, b: BioMarks): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.strike === b.strike
  );
}

export function parseBioToRuns(input: string): BioRun[] {
  const runs: BioRun[] = [];

  const pushRun = (text: string, marks: BioMarks) => {
    if (!text) return;
    const prev = runs[runs.length - 1];
    if (prev && sameMarks(prev.marks, marks)) {
      prev.text += text;
    } else {
      runs.push({ text, marks: { ...marks } });
    }
  };

  const walk = (text: string, marks: BioMarks) => {
    let idx = 0;
    while (idx < text.length) {
      if (text.startsWith("***", idx)) {
        const close = text.indexOf("***", idx + 3);
        if (close !== -1) {
          walk(text.slice(idx + 3, close), {
            ...marks,
            bold: true,
            italic: true,
          });
          idx = close + 3;
          continue;
        }
      }

      if (text.startsWith("**", idx)) {
        const close = text.indexOf("**", idx + 2);
        if (close !== -1) {
          walk(text.slice(idx + 2, close), { ...marks, bold: true });
          idx = close + 2;
          continue;
        }
      }

      if (text.startsWith("__", idx)) {
        const close = text.indexOf("__", idx + 2);
        if (close !== -1) {
          walk(text.slice(idx + 2, close), { ...marks, underline: true });
          idx = close + 2;
          continue;
        }
      }

      if (text.startsWith("~~", idx)) {
        const close = text.indexOf("~~", idx + 2);
        if (close !== -1) {
          walk(text.slice(idx + 2, close), { ...marks, strike: true });
          idx = close + 2;
          continue;
        }
      }

      if (text[idx] === "*") {
        const close = text.indexOf("*", idx + 1);
        if (close !== -1) {
          walk(text.slice(idx + 1, close), { ...marks, italic: true });
          idx = close + 1;
          continue;
        }
      }

      let next = idx + 1;
      while (next < text.length && !"*_~".includes(text[next])) {
        next++;
      }
      pushRun(text.slice(idx, next), marks);
      idx = next;
    }
  };

  walk(input, EMPTY_MARKS());
  return runs;
}

export function serializeRunsToBio(runs: BioRun[]): string {
  const merged: BioRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && sameMarks(prev.marks, run.marks)) {
      prev.text += run.text;
    } else {
      merged.push({ text: run.text, marks: { ...run.marks } });
    }
  }

  return merged
    .map(({ text, marks }) => {
      let out = text;
      if (marks.strike) out = `~~${out}~~`;
      if (marks.underline) out = `__${out}__`;
      if (marks.bold && marks.italic) {
        out = `***${out}***`;
      } else if (marks.bold) {
        out = `**${out}**`;
      } else if (marks.italic) {
        out = `*${out}*`;
      }
      return out;
    })
    .join("");
}

export function getSelectionMarkState(
  text: string,
  start: number,
  end: number,
): { active: BioMarks; mixed: BioMarks } {
  const runs = parseBioToRuns(text);
  const serialized = serializeRunsToBio(runs);
  const safeStart = Math.max(0, Math.min(start, serialized.length));
  const safeEnd = Math.max(safeStart, Math.min(end, serialized.length));

  // Construye mapa de marcas por índice del texto serializado
  const charMarks: BioMarks[] = [];
  for (const r of runs) {
    const chunk = serializeRunsToBio([r]);
    for (let i = 0; i < chunk.length; i++) {
      charMarks.push(r.marks);
    }
  }

  const slice =
    safeStart === safeEnd
      ? charMarks.slice(Math.max(0, safeStart - 1), safeStart)
      : charMarks.slice(safeStart, safeEnd);

  const keys: (keyof BioMarks)[] = ["bold", "italic", "underline", "strike"];
  const active = EMPTY_MARKS();
  const mixed = EMPTY_MARKS();

  if (slice.length === 0) return { active, mixed };

  for (const key of keys) {
    const trueCount = slice.filter((m) => m[key]).length;
    active[key] = trueCount === slice.length;
    mixed[key] = trueCount > 0 && trueCount < slice.length;
  }

  return { active, mixed };
}

export function toggleBioFormat(
  text: string,
  start: number,
  end: number,
  action: Exclude<BioFormatAction, "bullets" | "numbered">,
): { nextText: string; selectionStart: number; selectionEnd: number } {
  const safeStart = Math.max(0, Math.min(start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(end, text.length));

  if (safeStart === safeEnd) {
    const markToken: Record<typeof action, string> = {
      bold: "**",
      italic: "*",
      underline: "__",
      strike: "~~",
    };
    const token = markToken[action];
    const nextText = `${text.slice(0, safeStart)}${token}${token}${text.slice(safeEnd)}`;
    const cursor = safeStart + token.length;
    return { nextText, selectionStart: cursor, selectionEnd: cursor };
  }

  const selected = text.slice(safeStart, safeEnd);
  const runs = parseBioToRuns(selected);
  const allHaveMark = runs.length > 0 && runs.every((r) => r.marks[action]);

  const nextRuns = runs.map((r) => ({
    text: r.text,
    marks: { ...r.marks, [action]: !allHaveMark },
  }));

  const nextSelected = serializeRunsToBio(nextRuns);
  const nextText = `${text.slice(0, safeStart)}${nextSelected}${text.slice(safeEnd)}`;

  return {
    nextText,
    selectionStart: safeStart,
    selectionEnd: safeStart + nextSelected.length,
  };
}