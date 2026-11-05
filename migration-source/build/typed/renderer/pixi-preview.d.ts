export declare function start(options?: {
    signal?: AbortSignal;
    onProgress?: (message: string) => void;
}): Promise<void>;
