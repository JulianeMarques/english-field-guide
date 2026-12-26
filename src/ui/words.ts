/* The words of the help on the page. They follow the language chosen for the
   rules, because a beginner has to understand them first. */

import { MAX_SENTENCE } from '../core/schema';
import type { Language } from '../prompt/language';

export type GuideText = {
    how: string;
    steps: string[];
    what: string;
    yes: { text: string; example: string }[];
    no: string;
    care: string;
};

export const GUIDE: Record<Language, GuideText> = {
    'pt-BR': {
        how: 'Como usar',
        steps: [
            'Escreva uma frase em inglês, do seu jeito, mesmo com dúvida.',
            'Leia a correção e a regra que explica o erro.',
            'Complete a lacuna. Cada acerto sobe um trecho da trilha, e o quinto acorda o vulcão.',
        ],
        what: 'O que posso escrever',
        yes: [
            { text: 'Uma frase sobre o seu dia', example: 'I live here since May.' },
            { text: 'Uma pergunta: eu confiro o inglês, mas não respondo', example: 'Where you saw the owl?' },
            { text: 'Uma frase que você acha que está certa', example: 'The turtles come back every year.' },
        ],
        no: `Uma frase por vez, com até ${MAX_SENTENCE} caracteres. Não traduzo, não escrevo textos por você e não corrijo frases em português.`,
        care: 'A correção é automática e pode errar. Se uma regra parecer estranha, confira com um professor ou em uma gramática. Sua frase sai do navegador para ser corrigida, então não escreva dados pessoais.',
    },
    en: {
        how: 'How it works',
        steps: [
            'Write one sentence in English, your own way, even if you are not sure.',
            'Read the correction and the rule behind it.',
            'Fill the gap. Each right answer takes you one stop up the trail, and the fifth wakes the volcano.',
        ],
        what: 'What you can write',
        yes: [
            { text: 'A sentence about your day', example: 'I live here since May.' },
            { text: 'A question: I check the English, but I do not answer it', example: 'Where you saw the owl?' },
            { text: 'A sentence you think is right', example: 'The turtles come back every year.' },
        ],
        no: `One sentence at a time, up to ${MAX_SENTENCE} characters. I do not translate, write texts for you or correct other languages.`,
        care: 'The correction is automatic and can be wrong. If a rule looks strange, check it with a teacher or a grammar book. Your sentence leaves the browser to be checked, so leave out personal details.',
    },
};
