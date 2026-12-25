/* What was studied today, newest first. A row opens to show the rule again. */

import type { Entry } from '../day/day';

type Props = { entries: Entry[]; busy: boolean; onPractise: (index: number) => void };

export function History({ entries, busy, onPractise }: Props) {
    if (entries.length === 0) return null;
    return (
        <section className="history">
            <h2>Today</h2>
            {entries.map((entry, index) => {
                const { answer, sentence, practised } = entry;
                const done = practised || answer.status === 'correct';
                return (
                    <details key={sentence}>
                        <summary>
                            <svg viewBox="0 0 18 18" role="img" aria-label={done ? 'Done' : 'To practise'}>
                                {done ? <path d="m3 9.5 4 4 8-9" /> : <circle cx="9" cy="9" r="6" />}
                            </svg>
                            <span>{answer.corrected}</span>
                        </summary>
                        <div className="more">
                            {answer.status === 'correct' ? <p>Correct as you wrote it.</p> : <p>You wrote: {sentence}</p>}
                            {answer.errors.map((error, at) => (
                                <p key={at}>{error.rule}</p>
                            ))}
                            {practised && (
                                <p>
                                    {answer.exercise.question} ({answer.exercise.answer})
                                </p>
                            )}
                            {!done && (
                                <button type="button" disabled={busy} onClick={() => onPractise(index)}>
                                    Practise now
                                </button>
                            )}
                        </div>
                    </details>
                );
            })}
        </section>
    );
}
