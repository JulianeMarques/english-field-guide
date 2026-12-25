/* What goes back to the model when an answer is refused: one line per problem,
   in path order, with no extra advice. */

import type { Issue } from './validate';

export type RepairOptions = {
    attempt: number;
    maxAttempts: number;
    schemaId?: string;
};

const ORDER: Issue['keyword'][] = [
    'required',
    'type',
    'additionalProperties',
    'enum',
    'pattern',
    'minimum',
    'maximum',
    'minLength',
    'maxLength',
];

export function sortIssues(issues: Issue[]): Issue[] {
    return [...issues].sort((a, b) => {
        if (a.path !== b.path) return a.path < b.path ? -1 : 1;
        return ORDER.indexOf(a.keyword) - ORDER.indexOf(b.keyword);
    });
}

export function issueLine(issue: Issue, index: number): string {
    return `${index + 1}. ${issue.path} ${issue.message}.`;
}

export function buildRepairMessage(problems: string[], options: RepairOptions): string {
    const heading =
        problems.length === 1
            ? 'Your previous answer did not match the schema (1 problem).'
            : `Your previous answer did not match the schema (${problems.length} problems).`;
    const target = options.schemaId ? ` the ${options.schemaId} object` : ' the object';
    return [
        heading,
        `Return${target} again with these fixed, and change nothing else:`,
        '',
        ...problems,
        '',
        'Answer with the JSON object only: no prose, no code fence, no explanation.',
        `This is attempt ${options.attempt + 1} of ${options.maxAttempts}.`,
    ].join('\n');
}
