import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import * as oidc from 'openid-client';
import type { Cookies } from '@sveltejs/kit';
import {
	OIDC_ALLOWED_GROUPS,
	OIDC_CLIENT_ID,
	OIDC_CLIENT_SECRET,
	OIDC_ISSUER
} from '$app/env/private';
import { db } from '#lib/server/db/index.ts';
import { session, user, type User } from '#lib/server/db/schema.ts';

export const SESSION_COOKIE = 'afdm_session';
const SESSION_DAYS = 7;
const DAY = 24 * 3600 * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: string, cookies: Cookies) {
	const token = randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
	await db.insert(session).values({ id: hashToken(token), userId, expiresAt });
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: true,
		expires: expiresAt
	});
}

/** Valide le jeton de session et le prolonge s'il a consommé plus de la moitié de sa durée. */
export async function validateSession(token: string): Promise<User | null> {
	const id = hashToken(token);
	const [row] = await db
		.select({ user, expiresAt: session.expiresAt })
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(eq(session.id, id));
	if (!row) return null;
	if (row.expiresAt.getTime() < Date.now()) {
		await db.delete(session).where(eq(session.id, id));
		return null;
	}
	if (row.expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY) {
		await db
			.update(session)
			.set({ expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) })
			.where(eq(session.id, id));
	}
	return row.user;
}

export async function invalidateSession(token: string, cookies: Cookies) {
	await db.delete(session).where(eq(session.id, hashToken(token)));
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** Crée ou met à jour le membre du foyer correspondant à une identité OIDC. */
export async function upsertUser(identity: { subject: string; name: string; email?: string }) {
	const [row] = await db
		.insert(user)
		.values({ oidcSubject: identity.subject, name: identity.name, email: identity.email })
		.onConflictDoUpdate({
			target: user.oidcSubject,
			set: { name: identity.name, email: identity.email }
		})
		.returning();
	return row;
}

// --- OIDC (Pocket ID ou tout fournisseur OpenID Connect) ---

let configuration: Promise<oidc.Configuration> | undefined;

export const oidcEnabled = () => Boolean(OIDC_ISSUER && OIDC_CLIENT_ID);

function getConfiguration() {
	if (!oidcEnabled()) throw new Error('OIDC non configuré (OIDC_ISSUER, OIDC_CLIENT_ID)');
	configuration ??= oidc
		.discovery(new URL(OIDC_ISSUER!), OIDC_CLIENT_ID!, OIDC_CLIENT_SECRET)
		.catch((error: unknown) => {
			configuration = undefined;
			throw error;
		});
	return configuration;
}

const FLOW_COOKIE = 'afdm_oidc';

export async function beginOidcLogin(redirectUri: string, cookies: Cookies): Promise<URL> {
	const config = await getConfiguration();
	const codeVerifier = oidc.randomPKCECodeVerifier();
	const state = oidc.randomState();
	cookies.set(FLOW_COOKIE, JSON.stringify({ codeVerifier, state }), {
		path: '/auth',
		httpOnly: true,
		sameSite: 'lax',
		secure: true,
		maxAge: 600
	});
	return oidc.buildAuthorizationUrl(config, {
		redirect_uri: redirectUri,
		scope: 'openid profile email groups',
		code_challenge: await oidc.calculatePKCECodeChallenge(codeVerifier),
		code_challenge_method: 'S256',
		state
	});
}

export class AccessDeniedError extends Error {}

export async function completeOidcLogin(currentUrl: URL, cookies: Cookies) {
	const flow = cookies.get(FLOW_COOKIE);
	cookies.delete(FLOW_COOKIE, { path: '/auth' });
	if (!flow) throw new Error('Session de connexion expirée, recommencez.');
	const { codeVerifier, state } = JSON.parse(flow) as { codeVerifier: string; state: string };

	const config = await getConfiguration();
	const tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
		pkceCodeVerifier: codeVerifier,
		expectedState: state
	});
	const claims = tokens.claims();
	if (!claims) throw new Error('Jeton d’identité absent');

	const groups = Array.isArray(claims.groups) ? (claims.groups as string[]) : [];
	if (OIDC_ALLOWED_GROUPS.length > 0 && !groups.some((g) => OIDC_ALLOWED_GROUPS.includes(g))) {
		throw new AccessDeniedError('Votre compte ne fait pas partie d’un groupe autorisé.');
	}

	const name =
		(claims.name as string | undefined) ??
		(claims.preferred_username as string | undefined) ??
		(claims.email as string | undefined) ??
		claims.sub;
	return upsertUser({ subject: claims.sub, name, email: claims.email as string | undefined });
}
