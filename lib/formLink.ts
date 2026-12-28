/** Quand un validateur dédié est fourni, il est autoritaire sur le pattern générique. */
export const isFormLinkValueValid = (
    value: string,
    pattern: RegExp,
    validate?: (value: string) => boolean
): boolean => validate ? validate(value) : pattern.test(value);
