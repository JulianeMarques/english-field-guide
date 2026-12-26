import { useEffect, useReducer, useRef } from 'react';
import { climbed, dateKey, reduce, restoreDay, STOPS, type Day } from '../day/day';
import type { Ask } from './ask';
import { EXAMPLES } from './examples';
import { Guide } from './Guide';
import { History } from './History';
import { Now } from './Now';
import { Volcano } from './Volcano';

const KEY = 'english-field-guide/day';

function load(): Day {
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(KEY);
    } catch {
        /* storage can be blocked: the day then lives in memory */
    }
    return restoreDay(saved, dateKey(new Date()));
}

export function App({ ask, samples }: { ask: Ask; samples: boolean }) {
    const [day, dispatch] = useReducer(reduce, null, load);
    const stop = climbed(day);
    const seen = useRef(day.entries.length);

    useEffect(() => {
        try {
            localStorage.setItem(KEY, JSON.stringify(day));
        } catch {
            /* same as above */
        }
    }, [day]);

    useEffect(() => {
        const check = () => dispatch({ type: 'date', date: dateKey(new Date()) });
        window.addEventListener('focus', check);
        return () => window.removeEventListener('focus', check);
    }, []);

    /* What is new is at the top, so go there when a sentence is filed or resumed. */
    useEffect(() => {
        if (seen.current !== day.entries.length) window.scrollTo({ top: 0 });
        seen.current = day.entries.length;
    }, [day.entries.length]);

    async function send(sentence: string) {
        if (sentence.trim() === '' || day.step === 'wait') return;
        dispatch({ type: 'send', sentence });
        const reply = await ask(sentence.trim(), day.lang);
        dispatch(reply.ok ? { type: 'answer', answer: reply.answer } : { type: 'fail', notice: reply.reason });
    }

    const studied = new Set(day.entries.filter((entry) => entry.practised).map((entry) => entry.sentence));
    const example = EXAMPLES.find((text) => !studied.has(text)) ?? EXAMPLES[0];
    const portuguese = day.lang === 'pt-BR';

    return (
        <>
            <section className={stop === STOPS ? 'scene erupting' : 'scene'} aria-label={`Your climb today: stop ${stop} of ${STOPS}`}>
                <header>
                    <h1>English Field Guide</h1>
                    <button
                        type="button"
                        aria-label={`Rules in ${portuguese ? 'Portuguese' : 'English'}. Change language`}
                        onClick={() => dispatch({ type: 'lang', lang: portuguese ? 'en' : 'pt-BR' })}
                    >
                        {portuguese ? 'Português' : 'English'}
                    </button>
                </header>
                <Volcano stop={stop} />
            </section>
            <main>
                <Now day={day} stop={stop} samples={samples} dispatch={dispatch} send={send} onExample={() => send(example)} />
                <History entries={day.entries} busy={day.step === 'wait'} onPractise={(index) => dispatch({ type: 'resume', index })} />
                <Guide lang={day.lang} start={day.step === 'write' && day.entries.length === 0} />
                {samples && <p className="about">Sample answers, no model connected.</p>}
            </main>
        </>
    );
}
