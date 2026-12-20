import streamDeck from "@elgato/streamdeck";

const folders = new Map<string, { delay: number; timer?: ReturnType<typeof setTimeout>; preset?: string; stop?: () => void }>();

export async function openPresetFolder(device: string, type: number, rotor: number, seconds: unknown): Promise<void> {
	closePresetFolder(device);
	const delay = Number(seconds);
	const folder = { delay: Number.isFinite(delay) && delay > 0 && delay <= 300 ? delay * 1000 : 0 };
	folders.set(device, folder);
	try {
		await streamDeck.profiles.switchToProfile(device, `profiles/presets-${type}`, rotor - 1);
	} catch (error) {
		if (folders.get(device) === folder) closePresetFolder(device);
		throw error;
	}
}

export function closePresetFolder(device: string): void {
	clearTimeout(folders.get(device)?.timer);
	folders.get(device)?.stop?.();
	folders.delete(device);
}

export function schedulePresetReturn(device: string, preset: string, draw: (remaining: number | undefined, fraction: number) => void): void {
	const folder = folders.get(device);
	if (!folder?.delay) return;
	clearTimeout(folder.timer);
	folder.stop?.();
	folder.preset = preset;
	const deadline = performance.now() + folder.delay;
	const tick = () => {
		const remaining = Math.max(0, deadline - performance.now());
		draw(Math.ceil(remaining / 1000), remaining / folder.delay);
	};
	const animation = setInterval(tick, 100);
	folder.stop = () => {
		clearInterval(animation);
		draw(undefined, 0);
	};
	tick();
	folder.timer = setTimeout(() => {
		closePresetFolder(device);
		void streamDeck.profiles.switchToProfile(device).catch(error => streamDeck.logger.error(String(error)));
	}, folder.delay);
}

export function cancelPresetReturn(device: string, preset: string): void {
	const folder = folders.get(device);
	if (folder?.preset === preset) {
		clearTimeout(folder.timer);
		folder.stop?.();
		folder.stop = undefined;
		folder.timer = undefined;
		folder.preset = undefined;
	}
}
