import streamDeck from "@elgato/streamdeck";

import { AntennaAction } from "./actions/antenna-action";
import { Swap } from "./actions/swap";
import { Rig } from "./actions/rig";
import { Mox, Tune, Atu, Split, Mutea, Muteb, Rxa, Rxb, Txa, Txb, AEqB } from "./actions/transmit";

import { BandAction } from "./actions/band-action";

import { BandAuto } from "./actions/band-auto";

import { RotorAction } from "./actions/rotor-action";

import { RotorMoveAction } from "./actions/rotor-move-action";

import { RotorPreset } from "./actions/rotor-preset";
import { PresetBack, PresetFolder } from "./actions/preset-folder";

import { Connection } from "./actions/connection";

import { Telemetry } from "./actions/telemetry";
import { Weather } from "./actions/weather";

import { CurrentBand } from "./actions/current-band";

import { initializeKeyDisplay } from "./key-display";

import { initializeMqtt } from "./mqtt";
import { applyRotorColorSettings, initializeRotorColors } from "./rotor-colors";
import type { RotorColorGlobalSettings } from "./rotor-colors";

streamDeck.logger.setLevel("trace");
initializeKeyDisplay();
initializeRotorColors();

streamDeck.actions.registerAction(new AntennaAction(1));
streamDeck.actions.registerAction(new Swap());
streamDeck.actions.registerAction(new Rig());
streamDeck.actions.registerAction(new Mox());
streamDeck.actions.registerAction(new Tune());
streamDeck.actions.registerAction(new Atu());
streamDeck.actions.registerAction(new Split());

streamDeck.actions.registerAction(new BandAction(0, "N/A"));

streamDeck.actions.registerAction(new BandAuto());

streamDeck.actions.registerAction(new RotorAction(1));

streamDeck.actions.registerAction(new RotorMoveAction());

streamDeck.actions.registerAction(new RotorPreset());
streamDeck.actions.registerAction(new PresetFolder());
streamDeck.actions.registerAction(new PresetBack());

streamDeck.actions.registerAction(new CurrentBand());
streamDeck.actions.registerAction(new Telemetry());
streamDeck.actions.registerAction(new Weather());
streamDeck.actions.registerAction(new Connection());

async function startPlugin(): Promise<void> {
	await streamDeck.connect();
	const settings = await streamDeck.settings.getGlobalSettings<{ mqttStartup?: string } & RotorColorGlobalSettings>();
	applyRotorColorSettings(settings);
	initializeMqtt(settings.mqttStartup !== "disconnected");
}

void startPlugin().catch((error: unknown) => {
	streamDeck.logger.error(`Error al iniciar el plugin: ${String(error)}`);
});

streamDeck.actions.registerAction(new Mutea());
streamDeck.actions.registerAction(new Muteb());
streamDeck.actions.registerAction(new Rxa());
streamDeck.actions.registerAction(new Rxb());
streamDeck.actions.registerAction(new Txa());
streamDeck.actions.registerAction(new Txb());
streamDeck.actions.registerAction(new AEqB());
