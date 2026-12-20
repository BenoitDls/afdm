<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Connexion · afdm</title></svelte:head>

<main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
	<div>
		<h1 class="text-2xl font-semibold">afdm</h1>
		<p class="text-sm text-slate-500 dark:text-slate-400">Budget et finances du foyer</p>
	</div>

	{#if data.error}
		<p class="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
			{data.error}
		</p>
	{/if}

	{#if data.oidc}
		<a
			href="/auth/login?next={encodeURIComponent(data.next)}"
			data-sveltekit-reload
			class="rounded-lg bg-indigo-600 px-4 py-3 text-center font-medium text-white hover:bg-indigo-700"
		>
			Se connecter avec Pocket ID
		</a>
	{:else if !data.devLogin}
		<p class="text-sm text-slate-600 dark:text-slate-300">
			La connexion OIDC n’est pas configurée : renseignez OIDC_ISSUER, OIDC_CLIENT_ID et
			OIDC_CLIENT_SECRET.
		</p>
	{/if}

	{#if data.devLogin}
		<form
			method="POST"
			action="/auth/dev"
			class="flex flex-col gap-2 rounded-lg border border-dashed border-amber-400 p-4"
		>
			<p class="text-sm font-medium text-amber-700 dark:text-amber-400">
				Connexion de développement
			</p>
			<input type="hidden" name="next" value={data.next} />
			<label class="text-sm" for="name">Nom du membre du foyer</label>
			<input
				id="name"
				name="name"
				value="Benoît"
				required
				class="rounded-md border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700"
			/>
			<button class="rounded-md bg-amber-500 px-3 py-2 font-medium text-white hover:bg-amber-600">
				Entrer
			</button>
		</form>
	{/if}
</main>
