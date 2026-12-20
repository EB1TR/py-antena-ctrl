import { action } from "@elgato/streamdeck";
import { setKeyImage } from "../key-display";
import { DidReceiveSettingsEvent, KeyDownEvent, SingletonAction, WillAppearEvent, WillDisappearEvent } from "@elgato/streamdeck";
import { getPyToFrontState, onPyToFrontState, onRotorState, sendCommand } from "../mqtt";
import type { AntennaState, PyToFrontState, RotorNumber, RotorState } from "../mqtt";
import { getStation } from "../station";
import type { Station, StationSettings } from "../station";

type AntennaSettings = StationSettings & { antenna?: number | string; showDirection?: "show" | "hide" };

@action({ UUID: "com.eb1tr.tukudeck.antenna1" })
export class AntennaAction extends SingletonAction<AntennaSettings> {
	private readonly subscriptions = new Map<string, () => void>();
	constructor(private readonly antennaNumber: number) { super(); }

	private getAntenna(settings: AntennaSettings): number {
		const antenna = Number(settings.antenna);
		return [1, 2, 3].includes(antenna) ? antenna : this.antennaNumber;
	}

	override async onWillAppear(ev: WillAppearEvent<AntennaSettings>): Promise<void> {
		if (ev.payload.settings.antenna === undefined) {
			await ev.action.setSettings({ ...ev.payload.settings, antenna: this.antennaNumber });
		}
		this.subscribe(ev.action, ev.payload.settings);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<AntennaSettings>): void {
		if (this.subscriptions.has(ev.action.id)) this.subscribe(ev.action, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<AntennaSettings>): void {
		this.subscriptions.get(ev.action.id)?.();
		this.subscriptions.delete(ev.action.id);
	}

	private subscribe(action: { id: string; setImage(image: string): Promise<void> }, settings: AntennaSettings): void {
		this.subscriptions.get(action.id)?.();
		const number = this.getAntenna(settings);
		const station = getStation(settings);
		let rotor: RotorNumber | undefined;
		let rotorState: RotorState | undefined;
		let offRotor: (() => void) | undefined;
		const paint = (state?: PyToFrontState): void => {
			const antenna = this.getAntennaState(number, station, state);
			void setKeyImage(action, antenna
				? this.makeAntennaImage(number, antenna.nombre ?? `ANT${number}`, antenna.estado === true, station, antenna.tw,
					rotor === undefined ? undefined : this.formatBearings(antenna, rotorState), antenna.bidireccional === true)
				: this.makeUnavailableImage(), !state?.[station]);
		};
		const offStation = onPyToFrontState(state => {
			const antenna = this.getAntennaState(number, station, state);
			const tw = antenna?.tw;
			const nextRotor = settings.showDirection !== "hide" && (tw === 1 || tw === 2 || tw === 3) ? tw : undefined;
			if (nextRotor !== rotor) {
				offRotor?.();
				rotor = nextRotor;
				rotorState = undefined;
				offRotor = rotor === undefined ? undefined : onRotorState(rotor, position => {
					rotorState = position;
					paint(getPyToFrontState());
				});
			}
			paint(state);
		});
		this.subscriptions.set(action.id, () => {
			offStation();
			offRotor?.();
		});
		paint(getPyToFrontState());
	}

	private formatBearings(antenna: AntennaState, position?: RotorState): string {
		const degrees = position?.deg;
		if (position?.positionStale || degrees === undefined || !Number.isFinite(degrees)) return "—";
		const offset = antenna.desfase_grados ?? 0;
		const adjusted = degrees + (Number.isFinite(offset) ? offset % 360 : 0);
		const bearing = ((Math.round(adjusted) % 360) + 360) % 360;
		return antenna.bidireccional === true ? `${bearing}°/${(bearing + 180) % 360}°` : `${bearing}°`;
	}

	private getAntennaState(number: number, station: Station, state?: PyToFrontState): AntennaState | undefined {
		const band = state?.[station]?.band;
		if (band === undefined) return undefined;
		const stack = state?.stacks?.[String(band)];
		if (!stack || (stack.salidas ?? 0) < number) return undefined;
		return stack[String(number)] as AntennaState | undefined;
	}

	override async onKeyDown(ev: KeyDownEvent<AntennaSettings>): Promise<void> {
		const number = this.getAntenna(ev.payload.settings);
		const station = getStation(ev.payload.settings);
		if (this.getAntennaState(number, station, getPyToFrontState())) sendCommand(`set/${station}/stack`, number);
	}

	private makeUnavailableImage(): string {

		const svg = `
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
					fill="#080808"
					stroke="#303030"
					stroke-width="3"
				/>
			</svg>
		`;

		return `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
	}

	private makeAntennaImage(
		antennaNumber: number,
		name: string,
		active: boolean,
		station: Station,
		tw?: number,
		bearings?: string,
		keepName = false
	): string {

		const color = active
			? "#31AA31"
			: "#FF3B3B";

		const background = active
			? "#0C1D0C"
			: "#1D0C0C";

		const rotor =
			tw && tw > 0
				? `TW${tw}`
				: "";

		const svg = `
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
					fill="${background}"
					stroke="${color}"
					stroke-width="3"
				/>

				<text data-part="title"
					x="72"
					y="28"
					text-anchor="middle"
					font-family="Arial, sans-serif"
					font-size="15"
					font-weight="bold"
					fill="#808080"
				>ANT${antennaNumber}</text>

				<text ${keepName ? "" : 'data-part="value"'}
					x="72"
					y="${bearings === undefined ? 82 : 60}"
					text-anchor="middle"
					font-family="Arial, sans-serif"
					font-size="30"
					font-weight="bold"
					fill="${color}"
				>${this.escapeXml(name)}</text>

				<text ${bearings === undefined ? 'data-part="value"' : ""}
					x="72"
					y="${bearings === undefined ? 112 : 94}"
					text-anchor="middle"
					font-family="Arial, sans-serif"
					font-size="${bearings === undefined ? 16 : bearings.length >= 9 ? 21 : 23}"
					font-weight="bold"
					fill="${bearings === undefined ? "#006CFF" : color}"
				>${bearings ?? rotor}</text>

				<text data-part="station"
					x="72"
					y="135"
					text-anchor="middle"
					font-family="Arial, sans-serif"
					font-size="13"
					font-weight="bold"
					fill="#808080"
				>${station.toUpperCase()}</text>
			</svg>
		`;

		return `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`;
	}

	private escapeXml(value: string): string {
		return value
			.replaceAll("&", "&amp;")
			.replaceAll("<", "&lt;")
			.replaceAll(">", "&gt;")
			.replaceAll('"', "&quot;")
			.replaceAll("'", "&apos;");
	}
}
