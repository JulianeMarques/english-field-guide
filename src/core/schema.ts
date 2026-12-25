/* The contract every answer has to follow: one sentence in, a status, the
   corrected sentence, the mistakes with their rule, and a short exercise.
   It is a plain JSON Schema object (a subset of draft 2020-12) so the same
   document can be given to a model provider and to the validator next door. */

export type SchemaType = 'object' | 'string' | 'number' | 'integer' | 'boolean' | 'array';

export type SchemaNode = {
    type: SchemaType;
    description?: string;
    properties?: Record<string, SchemaNode>;
    required?: string[];
    additionalProperties?: false;
    items?: SchemaNode;
    enum?: readonly string[];
    pattern?: string;
    minimum?: number;
    maximum?: number;
    minLength?: number;
    maxLength?: number;
};

export const SCHEMA_ID = 'english-field-guide/correction.v2';

/* One vocabulary for the categories, shared by the prompt, the schema, the
   evaluation set and the score. A category the model invents is a schema
   failure, not a new label. */
export const CATEGORIES = [
    'article',
    'preposition',
    'verb_tense',
    'verb_form',
    'subject_verb_agreement',
    'plural',
    'word_order',
    'word_choice',
    'false_friend',
    'countability',
    'comparative',
    'pronoun',
    'auxiliary',
    'gerund_infinitive',
    'spelling',
    'punctuation',
    'other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type AnswerError = {
    span: string;
    category: Category;
    rule: string;
};

export type Exercise = {
    question: string;
    answer: string;
};

export type Status = 'error' | 'correct' | 'off_topic';

export type Answer = {
    status: Status;
    corrected: string;
    errors: AnswerError[];
    exercise: Exercise;
};

export const MAX_SENTENCE = 300;
export const MAX_CORRECTED = 400;
export const MAX_ERRORS = 5;

export const RESPONSE_SCHEMA: SchemaNode = {
    type: 'object',
    additionalProperties: false,
    required: ['status', 'corrected', 'errors', 'exercise'],
    properties: {
        status: {
            type: 'string',
            enum: ['error', 'correct', 'off_topic'],
            description: 'error when the sentence has a mistake, correct when it does not, off_topic when the text is not an English sentence to correct',
        },
        corrected: {
            type: 'string',
            maxLength: MAX_CORRECTED,
            description: 'The sentence with the mistakes fixed; the sentence unchanged when status is correct; empty when status is off_topic',
        },
        errors: {
            type: 'array',
            description: 'One entry per mistake, empty unless status is error',
            items: {
                type: 'object',
                additionalProperties: false,
                required: ['span', 'category', 'rule'],
                properties: {
                    span: {
                        type: 'string',
                        minLength: 1,
                        maxLength: 120,
                        description: 'The shortest piece of the original sentence that is wrong',
                    },
                    category: {
                        type: 'string',
                        enum: CATEGORIES,
                        description: 'The category the mistake belongs to',
                    },
                    rule: {
                        type: 'string',
                        minLength: 1,
                        maxLength: 200,
                        description: 'The rule behind the correction, in one sentence',
                    },
                },
            },
        },
        exercise: {
            type: 'object',
            additionalProperties: false,
            required: ['question', 'answer'],
            description: 'One short exercise that practises the rule; both fields empty unless status is error',
            properties: {
                question: {
                    type: 'string',
                    maxLength: MAX_SENTENCE,
                    description: 'An English sentence with one gap, written as ___',
                },
                answer: {
                    type: 'string',
                    maxLength: 60,
                    description: 'Only the words that fill the gap',
                },
            },
        },
    },
};
