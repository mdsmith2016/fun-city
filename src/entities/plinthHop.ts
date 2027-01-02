import { TRICKS, type TrickDef } from '../game/tricks';
import { lerp, smoothstep } from '../utils/math';
import type { RigPose } from './skaterModel';

/** Match src/entities/player.ts so the plinth hop feels like a real ollie. */
const GRAVITY = 19;
const OLLIE_VY = 6.4;

/** Scripted vertical hop for character select: vertical motion is `height`, not `RigPose.lift`. */
export class PlinthHop {
  private phase: 'ground' | 'air' = 'ground';
  private wait = 1.2 + Math.random() * 1.5;
  private vy = 0;
  height = 0;
  private trick: TrickDef | null = null;
  private trickT = 0;
  private trickDone = false;
  private plainNext = true;
  private crouchKick = 0;
  private ollieT = 99;
  spinYaw = 0;

  /** Start the next hop soon after this skater becomes selected. */
  nudge(): void {
    if (this.phase === 'air') return;
    this.wait = Math.min(this.wait, 0.45 + Math.random() * 0.15);
  }

  /** Returns m/s climbed this step (for dog-suit springs). */
  step(dt: number): number {
    const was = this.height;
    this.ollieT += dt;

    if (this.phase === 'ground') {
      this.wait -= dt;
      this.crouchKick = Math.max(0, this.crouchKick - dt * 4.5);
      if (this.wait <= 0) this.takeOff();
    } else {
      this.vy -= GRAVITY * dt;
      this.height += this.vy * dt;
      if (this.trick && !this.trickDone) {
        this.trickT += dt;
        if (this.trickT >= this.trick.dur) {
          this.trickT = this.trick.dur;
          this.trickDone = true;
        }
      }
      if (this.height <= 0) {
        this.height = 0;
        this.vy = 0;
        this.phase = 'ground';
        this.trick = null;
        this.trickDone = false;
        this.crouchKick = 0.7;
        this.wait = 3 + Math.random();
        this.plainNext = !this.plainNext;
        this.spinYaw = 0;
      }
    }
    return dt > 0 ? (this.height - was) / dt : 0;
  }

  applyPose(p: RigPose): void {
    if (this.phase === 'ground') {
      p.lift = 0;
      p.boardLift = 0;
      p.boardRoll = lerp(p.boardRoll, 0, 0.35);
      p.boardYaw = lerp(p.boardYaw, 0, 0.35);
      p.boardPitch = lerp(p.boardPitch, 0, 0.35);
      p.crouch = Math.max(p.crouch, this.crouchKick);
      return;
    }

    const tricking = this.trick && !this.trickDone;
    p.crouch = 0.62 + (tricking ? 0.2 : 0);
    p.crouch = Math.max(p.crouch, 0.35 + this.crouchKick * 0.4);
    p.armSpread = 0.75;
    p.lift = 0;

    const popPitch = this.ollieT < 0.4 ? -0.5 * Math.sin((this.ollieT / 0.4) * Math.PI) : 0;
    if (tricking && this.trick) {
      const progress = this.trickT / this.trick.dur;
      const e = smoothstep(progress);
      p.boardRoll = this.trick.roll * e;
      p.boardYaw = this.trick.yaw * e;
      p.boardPitch = popPitch + this.trick.pitch * e;
      p.boardLift = Math.sin(Math.PI * progress) * 0.16;
      this.spinYaw = this.trick.spin * e;
    } else {
      p.boardRoll = 0;
      p.boardYaw = 0;
      p.boardPitch = popPitch;
      p.boardLift = 0;
      this.spinYaw = 0;
    }
  }

  private takeOff(): void {
    this.phase = 'air';
    this.vy = OLLIE_VY;
    this.ollieT = 0;
    this.crouchKick = 1;
    if (this.plainNext) {
      this.trick = null;
      this.trickDone = false;
    } else {
      this.trick = TRICKS[Math.floor(Math.random() * TRICKS.length)];
      this.trickT = 0;
      this.trickDone = false;
    }
  }
}