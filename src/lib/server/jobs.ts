import { PgBoss } from 'pg-boss';
import { DATABASE_URL, SYNC_CRON } from '$app/env/private';
import { syncAllConnections } from '#lib/server/sync/sync.ts';

const SYNC_QUEUE = 'bank-sync';
let boss: PgBoss | undefined;

/** Démarre la file de tâches (pg-boss, stockée dans PostgreSQL) et planifie la synchro bancaire. */
export async function startJobs() {
	boss = new PgBoss(DATABASE_URL);
	boss.on('error', (error) => console.error('[jobs]', error));
	await boss.start();
	await boss.createQueue(SYNC_QUEUE);
	await boss.schedule(SYNC_QUEUE, SYNC_CRON, null, { tz: 'Europe/Paris' });
	await boss.work(SYNC_QUEUE, async () => {
		const reports = await syncAllConnections();
		for (const report of reports) {
			console.info(
				`[sync] lien ${report.connectionId} : ${report.accounts} compte(s), ${report.inserted} nouvelle(s) opération(s)` +
					(report.error ? `, erreur : ${report.error}` : '')
			);
		}
	});
}

export async function stopJobs() {
	await boss?.stop();
}
