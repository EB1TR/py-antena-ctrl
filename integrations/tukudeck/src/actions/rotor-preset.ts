import { setKeyImage } from "../key-display";
import {
	action,
	DidReceiveSettingsEvent,
	KeyDownEvent,
	SingletonAction,
	WillAppearEvent,
	WillDisappearEvent
} from "@elgato/streamdeck";

import {
	sendCommand
} from "../mqtt";
import { getRotorColor, onRotorColorChange } from "../rotor-colors";
import { cancelPresetReturn, schedulePresetReturn } from "../preset-navigation";

type RotorPresetSettings = {
	rotor?: string;
	degrees?: number | string;
};

@action({ UUID: "com.eb1tr.tukudeck.rotorpreset" })
export class RotorPreset extends SingletonAction<RotorPresetSettings> {
	private readonly cleanups = new Map<string, () => void>();
	private readonly countdowns = new Map<string, (remaining: number | undefined, fraction: number) => void>();

	override async onWillAppear(
		ev: WillAppearEvent<RotorPresetSettings>
	): Promise<void> {

		this.subscribe(ev.action, ev.payload.settings);
	}

	override async onDidReceiveSettings(
		ev: DidReceiveSettingsEvent<RotorPresetSettings>
	): Promise<void> {

		if (this.cleanups.has(ev.action.id)) this.subscribe(ev.action, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<RotorPresetSettings>): void {
		this.countdowns.delete(ev.action.id);
		cancelPresetReturn(ev.action.device.id, ev.action.id);
		this.cleanups.get(ev.action.id)?.();
		this.cleanups.delete(ev.action.id);
	}

	override async onKeyDown(
		ev: KeyDownEvent<RotorPresetSettings>
	): Promise<void> {

		const rotor =
			this.getRotor(ev.payload.settings);

		const degrees =
			this.getDegrees(ev.payload.settings);

		sendCommand(
			`tw${rotor}/set/deg`,
			degrees
		);
		schedulePresetReturn(ev.action.device.id, ev.action.id, (remaining, fraction) =>
			this.countdowns.get(ev.action.id)?.(remaining, fraction));
	}

	private getRotor(
		settings: RotorPresetSettings
	): 1 | 2 | 3 {

		const rotor =
			Number(settings.rotor ?? 1);

		if (
			rotor === 2 ||
			rotor === 3
		) {
			return rotor;
		}

		return 1;
	}

	private getDegrees(
		settings: RotorPresetSettings
	): number {

		const value =
			Number(String(settings.degrees ?? "").trim() || 270);

		if (!Number.isFinite(value)) {
			return 270;
		}

		return Math.max(
			0,
			Math.min(
				359,
				Math.round(value)
			)
		);
	}

	private subscribe(
		actionInstance: {
			id: string;
			setImage(image: string): Promise<void>;
		},
		settings: RotorPresetSettings
	): void {
		this.cleanups.get(actionInstance.id)?.();

		const rotor =
			this.getRotor(settings);

		const degrees =
			this.getDegrees(settings);
		let countdown: { seconds: number; fraction: number } | undefined;
		const render = (): void => {
			const color = getRotorColor(rotor);

			const svg = countdown ? `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144">
				<rect x="2" y="2" width="140" height="140" rx="12" fill="#07111D"/>
				<circle cx="72" cy="72" r="52" fill="none" stroke="#304050" stroke-width="8"/>
				<circle cx="72" cy="72" r="52" fill="none" stroke="${color}" stroke-width="8"
					stroke-dasharray="${countdown.fraction * 104 * Math.PI} ${104 * Math.PI}"
					transform="rotate(-90 72 72)"/>
				<text x="72" y="85" text-anchor="middle" font-family="Arial" font-size="38" font-weight="bold" fill="#e2edf5">${countdown.seconds}</text>
			</svg>` : `
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="144"
				height="144"
				viewBox="0 0 144 144"
			>
				<rect
					x="2"
					y="2"
					width="140"
					height="140"
					rx="12"
					fill="#07111D"
					stroke="${color}"
					stroke-width="3"
				/>

				<text data-part="title"
					x="72"
					y="27"
					text-anchor="middle"
					font-family="Arial, sans-serif"
					font-size="18"
					font-weight="bold"
					fill="${color}"
				>TW${rotor}</text>

				<text data-part="value"
					x="72"
					y="86"
					text-anchor="middle"
					font-family="Arial, sans-serif"
					font-size="36"
					font-weight="bold"
					fill="${color}"
				>${degrees}°</text>
			</svg>
		`;

			void setKeyImage(actionInstance,
				`data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`
			);
		};
		const offColor = onRotorColorChange((changedRotor) => {
			if (changedRotor === rotor) render();
		});
		this.cleanups.set(actionInstance.id, offColor);
		this.countdowns.set(actionInstance.id, (seconds, fraction) => {
			countdown = seconds === undefined ? undefined : { seconds, fraction };
			render();
		});
		render();
	}
}
