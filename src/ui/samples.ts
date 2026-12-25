/* Written answers for the example sentences, so the screen can be tried
   without a model: npm run dev:samples */

import type { Answer, AnswerError, Exercise } from '../core/schema';
import type { Language } from '../prompt/language';
import type { Ask } from './ask';
import { EXAMPLES } from './examples';

type Mistake = Omit<AnswerError, 'rule'> & { rule: Record<Language, string> };
type Sample = { corrected: string; errors: Mistake[]; exercise: Exercise };

export const SAMPLES: Record<(typeof EXAMPLES)[number], Sample> = {
    'I have 20 years and I want to climb a volcano.': {
        corrected: 'I am 20 years old and I want to climb a volcano.',
        errors: [
            {
                span: 'have 20 years',
                category: 'verb_form',
                rule: { 'pt-BR': 'Para idade, o inglês usa be, e não have.', en: 'For age, English uses be, not have.' },
            },
        ],
        exercise: { question: 'My hiking boots ___ ten years old.', answer: 'are' },
    },
    'Yesterday we see two condor above the trail.': {
        corrected: 'Yesterday we saw two condors above the trail.',
        errors: [
            {
                span: 'see',
                category: 'verb_tense',
                rule: {
                    'pt-BR': 'Yesterday indica um momento terminado, então o verbo vai para o passado: see vira saw.',
                    en: 'Yesterday is a finished time, so the verb goes in the past: see becomes saw.',
                },
            },
            {
                span: 'condor',
                category: 'plural',
                rule: {
                    'pt-BR': 'Depois de um número maior que um, o substantivo vai para o plural.',
                    en: 'After a number above one, the noun is plural.',
                },
            },
        ],
        exercise: { question: 'Last night she ___ (see) an owl.', answer: 'saw' },
    },
    'The hike depends of the weather.': {
        corrected: 'The hike depends on the weather.',
        errors: [
            {
                span: 'of',
                category: 'preposition',
                rule: { 'pt-BR': 'O verbo depend pede on, e não of.', en: 'The verb depend takes on, not of.' },
            },
        ],
        exercise: { question: 'Our water depends ___ the rain.', answer: 'on' },
    },
    'She always is the first to wake up.': {
        corrected: 'She is always the first to wake up.',
        errors: [
            {
                span: 'always is',
                category: 'word_order',
                rule: { 'pt-BR': 'Com o verbo be, always vem depois do verbo.', en: 'With the verb be, always comes after the verb.' },
            },
        ],
        exercise: { question: 'The summit ___ (always / is) cold.', answer: 'is always' },
    },
    'We arrived to the top before sunrise.': {
        corrected: 'We arrived at the top before sunrise.',
        errors: [
            {
                span: 'to',
                category: 'preposition',
                rule: {
                    'pt-BR': 'Com arrive, use at para um ponto e in para uma cidade ou país. Nunca to.',
                    en: 'With arrive, use at for a point and in for a city or country. Never to.',
                },
            },
        ],
        exercise: { question: 'They arrived ___ the crater at noon.', answer: 'at' },
    },
};

export function sampleAnswer(sentence: string, lang: Language): Answer | null {
    const example = EXAMPLES.find((text) => text === sentence);
    if (!example) return null;
    const { corrected, errors, exercise } = SAMPLES[example];
    return { status: 'error', corrected, exercise, errors: errors.map((error) => ({ ...error, rule: error.rule[lang] })) };
}

export const askSamples: Ask = async (sentence, lang) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    const answer = sampleAnswer(sentence, lang);
    return answer ? { ok: true, answer } : { ok: false, reason: 'unavailable' };
};
