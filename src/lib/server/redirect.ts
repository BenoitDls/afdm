/** N'accepte qu'un chemin interne comme destination après connexion (évite les redirections ouvertes). */
export function safeNext(next: string | null | undefined): string {
	return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
		? next
		: '/';
}
