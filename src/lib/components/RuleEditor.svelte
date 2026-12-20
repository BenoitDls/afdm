<script lang="ts">
	import { FIELD_LABELS, ID_FIELDS, OP_LABELS, STAGE_LABELS } from '#lib/rules/labels.ts';
	import type { ActionField, ConditionField, RuleAction, RuleCondition } from '#lib/rules/types.ts';
	import { FIELD_OPS } from '#lib/rules/types.ts';

	interface Option {
		id: string;
		label: string;
	}

	let {
		initial,
		options
	}: {
		initial?: {
			id?: string;
			stage: 'pre' | 'default' | 'post';
			conditionsOp: 'and' | 'or';
			conditions: RuleCondition[];
			actions: RuleAction[];
		};
		options: { accounts: Option[]; categories: Option[]; payees: Option[] };
	} = $props();

	// L'éditeur part d'une copie de la règle : les modifications ne valent qu'à l'enregistrement.
	// svelte-ignore state_referenced_locally
	const start = structuredClone(
		$state.snapshot(initial) ?? {
			stage: 'default' as const,
			conditionsOp: 'and' as const,
			conditions: [{ field: 'imported_payee', op: 'contains', value: '' }] as RuleCondition[],
			actions: [{ field: 'category', op: 'set', value: null }] as RuleAction[]
		}
	);
	let stage = $state(start.stage);
	let conditionsOp = $state(start.conditionsOp);
	let conditions = $state(start.conditions);
	let actions = $state(start.actions);

	const listFor = (field: ConditionField | ActionField): Option[] =>
		field === 'payee'
			? options.payees
			: field === 'account'
				? options.accounts
				: options.categories;
	const isIdField = (field: string) => (ID_FIELDS as readonly string[]).includes(field);

	function changeField(condition: RuleCondition, field: ConditionField) {
		condition.field = field;
		condition.op = FIELD_OPS[field][0];
		condition.value =
			field === 'amount' ? 0 : isIdField(field) ? (listFor(field)[0]?.id ?? null) : '';
	}

	function changeOp(condition: RuleCondition, op: RuleCondition['op']) {
		const wasList = Array.isArray(condition.value);
		condition.op = op;
		const isList = op === 'oneOf' || op === 'notOneOf';
		if (isList && !wasList) condition.value = condition.value ? [String(condition.value)] : [];
		if (!isList && wasList) condition.value = (condition.value as string[])[0] ?? '';
	}

	const serialized = $derived(JSON.stringify({ stage, conditionsOp, conditions, actions }));
	const fields = Object.keys(FIELD_LABELS) as ConditionField[];
	const actionFields: ActionField[] = ['payee', 'category', 'notes'];
</script>

<input type="hidden" name="rule" value={serialized} />
{#if initial?.id}<input type="hidden" name="id" value={initial.id} />{/if}

<div class="flex flex-col gap-4">
	<div class="flex flex-wrap items-center gap-2 text-sm">
		<label class="flex items-center gap-2">
			Étape
			<select bind:value={stage}>
				{#each Object.entries(STAGE_LABELS) as [value, label] (value)}
					<option {value}>{label}</option>
				{/each}
			</select>
		</label>
		<label class="flex items-center gap-2">
			Appliquer si
			<select bind:value={conditionsOp}>
				<option value="and">toutes les conditions</option>
				<option value="or">au moins une condition</option>
			</select>
			sont remplies
		</label>
	</div>

	<fieldset class="flex flex-col gap-2">
		<legend class="mb-1 text-xs font-medium text-slate-500 uppercase">Conditions</legend>
		{#each conditions as condition, i (i)}
			<div class="flex flex-wrap items-center gap-2">
				<select
					value={condition.field}
					aria-label="Champ"
					onchange={(e) => changeField(condition, e.currentTarget.value as ConditionField)}
				>
					{#each fields as field (field)}
						<option value={field}>{FIELD_LABELS[field]}</option>
					{/each}
				</select>
				<select
					value={condition.op}
					aria-label="Opérateur"
					onchange={(e) => changeOp(condition, e.currentTarget.value as RuleCondition['op'])}
				>
					{#each FIELD_OPS[condition.field] as op (op)}
						<option value={op}>{OP_LABELS[op]}</option>
					{/each}
				</select>

				{#if condition.field === 'amount'}
					<input
						type="number"
						step="0.01"
						aria-label="Montant en euros (négatif pour une dépense)"
						class="w-32"
						value={Number(condition.value) / 100}
						oninput={(e) => (condition.value = Math.round(Number(e.currentTarget.value) * 100))}
					/>
					<span class="text-xs text-slate-500">€ (négatif = dépense)</span>
				{:else if isIdField(condition.field) && Array.isArray(condition.value)}
					<select
						multiple
						aria-label="Valeurs"
						class="min-h-20 min-w-48"
						onchange={(e) =>
							(condition.value = [...e.currentTarget.selectedOptions].map((o) => o.value))}
					>
						{#each listFor(condition.field) as option (option.id)}
							<option value={option.id} selected={condition.value.includes(option.id)}>
								{option.label}
							</option>
						{/each}
					</select>
				{:else if isIdField(condition.field)}
					<select
						aria-label="Valeur"
						value={condition.value}
						onchange={(e) => (condition.value = e.currentTarget.value)}
					>
						{#each listFor(condition.field) as option (option.id)}
							<option value={option.id}>{option.label}</option>
						{/each}
					</select>
				{:else}
					<input
						aria-label="Valeur"
						class="min-w-48 flex-1"
						value={Array.isArray(condition.value) ? condition.value.join(', ') : condition.value}
						oninput={(e) =>
							(condition.value =
								condition.op === 'oneOf'
									? e.currentTarget.value.split(',').map((v) => v.trim())
									: e.currentTarget.value)}
					/>
				{/if}
				{#if conditions.length > 1}
					<button
						type="button"
						class="text-sm text-red-600"
						onclick={() => conditions.splice(i, 1)}
						aria-label="Retirer la condition"
					>
						✕
					</button>
				{/if}
			</div>
		{/each}
		<button
			type="button"
			class="self-start text-sm text-indigo-600 hover:underline"
			onclick={() => conditions.push({ field: 'imported_payee', op: 'contains', value: '' })}
		>
			+ Ajouter une condition
		</button>
	</fieldset>

	<fieldset class="flex flex-col gap-2">
		<legend class="mb-1 text-xs font-medium text-slate-500 uppercase">Actions</legend>
		{#each actions as action, i (i)}
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-sm">Définir</span>
				<select
					value={action.field}
					aria-label="Champ à définir"
					onchange={(e) => {
						action.field = e.currentTarget.value as ActionField;
						action.value = action.field === 'notes' ? '' : (listFor(action.field)[0]?.id ?? null);
					}}
				>
					{#each actionFields as field (field)}
						<option value={field}>{FIELD_LABELS[field]}</option>
					{/each}
				</select>
				<span class="text-sm">à</span>
				{#if action.field === 'notes'}
					<input
						aria-label="Valeur"
						class="min-w-48 flex-1"
						value={action.value ?? ''}
						oninput={(e) => (action.value = e.currentTarget.value)}
					/>
				{:else}
					<select
						aria-label="Valeur"
						value={action.value ?? ''}
						onchange={(e) => (action.value = e.currentTarget.value || null)}
					>
						{#if action.field === 'category'}<option value="">(aucune)</option>{/if}
						{#each listFor(action.field) as option (option.id)}
							<option value={option.id}>{option.label}</option>
						{/each}
					</select>
				{/if}
				{#if actions.length > 1}
					<button
						type="button"
						class="text-sm text-red-600"
						onclick={() => actions.splice(i, 1)}
						aria-label="Retirer l’action"
					>
						✕
					</button>
				{/if}
			</div>
		{/each}
		<button
			type="button"
			class="self-start text-sm text-indigo-600 hover:underline"
			onclick={() => actions.push({ field: 'category', op: 'set', value: null })}
		>
			+ Ajouter une action
		</button>
	</fieldset>
</div>
