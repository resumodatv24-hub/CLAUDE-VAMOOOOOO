// Roda o menu contra uma API simulada. Uso: node test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

class Player {
  commandPermissionLevel = 1; mode = "Creative"; messages = [];
  getGameMode() { return this.mode; }
  setGameMode(mode) { this.mode = mode; }
  sendMessage(text) { this.messages.push(text); }
}
const calls = [];
const gameRules = new Proxy({}, { get: () => true, set: (_, rule, value) => { calls.push([rule, value]); return true; } });
let command, run, replies, shown;
class ModalFormData {
  defaults = [];
  title() { return this; }
  submitButton() { return this; }
  header() { this.defaults.push(undefined); return this; }
  dropdown(_, items, { defaultValueIndex }) { assert(items[defaultValueIndex]); this.defaults.push(defaultValueIndex); return this; }
  toggle(_, { defaultValue }) { this.defaults.push(defaultValue); return this; }
  async show() { shown++; return replies.shift()(this.defaults); }
}
globalThis.mock = {
  Player, ModalFormData,
  CommandPermissionLevel: { Any: 0, GameDirectors: 1 }, CustomCommandStatus: { Success: 0, Failure: 1 },
  Difficulty: { Peaceful: "Peaceful", Easy: "Easy", Normal: "Normal", Hard: "Hard" },
  GameMode: { Survival: "Survival", Creative: "Creative", Adventure: "Adventure", Spectator: "Spectator" },
  TimeOfDay: { Day: 1000, Noon: 6000, Sunset: 12000, Night: 13000, Midnight: 18000 },
  WeatherType: { Clear: "Clear", Rain: "Rain", Thunder: "Thunder" }, FormCancelationReason: { UserBusy: "UserBusy" },
  system: {
    waitTicks: async () => {}, run: (fn) => { run = fn(); },
    beforeEvents: { startup: { subscribe: (fn) => fn({ customCommandRegistry: { registerCommand: (...args) => { command = args; } } }) } },
  },
  world: {
    gameRules, getDifficulty: () => "Normal", setDifficulty: (d) => calls.push(["difficulty", d]),
    setTimeOfDay: (t) => calls.push(["time", t]), getDimension: () => ({ setWeather: (w) => calls.push(["weather", w]) }),
  },
};
const source = readFileSync(new URL("BP/scripts/main.js", import.meta.url), "utf8")
  .replace(/import (\{[^}]+\}) from "@minecraft\/[^"]+";/g, "const $1 = globalThis.mock;");
await import("data:text/javascript," + encodeURIComponent(source));

async function open(player, ...answers) {
  calls.length = 0; shown = 0; replies = answers;
  command[1]({ sourceEntity: player });
  await run;
}
const submit = (edit, compact) => (defaults) => {
  const formValues = [...defaults];
  edit(formValues);
  return { canceled: false, formValues: compact ? formValues.filter((v) => v !== undefined) : formValues };
};

assert.equal(command[0].permissionLevel, 1);
for (const compact of [false, true]) {
  const player = new Player();
  await open(player, submit(() => {}, compact));
  assert.deepEqual(calls, [], "sem mudança não pode aplicar nada");

  // posições: 0 título, 1 modo, 2 dificuldade, 3 horário, 4 clima, 5 título, 6 showCoordinates
  await open(player, submit((v) => { v[1] = 0; v[2] = 3; v[3] = 4; v[4] = 1; v[6] = false; }, compact));
  assert.deepEqual(calls, [["difficulty", "Hard"], ["time", 13000], ["weather", "Clear"], ["showCoordinates", false]]);
  assert.equal(player.mode, "Survival");
}

const busy = () => ({ canceled: true, cancelationReason: "UserBusy" });
await open(new Player(), busy, busy, submit((v) => { v[2] = 0; }));
assert.equal(shown, 3);
assert.deepEqual(calls, [["difficulty", "Peaceful"]]);

await open(new Player(), () => ({ canceled: true, cancelationReason: "UserClosed" }));
assert.deepEqual(calls, []);

const demoted = new Player();
await open(demoted, (defaults) => { demoted.commandPermissionLevel = 0; return submit((v) => { v[2] = 0; })(defaults); });
assert.deepEqual(calls, [], "quem perdeu o cargo com o menu aberto não pode aplicar");

assert.equal(command[1]({ sourceEntity: undefined }).status, 1);
console.log("ok");
