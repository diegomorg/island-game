export class Jump {
  private velocity = 0;
  private airborne = false;

  get grounded() { return !this.airborne; }

  start() {
    if (this.airborne) return;
    this.velocity = 9;
    this.airborne = true;
  }

  update(height: number, ground: number, dt: number) {
    if (!this.airborne) {
      if (height <= ground + 0.05) return ground;
      this.airborne = true;
      this.velocity = 0;
    }
    const elapsed = Math.min(Math.max(dt, 0), 0.05);
    const gravity = 24;
    const next = height + this.velocity * elapsed - 0.5 * gravity * elapsed * elapsed;
    this.velocity -= gravity * elapsed;
    if (next <= ground && this.velocity <= 0) {
      this.airborne = false;
      this.velocity = 0;
      return ground;
    }
    return Math.max(next, ground);
  }
}
