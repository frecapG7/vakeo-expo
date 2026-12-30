export type FormLinkValidate = (value: string) => boolean;
export type FormLinkPasteHandler = (text: string) => boolean | Promise<boolean>;

/** Quand un validateur dédié est fourni, il est autoritaire sur le pattern générique. */
export const isFormLinkValueValid = (
    value: string,
    pattern: RegExp,
    validate?: FormLinkValidate
): boolean => validate ? validate(value) : pattern.test(value);

export interface FormLinkCandidate {
    url: string;
    extracted: boolean;
}

/** Applique la même règle au collage exact et à l'URL extraite du texte. */
export const findValidFormLink = (
    text: string,
    pattern: RegExp,
    validate?: FormLinkValidate
): FormLinkCandidate | null => {
    const exactUrl = text.trim();
    if (isFormLinkValueValid(exactUrl, pattern, validate))
        return { url: exactUrl, extracted: false };

    const match = exactUrl.match(/(https?:\/\/[^\s]+)/);
    if (!match)
        return null;

    const extractedUrl = match[0].replace(/[.,!?;:)]+$/, "");
    return isFormLinkValueValid(extractedUrl, pattern, validate)
        ? { url: extractedUrl, extracted: true }
        : null;
};

export type FormLinkPasteResult =
    | ({ status: "success" } & FormLinkCandidate)
    | { status: "invalid" | "clipboard-error" | "paste-error" };

export interface FormLinkPasteOptions {
    readClipboard: () => Promise<string>;
    onChange: (value: string) => void;
    onPaste: FormLinkPasteHandler;
    pattern: RegExp;
    validate?: FormLinkValidate;
}

/** Exécute le collage sans laisser rejeter la lecture ou le callback onPaste. */
export const pasteFormLink = async ({
    readClipboard,
    onChange,
    onPaste,
    pattern,
    validate,
}: FormLinkPasteOptions): Promise<FormLinkPasteResult> => {
    let text: string;
    try {
        text = await readClipboard();
    } catch {
        return { status: "clipboard-error" };
    }

    const candidate = findValidFormLink(text, pattern, validate);
    if (!candidate)
        return { status: "invalid" };

    onChange(candidate.url);
    try {
        if (!await onPaste(candidate.url))
            return { status: "paste-error" };
    } catch {
        return { status: "paste-error" };
    }

    return { status: "success", ...candidate };
};
