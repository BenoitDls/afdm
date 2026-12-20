<script lang="ts">
	import './layout.css';
	import { page } from '$app/state';
	import { dev } from '$app/env';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Le service worker (static/sw.js) rend l'appli installable et met en cache les fichiers statiques.
	$effect(() => {
		if (!dev && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
	});

	const links = [
		{ href: '/', label: 'Accueil' },
		{ href: '/transactions', label: 'Opérations' },
		{ href: '/comptes', label: 'Comptes' },
		{ href: '/tiers', label: 'Tiers' },
		{ href: '/regles', label: 'Règles' },
		{ href: '/import', label: 'Import' },
		{ href: '/connexions', label: 'Banques' }
	];

	const isActive = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
</script>

<svelte:head>
	<link rel="manifest" href="/manifest.webmanifest" />
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
	<meta name="theme-color" content="#4f46e5" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-status-bar-style" content="default" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180x180.png" />
</svelte:head>

{#if data.user}
	<header
		class="sticky top-0 z-10 border-b border-slate-200 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-slate-800 dark:bg-slate-950/90"
	>
		<div class="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
			<a href="/" class="font-semibold">afdm</a>
			<nav
				class="order-last -mx-1 flex w-full gap-1 overflow-x-auto text-sm sm:order-none sm:w-auto sm:flex-1"
			>
				{#each links as link (link.href)}
					<a
						href={link.href}
						aria-current={isActive(link.href) ? 'page' : undefined}
						class="rounded-md px-2 py-1 whitespace-nowrap text-slate-600 hover:bg-slate-100 aria-[current=page]:bg-indigo-50 aria-[current=page]:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:aria-[current=page]:bg-indigo-950 dark:aria-[current=page]:text-indigo-300"
					>
						{link.label}
					</a>
				{/each}
			</nav>
			<form method="POST" action="/auth/logout" class="ml-auto flex items-center gap-2 text-sm">
				<span class="hidden text-slate-500 sm:inline">{data.user.name}</span>
				<button class="text-slate-500 underline-offset-2 hover:underline">Déconnexion</button>
			</form>
		</div>
	</header>
	<main class="mx-auto max-w-5xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
		{@render children()}
	</main>
{:else}
	{@render children()}
{/if}
