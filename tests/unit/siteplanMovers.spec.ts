import { describe, expect, it } from 'vitest'
import { MOVERS, poseAt } from '../../src/utils/siteplanMovers'

describe('siteplanMovers', () => {
  it('memuat mobil, motor, dan pejalan kaki', () => {
    expect(new Set(MOVERS.map((m) => m.kind))).toEqual(new Set(['car', 'motor', 'walker']))
  })

  it('posisinya selalu angka dan berpindah mulus antar frame', () => {
    for (const mover of MOVERS.filter((m) => m.kind === 'walker')) {
      for (let t = 0; t < mover.cycle * 2; t += 0.5) {
        const a = poseAt(mover, t)
        const b = poseAt(mover, t + 1 / 60)
        expect(Number.isFinite(a.x + a.y + a.heading)).toBe(true)
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(1)
      }
    }
  })
})

describe('arah kendaraan', () => {
  it('tidak pernah berbalik arah mendadak di dalam pandangan', () => {
    const spins = new Set<string>()
    for (const [index, mover] of MOVERS.entries()) {
      if (mover.kind === 'walker') continue
      const length = mover.path.at[mover.path.at.length - 1]
      for (let t = 0; t < length / mover.speed - 0.1; t += 1 / 30) {
        const a = poseAt(mover, t - mover.phase + mover.cycle)
        const b = poseAt(mover, t + 1 / 30 - mover.phase + mover.cycle)
        const turn = Math.abs(Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)))
        if (turn > Math.PI / 4) spins.add(`${index} ${mover.kind} @${a.x.toFixed(0)},${a.y.toFixed(0)}`)
      }
    }
    expect([...spins]).toEqual([])
  })
})
