import type { Career } from './career.ts';
import { day, gameDate } from './game-calendar.ts';

export const muscleMaintenanceThreshold = 30;
export const maintenanceSessions = 3;
export const initialCondition = { stamina: 90, conditioning: 45, lowFuelMinutes: 0, trainingWeek: null as number | null,
  sessions: 0, lastWorkoutDay: null as number | null, contacts: 0, lastSocialDay: null as number | null, lastHaircut: null as number | null };

const rounded = (value: number) => Math.round(value * 1000) / 1000;
const bounded = (value: number) => rounded(Math.max(0, Math.min(100, value)));

export function trainingWeek(c: Career) {
  const offset = Math.floor(c.minute / day);
  return offset - (gameDate(c.year, c.minute).getUTCDay() + 6) % 7;
}

function body(c: Career, muscleChange = 0, fatChange = 0): Career {
  const { muscle, fat, weight } = c.character;
  const nextMuscle = rounded(Math.max(Math.min(muscle, 20), muscle + muscleChange));
  const nextFat = rounded(Math.max(Math.min(fat, 6), fat + fatChange));
  const nextWeight = rounded(weight + nextMuscle - muscle + nextFat - fat);
  const muscleBenefit = (100 * nextMuscle / nextWeight - 100 * 29 / 72) * 1.4;
  const fatPenalty = (100 * nextFat / nextWeight - 100 * 14 / 72) * 1.1 + Math.max(0, 10 - 100 * nextFat / nextWeight) * 2;
  return { ...c, character: { ...c.character, muscle: nextMuscle, fat: nextFat, weight: nextWeight,
    fitness: bounded(c.condition.conditioning + muscleBenefit - fatPenalty) } };
}

function rollTrainingWeek(c: Career) {
  const week = trainingWeek(c);
  const previous = c.condition.trainingWeek;
  if (previous === week) return c;
  const gaps = previous === null ? 0 : Math.max(0, (week - previous) / 7 - 1);
  const deficit = previous === null ? 0 : Math.max(0, maintenanceSessions - c.condition.sessions) + gaps * maintenanceSessions;
  const loss = Math.min(Math.max(0, c.character.muscle - muscleMaintenanceThreshold), deficit * .045);
  return body({ ...c, condition: { ...c.condition, trainingWeek: week, sessions: 0 } }, -loss);
}

export function recordWorkout(c: Career) {
  const next = rollTrainingWeek(c);
  const date = Math.floor(c.minute / day);
  if (next.condition.lastWorkoutDay === date) return next;
  const condition = { ...next.condition, sessions: next.condition.sessions + 1, lastWorkoutDay: date,
    conditioning: Math.min(100, next.condition.conditioning + (100 - next.condition.conditioning) * .007) };
  const gain = c.character.hunger <= 50 && c.character.rested >= 25 ? .055 : 0;
  return body({ ...next, condition }, gain);
}

export function recordCoaching(c: Career) {
  return body({ ...c, condition: { ...c.condition, conditioning: Math.min(100, c.condition.conditioning + .65) } });
}

const demanding = new Set(['audition', 'production', 'training', 'fitnessTraining', 'workout', 'dance', 'dayShift', 'showreel']);
const relaxing = new Set(['eat', 'buyMeal', 'cafeDrink', 'clubDrink', 'haircut']);

export function updateCondition(c: Career, sleeping = false): Career {
  let next = c.minute % day === 0 ? rollTrainingWeek(c) : c;
  const activity = next.activity?.id;
  const intensity = activity && demanding.has(activity) ? 2 : activity && !relaxing.has(activity) ? 1 : 0;
  const exertion = intensity || (next.journey ? .4 : activity ? .3 : 0);
  const fitness = next.character.fitness;
  const stamina = sleeping ? 100 : bounded(next.condition.stamina + (intensity
    ? -intensity * (.32 - fitness * .0024)
    : (next.character.hunger > 50 ? .07 : .20) * (next.journey ? .30 : 1)));
  const elapsedLow = next.character.hunger > 50 ? next.condition.lowFuelMinutes + 1 : 0;
  const loss = elapsedLow >= 12 * 60;
  const rested = sleeping ? next.character.rested : bounded(next.character.rested - (next.minute % 12 === 0 ? 1 : 0) - exertion * .018);
  const hunger = Math.min(100, next.character.hunger + (next.minute % 12 === 0 ? 1 : 0));
  next = { ...next, character: { ...next.character, rested, hunger },
    condition: { ...next.condition, stamina, lowFuelMinutes: loss ? 0 : elapsedLow } };
  return loss ? body(next, -.018, -.06) : next;
}

export function staminaFactor(c: Career) {
  return .75 + .25 * c.condition.stamina / 100;
}

export function validCondition(c: Career) {
  const info = c.condition;
  return info && [info.stamina, info.conditioning].every(value => Number.isFinite(value) && value >= 0 && value <= 100)
    && [info.sessions, info.lowFuelMinutes, info.contacts].every(value => Number.isSafeInteger(value) && value >= 0)
    && [info.trainingWeek, info.lastWorkoutDay, info.lastSocialDay, info.lastHaircut].every(value => value === null || Number.isSafeInteger(value));
}
