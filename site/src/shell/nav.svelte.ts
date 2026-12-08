// Reactive navigation state shared between the router (main.ts) and the Svelte shell.
/** `place`: the Place drill level as address slugs ([] for the world). */
export const nav = $state({ lens: "float", place: [] as string[], card: null as string | null, company: null as string | null });
