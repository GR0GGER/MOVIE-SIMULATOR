import { stepStationary, tick, type Career } from './career.ts';

const lastHalfHour = 30 * 60;
export const totalSeconds = (c: Career) => c.minute * 60 + c.second;

export function ethanCallbackDue(c: Career) {
  return c.phoneOwned && c.representation.some(record => record.agency === 'local' &&
    record.meeting === 'pending' && !record.replyHeard && c.minute >= record.reply);
}

export function canSkipTask(c: Career) {
  return !!c.activity && c.activity.id !== 'rest' && (c.activity.duration ?? c.activity.remaining) > 3600 &&
    c.activity.remaining > lastHalfHour;
}

export function simulateTime(c: Career, target: number, stopAtTaskEnd = false) {
  let next = c;
  const limit = Math.min(target, totalSeconds(c) + (c.journey ? 120 : 6 * 3600));
  while (totalSeconds(next) < limit && !ethanCallbackDue(next)) {
    const current = next;
    next = current.journey ? tick(current) : stepStationary(current, limit - totalSeconds(current));
    if (current.journey && current.journey.leg !== next.journey?.leg || stopAtTaskEnd && !next.activity) {
      return { career: next, stopped: true };
    }
  }
  return { career: next, stopped: ethanCallbackDue(next) || totalSeconds(next) >= target };
}

export function skipTask(c: Career) {
  if (!canSkipTask(c)) return c;
  const target = totalSeconds(c) + c.activity!.remaining - lastHalfHour;
  let result = simulateTime(c, target, true);
  while (!result.stopped) result = simulateTime(result.career, target, true);
  return result.career;
}
