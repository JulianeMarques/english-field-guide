/* Which words of the correction are new. Compares word by word, so the screen
   can point at the change without asking the model for positions. */

export type Piece = { text: string; changed: boolean };

export function markChanges(before: string, after: string): Piece[] {
    const a = before.trim().split(/\s+/);
    const b = after.trim().split(/\s+/);

    /* common[i][j]: length of the longest common run of words from a[i], b[j] on. */
    const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    const at = (i: number, j: number) => common[i]?.[j] ?? 0;
    for (let i = a.length - 1; i >= 0; i -= 1) {
        for (let j = b.length - 1; j >= 0; j -= 1) {
            common[i]![j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
        }
    }

    const pieces: Piece[] = [];
    let i = 0;
    b.forEach((word, j) => {
        while (i < a.length && a[i] !== word && at(i + 1, j) >= at(i, j + 1)) i += 1;
        const changed = a[i] !== word;
        if (!changed) i += 1;
        const last = pieces.at(-1);
        if (last && last.changed === changed) last.text += ` ${word}`;
        else pieces.push({ text: word, changed });
    });
    return pieces;
}
