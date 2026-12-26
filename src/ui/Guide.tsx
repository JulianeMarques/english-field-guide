/* How to use the page. The steps are open while the day is empty,
   then both parts wait closed under what was studied. */

import type { Language } from '../prompt/language';
import { GUIDE } from './words';

export function Guide({ lang, start }: { lang: Language; start: boolean }) {
    const { how, steps, what, yes, no, care } = GUIDE[lang];
    return (
        <section className="guide" lang={lang}>
            <details key={String(start)} open={start}>
                <summary>{how}</summary>
                <ol>
                    {steps.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
            </details>
            <details>
                <summary>{what}</summary>
                <ul>
                    {yes.map(({ text, example }) => (
                        <li key={example}>
                            {text} <q lang="en">{example}</q>
                        </li>
                    ))}
                </ul>
                <p>{no}</p>
                <p>{care}</p>
            </details>
        </section>
    );
}
