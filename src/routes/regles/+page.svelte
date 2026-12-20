<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import RuleEditor from '#lib/components/RuleEditor.svelte';
	import { formatEuros } from '#lib/money.ts';
	import { FIELD_LABELS, OP_LABELS, STAGE_LABELS } from '#lib/rules/labels.ts';
	import type { RuleAction, RuleCondition } from '#lib/rules/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let editing = $state<string | null>(null);

	const names = $derived(
		new Map(
			[...data.options.accounts, ...data.options.categories, ...data.options.payees].map((o) => [
				o.id,
				o.label
			])
		)
	);
	const show = (field: string, value: RuleCondition['value']): string => {
		if (Array.isArray(value)) return value.map((v) => show(field, v)).join(', ');
		if (field === 'amount') return formatEuros(Number(value));
		if (value === null || value === '') return '(aucune)';
		return names.get(String(value)) ?? `« ${String(value)} »`;
	};
	const describeCondition = (c: RuleCondition) =>
		`${FIELD_LABELS[c.field]} ${OP_LABELS[c.op]} ${show(c.field, c.value)}`;
	const describeAction = (a: RuleAction) => `${FIELD_LABELS[a.field]} → ${show(a.field, a.value)}`;
</script>

<svelte:head><title>Règles · afdm</title></svelte:head>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
	<h1 class="text-xl font-semibold">Règles</h1>
	<div class="flex gap-2">
		<form method="POST" action="?/reapply" {@attach fromAction(enhance)}>
			<button class="btn-secondary">Réappliquer à toutes les opérations</button>
		</form>
		<button class="btn" onclick={() => (editing = 'new')}>Nouvelle règle</button>
	</div>
</div>

<p class="mb-4 text-sm text-slate-500">
	Les règles s’appliquent à chaque synchro et import, en trois étapes : renommage des tiers, puis
	catégorisation, puis le reste. Dans une étape, la règle la plus précise l’emporte. Quand vous
	catégorisez une opération à la main, une règle « ce tiers → cette catégorie » est créée
	automatiquement.
</p>

{#if form?.error}
	<p class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
		{form.error}
	</p>
{:else if form?.reapplied !== undefined}
	<p
		class="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
	>
		Règles réappliquées : {form.reapplied} opération(s) modifiée(s). Les catégories choisies à la main
		sont conservées.
	</p>
{/if}

{#if editing === 'new'}
	<form
		method="POST"
		action="?/save"
		class="mb-4 card"
		{@attach fromAction(enhance, () => () => async ({ result, update }) => {
			await update();
			if (result.type === 'success') editing = null;
		})}
	>
		<RuleEditor options={data.options} />
		<div class="mt-4 flex gap-2">
			<button class="btn">Créer la règle</button>
			<button type="button" class="btn-secondary" onclick={() => (editing = null)}>Annuler</button>
		</div>
	</form>
{/if}

{#if data.rules.length === 0}
	<p class="card text-sm text-slate-500">Aucune règle pour l’instant.</p>
{:else}
	<ul class="flex flex-col gap-2">
		{#each data.rules as item (item.id)}
			<li class="card">
				{#if editing === item.id}
					<form
						method="POST"
						action="?/save"
						{@attach fromAction(enhance, () => () => async ({ result, update }) => {
							await update();
							if (result.type === 'success') editing = null;
						})}
					>
						<RuleEditor options={data.options} initial={item} />
						<div class="mt-4 flex gap-2">
							<button class="btn">Enregistrer</button>
							<button type="button" class="btn-secondary" onclick={() => (editing = null)}>
								Annuler
							</button>
						</div>
					</form>
				{:else}
					<div class="flex flex-wrap items-start gap-3">
						<div class="min-w-0 flex-1 text-sm">
							<p class="mb-1 text-xs text-slate-500">{STAGE_LABELS[item.stage]}</p>
							<p>
								<span class="text-slate-500">Si</span>
								{item.conditions
									.map(describeCondition)
									.join(item.conditionsOp === 'and' ? ' et ' : ' ou ')}
							</p>
							<p>
								<span class="text-slate-500">Alors</span>
								{item.actions.map(describeAction).join(', ')}
							</p>
						</div>
						<div class="flex gap-2">
							<button class="btn-secondary" onclick={() => (editing = item.id)}>Modifier</button>
							<form method="POST" action="?/delete" {@attach fromAction(enhance)}>
								<input type="hidden" name="id" value={item.id} />
								<button class="btn-secondary text-red-600">Supprimer</button>
							</form>
						</div>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
