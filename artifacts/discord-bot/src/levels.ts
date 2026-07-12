import * as fs from "fs";

// ── File paths ────────────────────────────────────────────────────────────────
const LEVELS_FILE  = "levels-data.json";
const TEMP_ROLES_FILE = "temp-roles.json";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface UserXP {
  xp: number;
  level: number;
  username: string;
}

export interface TempRoleGrant {
  userId: string;
  roleId: string;
  tier: string;   // "premium" | "god" | "elite"
  grantedAt: number; // ms timestamp
  expiresAt: number; // ms timestamp
}

// ── In-memory stores ──────────────────────────────────────────────────────────
const xpData = new Map<string, UserXP>();
let tempRoles: TempRoleGrant[] = [];

// ── XP formula ────────────────────────────────────────────────────────────────
// Level = floor(sqrt(xp / 100))
// Level 1 = 100 XP | Level 5 = 2,500 XP | Level 10 = 10,000 XP
// Level 15 = 22,500 XP | Level 20 = 40,000 XP | Level 25 = 62,500 XP
export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(xp / 100));
}

export function xpForLevel(level: number): number {
  return level * level * 100;
}

/** Returns progress within the current level */
export function xpProgress(xp: number): { level: number; current: number; needed: number } {
  const level = levelFromXp(xp);
  const currentFloor = xpForLevel(level);
  const nextFloor    = xpForLevel(level + 1);
  return { level, current: xp - currentFloor, needed: nextFloor - currentFloor };
}

// ── XP helpers ────────────────────────────────────────────────────────────────
export function getUserXP(userId: string): UserXP {
  return xpData.get(userId) ?? { xp: 0, level: 0, username: "Unknown" };
}

export function addXP(
  userId: string,
  username: string,
  amount: number,
): { oldLevel: number; newLevel: number; xp: number } {
  const entry    = xpData.get(userId) ?? { xp: 0, level: 0, username };
  entry.username = username;
  const oldLevel = levelFromXp(entry.xp);
  entry.xp      += amount;
  const newLevel = levelFromXp(entry.xp);
  entry.level    = newLevel;
  xpData.set(userId, entry);
  saveLevels();
  return { oldLevel, newLevel, xp: entry.xp };
}

export function getXPLeaderboard(limit = 10): Array<{ userId: string } & UserXP> {
  return [...xpData.entries()]
    .sort((a, b) => b[1].xp - a[1].xp)
    .slice(0, limit)
    .map(([userId, data]) => ({ userId, ...data }));
}

// ── Persistence ───────────────────────────────────────────────────────────────
export function loadLevels(): void {
  try {
    const obj = JSON.parse(fs.readFileSync(LEVELS_FILE, "utf-8")) as Record<string, UserXP>;
    for (const [id, entry] of Object.entries(obj)) xpData.set(id, entry);
  } catch { /* fresh start */ }
}

export function saveLevels(): void {
  try {
    fs.writeFileSync(LEVELS_FILE, JSON.stringify(Object.fromEntries(xpData.entries()), null, 2), "utf-8");
  } catch { /* ignore */ }
}

// ── Temp roles ────────────────────────────────────────────────────────────────
export function getTempRoles(): TempRoleGrant[] { return tempRoles; }

export function getUserTempRole(userId: string, roleId: string): TempRoleGrant | undefined {
  return tempRoles.find(r => r.userId === userId && r.roleId === roleId);
}

export function addTempRole(grant: TempRoleGrant): void {
  tempRoles = tempRoles.filter(r => !(r.userId === grant.userId && r.roleId === grant.roleId));
  tempRoles.push(grant);
  saveTempRoles();
}

export function removeTempRole(userId: string, roleId: string): void {
  tempRoles = tempRoles.filter(r => !(r.userId === userId && r.roleId === roleId));
  saveTempRoles();
}

export function getExpiredRoles(): TempRoleGrant[] {
  return tempRoles.filter(r => r.expiresAt <= Date.now());
}

export function loadTempRoles(): void {
  try {
    tempRoles = JSON.parse(fs.readFileSync(TEMP_ROLES_FILE, "utf-8")) as TempRoleGrant[];
  } catch { tempRoles = []; }
}

export function saveTempRoles(): void {
  try {
    fs.writeFileSync(TEMP_ROLES_FILE, JSON.stringify(tempRoles, null, 2), "utf-8");
  } catch { /* ignore */ }
}
