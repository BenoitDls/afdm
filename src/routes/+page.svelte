<script lang="ts">
	import Amount from '#lib/components/Amount.svelte';
	import { ACCOUNT_TYPES, OWNERSHIP } from '#lib/labels.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const delta = $derived(data.thisMonth - data.lastMonthToDate);
</script>

<svelte:head><title>Accueil · afdm</title></svelte:head>

<div class="grid gap-4 sm:grid-cols-3">
	<section class="card">
		<h2 class="text-sm text-slate-500">Solde total</h2>
		<p class="mt-1 text-2xl font-semibold"><Amount cents={data.total} /></p>
	</section>
	<section class="card">
		<h2 class="text-sm text-slate-500">Dépenses du mois</h2>
		<p class="mt-1 text-2xl font-semibold"><Amount cents={-data.thisMonth} /></p>
		<p class="text-xs text-slate-500">
			{delta > 0 ? '+' : ''}{(delta / 100).toLocaleString('fr-FR', {
				style: 'currency',
				currency: 'EUR'
			})} par rapport au mois dernier à la même date
		</p>
	</section>
	<section class="card">
		<h2 class="text-sm text-slate-500">À catégoriser</h2>
		<p class="mt-1 text-2xl font-semibold">{data.uncategorized}</p>
		<a href="/transactions?categorie=aucune" class="text-xs text-indigo-600 hover:underline">
			Voir les opérations
		</a>
	</section>
</div>

<section class="mt-6">
	<h2 class="mb-2 font-semibold">Comptes</h2>
	{#if data.accounts.length === 0}
		<div class="card text-sm text-slate-600 dark:text-slate-300">
			Aucun compte pour l’instant. <a class="text-indigo-600 hover:underline" href="/connexions">
				Liez une banque
			</a>
			ou <a class="text-indigo-600 hover:underline" href="/comptes">créez un compte</a> puis importez
			un relevé.
		</div>
	{:else}
		<ul class="divide-y divide-slate-100 card p-0 dark:divide-slate-800">
			{#each data.accounts as item (item.id)}
				<li>
					<a
						href="/transactions?compte={item.id}"
						class="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
					>
						<div>
							<p class="font-medium">{item.name}</p>
							<p class="text-xs text-slate-500">
								{ACCOUNT_TYPES[item.type]} · {OWNERSHIP[item.ownership]}{item.institutionName
									? ` · ${item.institutionName}`
									: ''}
							</p>
						</div>
						<Amount cents={item.balance} currency={item.currency} />
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>
