<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const dateTime = (date: Date | null) =>
		date ? date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'jamais';
	const daysLeft = (date: Date | null) =>
		date ? Math.ceil((date.getTime() - Date.now()) / (24 * 3600 * 1000)) : null;
	const STATUS: Record<string, string> = {
		active: 'Actif',
		expired: 'Consentement expiré',
		error: 'Erreur'
	};
</script>

<svelte:head><title>Banques · afdm</title></svelte:head>

<div class="mb-4 flex items-center justify-between gap-4">
	<h1 class="text-xl font-semibold">Banques liées</h1>
	<form method="POST" action="?/link">
		<button class="btn">Lier une banque</button>
	</form>
</div>

<p class="mb-4 text-sm text-slate-500">
	Fournisseur actuel : {data.providerLabel}. La synchronisation tourne automatiquement plusieurs
	fois par jour.
</p>

{#if form?.error}
	<p class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
		{form.error}
	</p>
{:else if form?.synced !== undefined}
	<p
		class="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
	>
		Synchronisation terminée : {form.synced} nouvelle(s) opération(s).
	</p>
{/if}

{#if data.connections.length === 0}
	<p class="card text-sm text-slate-500">Aucune banque liée pour l’instant.</p>
{:else}
	<ul class="flex flex-col gap-3">
		{#each data.connections as item (item.id)}
			{const left = $derived(daysLeft(item.consentExpiresAt))}
			<li class="flex flex-wrap items-center gap-3 card">
				<div class="flex-1">
					<p class="font-medium">{item.institutionName}</p>
					<p class="text-xs text-slate-500">
						{STATUS[item.status]} · dernière synchro : {dateTime(item.lastSyncAt)}
						{#if left !== null}
							· consentement : <span class={left < 15 ? 'text-amber-600' : ''}>
								{left > 0 ? `${left} jours restants` : 'expiré'}
							</span>
						{/if}
					</p>
					{#if item.lastError}
						<p class="text-xs text-red-600">{item.lastError}</p>
					{/if}
				</div>
				<form method="POST" {@attach fromAction(enhance)} class="flex gap-2">
					<input type="hidden" name="id" value={item.id} />
					<button class="btn-secondary" formaction="?/sync">Synchroniser</button>
					<button
						class="btn-secondary text-red-600"
						formaction="?/delete"
						onclick={(event) => {
							if (
								!confirm(
									'Supprimer ce lien ? Les comptes et opérations déjà récupérés sont conservés.'
								)
							)
								event.preventDefault();
						}}
					>
						Supprimer
					</button>
				</form>
			</li>
		{/each}
	</ul>
{/if}
