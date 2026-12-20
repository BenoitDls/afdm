import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => (value ? value : undefined);

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Chaîne de connexion PostgreSQL.' },
	ENCRYPTION_KEY: {
		description:
			'Clé de 32 octets encodée en base64, utilisée pour chiffrer les jetons bancaires en base (openssl rand -base64 32).',
		schema: (value) => {
			if (!value || Buffer.from(value, 'base64').length !== 32) {
				throw new Error('ENCRYPTION_KEY doit contenir 32 octets encodés en base64');
			}
			return value;
		}
	},
	OIDC_ISSUER: {
		description: 'URL de l’émetteur OIDC (ex. https://id.exemple.fr pour Pocket ID).',
		schema: optional
	},
	OIDC_CLIENT_ID: { description: 'Identifiant du client OIDC.', schema: optional },
	OIDC_CLIENT_SECRET: { description: 'Secret du client OIDC.', schema: optional },
	OIDC_ALLOWED_GROUPS: {
		description:
			'Groupes OIDC autorisés, séparés par des virgules. Vide : tout utilisateur authentifié est accepté.',
		schema: (value) =>
			(value ?? '')
				.split(',')
				.map((group) => group.trim())
				.filter(Boolean)
	},
	DEV_LOGIN: {
		description:
			'« true » active une connexion de test sans OIDC. Ignoré hors du serveur de développement.',
		schema: (value) => value === 'true'
	},
	SYNC_CRON: {
		description: 'Planification de la synchronisation bancaire (cron, heure de Paris).',
		schema: (value) => value || '0 6,12,18 * * *'
	},
	BANK_PROVIDER: {
		description: 'Fournisseur bancaire utilisé : « fake » pour l’instant.',
		schema: (value) => value || 'fake'
	}
});
