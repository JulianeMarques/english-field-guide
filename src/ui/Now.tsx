/* One thing at a time: write, wait, read the correction, or practise it. */

import { useEffect, useRef, useState, type Dispatch, type FormEvent } from 'react';
import { MAX_SENTENCE } from '../core/schema';
import { STOPS, type Action, type Day, type Entry, type Notice } from '../day/day';
import { markChanges } from '../day/marks';

type Props = {
    day: Day;
    stop: number;
    samples: boolean;
    dispatch: Dispatch<Action>;
    send: (sentence: string) => void;
    onExample: () => void;
};

const UNAVAILABLE = import.meta.env.DEV
    ? 'The model is not answering. Is Ollama running?'
    : 'The model has no more answers for now. Try again later.';

function noticeText(notice: Notice, stop: number, samples: boolean): string {
    switch (notice) {
        case 'right':
            return stop === STOPS ? 'You reached the top.' : `Right. ${STOPS - stop} more to the top.`;
        case 'wrong':
            return 'Not yet. Try again.';
        case 'off_topic':
            return 'I only help with English sentences.';
        case 'bad_request':
            return `Write one sentence, up to ${MAX_SENTENCE} characters.`;
        case 'no_valid_answer':
            return 'I could not check this one. Try again or change the sentence.';
        case 'unavailable':
            return samples ? 'Without a model, only the examples have answers.' : UNAVAILABLE;
        case 'slow':
            return 'This is taking too long. Your sentence is still here, so try again.';
        case 'too_many':
            return 'That was fast. Wait a minute and try again.';
    }
}

export function Now({ day, stop, samples, dispatch, send, onExample }: Props) {
    const { step, current, notice } = day;
    const box = useRef<HTMLElement>(null);
    const shown = useRef({ step, current });

    /* Keyboard and screen reader users follow the step, but the page does not
       open with a focused field (or a phone keyboard). */
    useEffect(() => {
        if (shown.current.step === step && shown.current.current === current) return;
        shown.current = { step, current };
        box.current?.querySelector<HTMLElement>('textarea, input, button')?.focus({ preventScroll: true });
    }, [step, current]);

    return (
        <section className="now" ref={box}>
            <p className="notice" role="status">
                {notice && noticeText(notice, stop, samples)}
            </p>
            {step === 'write' && <Write draft={day.draft} dispatch={dispatch} send={send} onExample={onExample} />}
            {step === 'wait' && (
                <>
                    <p className="big">{day.draft}</p>
                    <p className="dots" role="status">
                        <span className="hidden">Checking</span>
                        <i />
                        <i />
                        <i />
                    </p>
                </>
            )}
            {step === 'read' && current && <Read entry={current} dispatch={dispatch} />}
            {step === 'practise' && current && <Practise entry={current} dispatch={dispatch} />}
        </section>
    );
}

function Write({ draft, dispatch, send, onExample }: { draft: string } & Pick<Props, 'dispatch' | 'send' | 'onExample'>) {
    const area = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        const element = area.current;
        if (!element) return;
        element.style.height = 'auto';
        element.style.height = `${element.scrollHeight + 2}px`;
    }, [draft]);

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                send(draft);
            }}
        >
            <label className="hidden" htmlFor="sentence">
                Your sentence in English
            </label>
            <textarea
                id="sentence"
                ref={area}
                rows={1}
                maxLength={MAX_SENTENCE}
                placeholder="Write one sentence in English"
                value={draft}
                onChange={(event) => dispatch({ type: 'draft', text: event.target.value })}
                onKeyDown={(event) => {
                    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    send(draft);
                }}
            />
            <div className="actions">
                <button className="main">Check</button>
                <button type="button" className="quiet" onClick={onExample}>
                    Use an example
                </button>
            </div>
        </form>
    );
}

function Read({ entry, dispatch }: { entry: Entry } & Pick<Props, 'dispatch'>) {
    const { answer, sentence } = entry;
    if (answer.status === 'correct') {
        return (
            <>
                <p className="big">{sentence}</p>
                <p className="rule">This sentence is correct.</p>
                <div className="actions">
                    <button type="button" className="main" onClick={() => dispatch({ type: 'later' })}>
                        New sentence
                    </button>
                </div>
            </>
        );
    }
    return (
        <>
            <p className="big">
                {markChanges(sentence, answer.corrected).map((piece, index) => (
                    <span key={index}>
                        {index > 0 && ' '}
                        {piece.changed ? <em>{piece.text}</em> : piece.text}
                    </span>
                ))}
            </p>
            {answer.errors.map((error, index) => (
                <p className="rule" key={index}>
                    {error.rule}
                </p>
            ))}
            <div className="actions">
                <button type="button" className="main" onClick={() => dispatch({ type: 'practise' })}>
                    Practise
                </button>
                <button type="button" className="quiet" onClick={() => dispatch({ type: 'later' })}>
                    Later
                </button>
            </div>
        </>
    );
}

function Practise({ entry, dispatch }: { entry: Entry } & Pick<Props, 'dispatch'>) {
    const [gap, setGap] = useState('');
    const input = useRef<HTMLInputElement>(null);

    function check(event: FormEvent) {
        event.preventDefault();
        if (gap.trim() !== '') dispatch({ type: 'try', gap });
        input.current?.select();
    }

    return (
        <form onSubmit={check}>
            <label className="big" htmlFor="gap">
                {entry.answer.exercise.question}
            </label>
            <input
                id="gap"
                ref={input}
                value={gap}
                placeholder="Fill the gap"
                autoComplete="off"
                autoCapitalize="off"
                onChange={(event) => setGap(event.target.value)}
            />
            <div className="actions">
                <button className="main">Check</button>
                <button type="button" className="quiet" onClick={() => dispatch({ type: 'rule' })}>
                    See the rule
                </button>
            </div>
        </form>
    );
}
