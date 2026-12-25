/* A validator for the subset of JSON Schema this project uses. No dependencies:
   the rules are the ones a provider's structured-output mode enforces, written
   so that a failure is a sentence a repair prompt can carry back to the model. */

import type { SchemaNode } from './schema';

export type Keyword =
    | 'type'
    | 'required'
    | 'additionalProperties'
    | 'enum'
    | 'pattern'
    | 'minimum'
    | 'maximum'
    | 'minLength'
    | 'maxLength';

export type Issue = {
    path: string;
    keyword: Keyword;
    message: string;
};

export type Validation = {
    valid: boolean;
    issues: Issue[];
};

function describe(value: unknown): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'an array';
    if (typeof value === 'string') {
        const shown = value.length > 26 ? `${value.slice(0, 26)}...` : value;
        return `the string "${shown}"`;
    }
    if (typeof value === 'number') return `the number ${value}`;
    if (typeof value === 'boolean') return `the value ${value}`;
    if (typeof value === 'object') return 'an object';
    return `a ${typeof value}`;
}

function matchesType(type: SchemaNode['type'], value: unknown): boolean {
    switch (type) {
        case 'object':
            return typeof value === 'object' && value !== null && !Array.isArray(value);
        case 'array':
            return Array.isArray(value);
        case 'string':
            return typeof value === 'string';
        case 'boolean':
            return typeof value === 'boolean';
        case 'number':
            return typeof value === 'number' && Number.isFinite(value);
        case 'integer':
            return typeof value === 'number' && Number.isInteger(value);
    }
}

function checkNode(node: SchemaNode, value: unknown, path: string, issues: Issue[]): void {
    if (!matchesType(node.type, value)) {
        issues.push({
            path,
            keyword: 'type',
            message: `must be ${node.type === 'integer' ? 'a whole number' : `a ${node.type}`}, found ${describe(value)}`,
        });
        return;
    }

    if (node.enum && typeof value === 'string' && !node.enum.includes(value)) {
        issues.push({
            path,
            keyword: 'enum',
            message: `must be one of ${node.enum.join(', ')}; found "${value}"`,
        });
    }

    if (typeof value === 'string') {
        if (node.minLength !== undefined && value.length < node.minLength) {
            issues.push({ path, keyword: 'minLength', message: `must be at least ${node.minLength} characters, found ${value.length}` });
        }
        if (node.maxLength !== undefined && value.length > node.maxLength) {
            issues.push({ path, keyword: 'maxLength', message: `must be ${node.maxLength} characters or fewer, found ${value.length}` });
        }
        if (node.pattern && !new RegExp(node.pattern).test(value)) {
            issues.push({ path, keyword: 'pattern', message: `must match the pattern ${node.pattern}; found "${value}"` });
        }
    }

    if (typeof value === 'number') {
        if (node.minimum !== undefined && value < node.minimum) {
            issues.push({ path, keyword: 'minimum', message: `must be ${node.minimum} or more, found ${value}` });
        }
        if (node.maximum !== undefined && value > node.maximum) {
            issues.push({ path, keyword: 'maximum', message: `must be ${node.maximum} or less, found ${value}` });
        }
    }

    if (node.type === 'object' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
        const record = value as Record<string, unknown>;
        for (const key of node.required ?? []) {
            if (!Object.prototype.hasOwnProperty.call(record, key)) {
                issues.push({
                    path: `${path}.${key}`,
                    keyword: 'required',
                    message: 'is required and the response does not include it',
                });
            }
        }
        for (const [key, child] of Object.entries(record)) {
            const childSchema = node.properties?.[key];
            if (childSchema) {
                checkNode(childSchema, child, `${path}.${key}`, issues);
            } else if (node.additionalProperties === false) {
                issues.push({
                    path: `${path}.${key}`,
                    keyword: 'additionalProperties',
                    message: 'is not in the schema and has to be removed',
                });
            }
        }
    }

    if (node.type === 'array' && Array.isArray(value) && node.items) {
        value.forEach((item, index) => checkNode(node.items as SchemaNode, item, `${path}[${index}]`, issues));
    }
}

export function validate(schema: SchemaNode, value: unknown): Validation {
    const issues: Issue[] = [];
    checkNode(schema, value, '$', issues);
    return { valid: issues.length === 0, issues };
}
