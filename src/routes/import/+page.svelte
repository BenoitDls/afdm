<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>Import · afdm</title></svelte:head>

<h1 class="mb-4 text-xl font-semibold">Importer un relevé</h1>

{#if data.accounts.length === 0}
	<p class="card text-sm">
		Créez d’abord un compte dans <a class="text-indigo-600 hover:underline" href="/comptes">
			Comptes
		</a>.
	</p>
{:else}
	<form
		method="POST"
		enctype="multipart/form-data"
		class="flex flex-col gap-4 card"
		{@attach fromAction(enhance, () => () => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		})}
	>
		<p class="text-sm text-slate-600 dark:text-slate-300">
			Formats acceptés : CSV exporté depuis l’espace bancaire (colonnes Date, Libellé, Montant ou
			Débit/Crédit) et OFX. Les opérations déjà présentes sont ignorées.
		</p>
		<label class="flex flex-col gap-1 text-xs text-slate-500">
			Compte
			<select name="accountId" required>
				{#each data.accounts as item (item.id)}
					<option value={item.id}>{item.name}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-xs text-slate-500">
			Fichier
			<input type="file" name="file" accept=".csv,.ofx,.qfx,text/csv" required />
		</label>
		<button class="btn self-start" disabled={submitting}>
			{submitting ? 'Import en cours…' : 'Importer'}
		</button>
	</form>
{/if}

{#if form?.error}
	<p class="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
		{form.error}
	</p>
{:else if form?.success}
	<div class="mt-4 card text-sm">
		<p class="font-medium">{form.fileName} importé.</p>
		<p>
			{form.inserted} nouvelle{form.inserted > 1 ? 's' : ''} opération{form.inserted > 1
				? 's'
				: ''}, {form.duplicates}
			déjà connue{form.duplicates > 1 ? 's' : ''}.
		</p>
		{#if form.errorCount > 0}
			<p class="mt-2 text-amber-700 dark:text-amber-400">
				{form.errorCount} ligne{form.errorCount > 1 ? 's' : ''} ignorée{form.errorCount > 1
					? 's'
					: ''} :
			</p>
			<ul class="list-disc pl-5 text-xs">
				{#each form.errors as item (item.line)}
					<li>Ligne {item.line} : {item.message}</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}
