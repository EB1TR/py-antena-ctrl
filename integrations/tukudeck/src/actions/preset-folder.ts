import streamDeck, { action, SingletonAction } from "@elgato/streamdeck";
import type { DidReceiveSettingsEvent, KeyDownEvent, WillAppearEvent, WillDisappearEvent } from "@elgato/streamdeck";
import { getRotorColor, onRotorColorChange } from "../rotor-colors";
import { closePresetFolder, openPresetFolder } from "../preset-navigation";

type Settings = { rotor?: string | number; returnSeconds?: string | number };

function rotorNumber(settings: Settings): 1 | 2 | 3 {
	const rotor = Number(settings.rotor);
	return rotor === 2 || rotor === 3 ? rotor : 1;
}

@action({ UUID: "com.eb1tr.tukudeck.presetfolder" })
export class PresetFolder extends SingletonAction<Settings> {
	private readonly cleanups = new Map<string, () => void>();

	private display(key: { id: string; setImage(image: string): Promise<void> }, settings: Settings): void {
		this.cleanups.get(key.id)?.();
		const rotor = rotorNumber(settings);
		const paint = () => {
			const color = getRotorColor(rotor);
			const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144">
				<rect x="2" y="2" width="140" height="140" rx="14" fill="#07111d" stroke="${color}" stroke-width="3"/>
				<path d="M22 104V35h33l12 12h55v57Z" fill="#102536" stroke="${color}" stroke-width="5" stroke-linejoin="round"/>
				<circle cx="72" cy="73" r="20" fill="#07111d" stroke="${color}" stroke-width="3"/>
				<path d="m85 60-8 18-18 8 8-18Z" fill="${color}"/>
				<text x="72" y="128" fill="#e2edf5" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="17">TW${rotor}</text>
			</svg>`;
			void key.setImage(`data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`)
				.catch(error => streamDeck.logger.error(String(error)));
		};
		this.cleanups.set(key.id, onRotorColorChange(changed => { if (changed === rotor) paint(); }));
		paint();
	}

	override onWillAppear(event: WillAppearEvent<Settings>): void {
		this.display(event.action, event.payload.settings);
	}

	override onDidReceiveSettings(event: DidReceiveSettingsEvent<Settings>): void {
		if (this.cleanups.has(event.action.id)) this.display(event.action, event.payload.settings);
	}

	override onWillDisappear(event: WillDisappearEvent<Settings>): void {
		this.cleanups.get(event.action.id)?.();
		this.cleanups.delete(event.action.id);
	}

	override async onKeyDown(event: KeyDownEvent<Settings>): Promise<void> {
		const { device } = event.action;
		try {
			await openPresetFolder(device.id, device.type, rotorNumber(event.payload.settings), event.payload.settings.returnSeconds);
		} catch (error) {
			streamDeck.logger.error(String(error));
			await event.action.showAlert();
		}
	}
}

@action({ UUID: "com.eb1tr.tukudeck.presetback" })
export class PresetBack extends SingletonAction {
	override async onWillAppear(event: WillAppearEvent): Promise<void> {
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144">
			<rect x="2" y="2" width="140" height="140" rx="14" fill="#07111d" stroke="#64788a" stroke-width="3"/>
			<path d="M103 61H41m24-24L41 61l24 24" fill="none" stroke="#e2edf5" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
			<text x="72" y="117" fill="#e2edf5" text-anchor="middle" font-family="Arial" font-size="17" font-weight="bold">VOLVER</text>
		</svg>`;
		await event.action.setTitle("");
		await event.action.setImage(`data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`);
	}

	override async onKeyDown(event: KeyDownEvent): Promise<void> {
		closePresetFolder(event.action.device.id);
		await streamDeck.profiles.switchToProfile(event.action.device.id);
	}
}
