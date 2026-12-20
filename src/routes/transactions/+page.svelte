<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { page } from '$app/state';
	import Amount from '#lib/components/Amount.svelte';
	import { formatDate } from '#lib/money.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const pageHref = (n: number) => {
		const params = { ...Object.fromEntries(page.url.searchParams), page: String(n) };
		return `?${new URLSearchParams(params).toString()}`;
	};
</script>

<svelte:head><title>Opérations · afdm</title></svelte:head>

<h1 class="mb-4 text-xl font-semibold">Opérations</h1>

{#if form?.learned}
	<p
		class="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
	>
		Règle enregistrée : {form.learned} autre(s) opération(s) de ce tiers ont été catégorisée(s).
	</p>
{/if}

<form
	method="GET"
	class="mb-4 grid gap-3 card sm:grid-cols-2 lg:grid-cols-5"
	data-sveltekit-reset="false"
>
	<label class="flex flex-col gap-1 text-xs text-slate-500 lg:col-span-2">
		Recherche
		<input type="search" name="q" value={data.filters.q} placeholder="Tiers ou libellé…" />
		{#if data.filters.tiers}<input type="hidden" name="tiers" value={data.filters.tiers} />{/if}
	</label>
	<label class="flex flex-col gap-1 text-xs text-slate-500">
		Compte
		<select name="compte" value={data.filters.compte}>
			<option value="">Tous</option>
			{#each data.accounts as item (item.id)}
				<option value={item.id}>{item.name}</option>
			{/each}
		</select>
	</label>
	<label class="flex flex-col gap-1 text-xs text-slate-500">
		Catégorie
		<select name="categorie" value={data.filters.categorie}>
			<option value="">Toutes</option>
			<option value="aucune">Non catégorisées</option>
			{#each data.categoryOptions as option (option.id)}
				<option value={option.id}>{option.label}</option>
			{/each}
		</select>
	</label>
	<div class="grid grid-cols-2 gap-2">
		<label class="flex flex-col gap-1 text-xs text-slate-500">
			Du
			<input type="date" name="du" value={data.filters.du} />
		</label>
		<label class="flex flex-col gap-1 text-xs text-slate-500">
			Au
			<input type="date" name="au" value={data.filters.au} />
		</label>
	</div>
	<div class="flex gap-2 sm:col-span-2 lg:col-span-5">
		<button class="btn">Filtrer</button>
		<a href="/transactions" class="btn-secondary">Réinitialiser</a>
		<p class="ml-auto self-center text-sm text-slate-500">
			{data.total} opération{data.total > 1 ? 's' : ''}
		</p>
	</div>
</form>

{#if data.transactions.length === 0}
	<p class="card text-sm text-slate-500">Aucune opération ne correspond à ces critères.</p>
{:else}
	<ul class="divide-y divide-slate-100 card p-0 dark:divide-slate-800">
		{#each data.transactions as item (item.id)}
			<li class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-medium">{item.payeeName ?? item.label}</p>
					<p class="truncate text-xs text-slate-500" title={item.label}>
						{formatDate(item.bookingDate)} · {item.accountName} · {item.label}
					</p>
				</div>
				<form
					method="POST"
					action="{page.url.search ? `${page.url.search}&` : '?'}/categorize"
					{@attach fromAction(enhance)}
					class="order-last w-full sm:order-none sm:w-56"
				>
					<input type="hidden" name="id" value={item.id} />
					<select
						name="categoryId"
						value={item.categoryId ?? ''}
						aria-label="Catégorie"
						class="w-full py-1 text-xs {item.categoryId ? '' : 'text-amber-600'}"
						onchange={(event) => event.currentTarget.form?.requestSubmit()}
					>
						<option value="">À catégoriser</option>
						{#each data.categoryOptions as option (option.id)}
							<option value={option.id}>{option.label}</option>
						{/each}
					</select>
				</form>
				<Amount cents={item.amount} currency={item.currency} />
			</li>
		{/each}
	</ul>

	{#if data.pageCount > 1}
		<nav class="mt-4 flex items-center justify-center gap-3 text-sm">
			{#if data.page > 1}<a class="btn-secondary" href={pageHref(data.page - 1)}>Précédent</a>{/if}
			<span>Page {data.page} / {data.pageCount}</span>
			{#if data.page < data.pageCount}<a class="btn-secondary" href={pageHref(data.page + 1)}>
					Suivant
				</a>{/if}
		</nav>
	{/if}
{/if}
