/* One interface, one place to change providers. The rest of the project talks
   to this and never to a vendor SDK. */

export type Role = 'system' | 'user' | 'assistant';

export type Message = {
    role: Role;
    content: string;
};

export type Usage = {
    inputTokens?: number;
    outputTokens?: number;
};

export type Completion = {
    text: string;
    model: string;
    usage?: Usage;
};

export type Provider = {
    readonly name: string;
    readonly model: string;
    complete(messages: Message[]): Promise<Completion>;
};
