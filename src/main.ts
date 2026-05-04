import { Actor, log } from 'apify';
import { setTimeout } from 'node:timers/promises';

Actor.on('aborting', async () => {
    await setTimeout(1000);
    await Actor.exit();
});

await Actor.init();

const input = await Actor.getInput<{ emails: string[] }>() ?? { emails: [] };

if (!input.emails?.length) {
    log.warning('No emails provided.');
    await Actor.exit();
}

log.info(`Fetching disposable email domains...`);
const response = await fetch('https://disposables.app/api.json');
const disposableData: Array<{ domain: string }> = await response.json();
const disposableSet = new Set(disposableData.map((d) => d.domain.toLowerCase()));

const altDomains = disposableData.flatMap((d) => (d as any).altDomains ?? []);
for (const alt of altDomains) disposableSet.add(alt.toLowerCase());

log.info(`Loaded ${disposableSet.size} disposable domains.`);

function isDisposable(domain: string): boolean {
    const parts = domain.split('.');
    for (let i = 0; i < parts.length; i++) {
        const candidate = parts.slice(i).join('.');
        if (disposableSet.has(candidate)) return true;
    }
    return false;
}

const results = input.emails.map((email) => {
    const domain = email.split('@')[1]?.toLowerCase();
    return { email, disposable: domain ? isDisposable(domain) : false };
});

await Actor.pushData(results);

const disposableCount = results.filter((r) => r.disposable).length;
log.info(`Processed ${results.length} emails. ${disposableCount} disposable.`);

await Actor.exit();
