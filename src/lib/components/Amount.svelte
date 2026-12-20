<script lang="ts">
	import { formatEuros } from '#lib/money.ts';

	let { cents, currency = 'EUR' }: { cents: number | null; currency?: string } = $props();
</script>

{#if cents === null}
	<span class="text-slate-400">—</span>
{:else}
	<span
		class="whitespace-nowrap tabular-nums {cents < 0
			? 'text-slate-900 dark:text-slate-100'
			: 'text-emerald-700 dark:text-emerald-400'}"
	>
		{formatEuros(cents, currency)}
	</span>
{/if}
