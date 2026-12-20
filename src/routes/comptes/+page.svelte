<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import Amount from '#lib/components/Amount.svelte';
	import { ACCOUNT_TYPES, OWNERSHIP } from '#lib/labels.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Comptes · afdm</title></svelte:head>

<h1 class="mb-4 text-xl font-semibold">Comptes</h1>

{#if form?.error}
	<p class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
		{form.error}
	</p>
{/if}

<div class="flex flex-col gap-3">
	{#each data.accounts as item (item.id)}
		{const mine = $derived(item.ownerId === data.user?.id)}
		<form
			method="POST"
			action="?/update"
			{@attach fromAction(enhance)}
			class="flex flex-wrap items-end gap-3 card"
		>
			<input type="hidden" name="id" value={item.id} />
			<label class="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-500">
				Nom
				<input name="name" value={item.name} disabled={!mine} />
			</label>
			<label class="flex flex-col gap-1 text-xs text-slate-500">
				Type
				<select name="type" value={item.type} disabled={!mine}>
					{#each Object.entries(ACCOUNT_TYPES) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1 text-xs text-slate-500">
				Visibilité
				<select name="ownership" value={item.ownership} disabled={!mine}>
					{#each Object.entries(OWNERSHIP) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<div class="ml-auto flex items-center gap-3">
				<Amount cents={item.balance} currency={item.currency} />
				{#if mine}
					<button class="btn-secondary">Enregistrer</button>
					<button
						class="btn-secondary text-red-600"
						formaction="?/delete"
						onclick={(event) => {
							if (!confirm(`Supprimer « ${item.name} » et toutes ses opérations ?`))
								event.preventDefault();
						}}
					>
						Supprimer
					</button>
				{:else}
					<span class="text-xs text-slate-500">Compte joint</span>
				{/if}
			</div>
		</form>
	{/each}
</div>

<form
	method="POST"
	action="?/create"
	{@attach fromAction(enhance)}
	class="mt-6 flex flex-wrap items-end gap-3 card"
>
	<h2 class="w-full font-semibold">Nouveau compte manuel</h2>
	<p class="w-full text-xs text-slate-500">
		Pour alimenter un compte par import CSV/OFX. Les comptes liés à une banque sont créés
		automatiquement.
	</p>
	<label class="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-500">
		Nom
		<input name="name" required placeholder="Compte joint Banque X" />
	</label>
	<label class="flex flex-col gap-1 text-xs text-slate-500">
		Type
		<select name="type">
			{#each Object.entries(ACCOUNT_TYPES) as [value, label] (value)}
				<option {value}>{label}</option>
			{/each}
		</select>
	</label>
	<label class="flex flex-col gap-1 text-xs text-slate-500">
		Visibilité
		<select name="ownership">
			{#each Object.entries(OWNERSHIP) as [value, label] (value)}
				<option {value}>{label}</option>
			{/each}
		</select>
	</label>
	<button class="btn">Créer</button>
</form>
