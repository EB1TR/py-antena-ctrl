import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export function buildPresetProfiles(pluginDir) {
	const manifest = JSON.parse(readFileSync(join(pluginDir, "manifest.json"), "utf8"));
	const namespace = "com.eb1tr.tukudeck";
	const models = { 0: "20GAA9901", 1: "20GAM9901", 2: "20GAT9901", 7: "20GBD9901" };
	const write = (dir, data) => {
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "manifest.json"), JSON.stringify(data));
	};
	const action = (suffix, name, settings) => ({
		ActionID: randomUUID(), LinkedTitle: true, Name: name, UUID: `${namespace}.${suffix}`,
		Plugin: { Name: manifest.Name, UUID: namespace, Version: manifest.Version },
		Settings: settings, State: 0, States: [{}]
	});

	for (const profile of manifest.Profiles) {
		const temp = mkdtempSync(join(tmpdir(), "tukudeck-presets-"));
		try {
			const folder = `${randomUUID().toUpperCase()}.sdProfile`;
			const root = join(temp, folder);
			const pages = [randomUUID(), randomUUID(), randomUUID()];
			const model = models[profile.DeviceType];
			write(root, {
				AppIdentifier: "", Name: "TukuDeck · Presets", Version: "3.0",
				...(model ? { Device: { Model: model } } : {}),
				Pages: { Current: pages[0], Default: pages[0], Pages: pages }
			});
			for (const [index, page] of pages.entries()) {
				const settings = degrees => ({ rotor: String(index + 1), degrees });
				write(join(root, "Profiles", page.toUpperCase()), {
					Name: `TW${index + 1}`,
					Controllers: [{ Type: "Keypad", Actions: {
						"0,0": action("presetback", "Volver", {}),
						"1,0": action("rotorpreset", "Rotor - Preset", settings(0)),
						"2,0": action("rotorpreset", "Rotor - Preset", settings(90)),
						"0,1": action("rotorpreset", "Rotor - Preset", settings(180)),
						"1,1": action("rotorpreset", "Rotor - Preset", settings(270))
					} }]
				});
			}
			const output = resolve(pluginDir, `${profile.Name}.streamDeckProfile`);
			mkdirSync(resolve(output, ".."), { recursive: true });
			const archive = join(temp, "profile.zip");
			execFileSync("zip", ["-qr", archive, folder], { cwd: temp });
			writeFileSync(output, readFileSync(archive));
		} finally {
			rmSync(temp, { recursive: true, force: true });
		}
	}
}
