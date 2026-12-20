<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let filter = $state('');
	const visible = $derived(
		data.payees.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()))
	);
</script>

<svelte:head><title>Tiers · afdm</title></svelte:head>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
	<h1 class="text-xl font-semibold">Tiers</h1>
	<form method="POST" action="?/cleanup" {@attach fromAction(enhance)}>
		<button class="btn-secondary">Supprimer les tiers inutilisés</button>
	</form>
</div>

<p class="mb-4 text-sm text-slate-500">
	Les tiers sont déduits des libellés bancaires. Renommez-en un pour corriger son nom : une règle de
	renommage est créée pour les prochains imports. Donner le nom d’un tiers existant fusionne les
	deux.
</p>

{#if form?.error}
	<p class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
		{form.error}
	</p>
{:else if form?.removed !== undefined}
	<p class="mb-4 text-sm text-slate-500">{form.removed} tiers supprimé(s).</p>
{/if}

<input
	type="search"
	bind:value={filter}
	placeholder="Filtrer…"
	aria-label="Filtrer les tiers"
	class="mb-3 w-full sm:w-80"
/>

<ul class="divide-y divide-slate-100 card p-0 dark:divide-slate-800">
	{#each visible as item (item.id)}
		<li class="flex flex-wrap items-center gap-3 px-4 py-2">
			<form
				method="POST"
				action="?/rename"
				class="flex min-w-0 flex-1 gap-2"
				{@attach fromAction(
					enhance,
					() =>
						() =>
						async ({ update }) =>
							update({ reset: false })
				)}
			>
				<input type="hidden" name="id" value={item.id} />
				<input name="name" value={item.name} aria-label="Nom du tiers" class="min-w-0 flex-1" />
				<button class="btn-secondary">Renommer</button>
			</form>
			<a href="/transactions?tiers={item.id}" class="text-sm text-indigo-600 hover:underline">
				{item.count} opération{item.count > 1 ? 's' : ''}
			</a>
		</li>
	{/each}
</ul>
