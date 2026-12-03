/**
 * Mobil, motor, dan pejalan kaki pada denah. Murni (tanpa DOM): posisi dihitung
 * dari waktu, jadi tidak ada keadaan yang bisa melenceng saat frame terlewat.
 */
import {
  CAR_CYCLE,
  CAR_ROUTES,
  CAR_SPEED,
  HUB_TO_NORTH,
  WEST_TO_HUB,
  lengthOf,
  reversed,
  roundCorners,
  toLeftLane,
  type Pt
} from './siteplanRoads'

export type MoverKind = 'car' | 'motor' | 'walker'

interface Path {
  points: Pt[]
  /** Jarak kumulatif sampai tiap titik. */
  at: number[]
}

export interface Mover {
  kind: MoverKind
  color: string
  path: Path
  speed: number
  /** Lama satu putaran, detik. */
  cycle: number
  /** Detik yang sudah ditempuh saat peta dibuka. */
  phase: number
}

export interface Pose {
  x: number
  y: number
  /** Radian. */
  heading: number
}

function toPath(points: Pt[]): Path {
  const at = [0]
  for (let i = 1; i < points.length; i++) {
    at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  }
  return { points, at }
}

/* Titik pada jarak tertentu; di luar rentang, tertahan di ujung. */
function pointAt({ points, at }: Path, distance: number): Pt {
  let low = 1
  let high = at.length - 1
  while (low < high) {
    const mid = (low + high) >> 1
    if (at[mid] < distance) low = mid + 1
    else high = mid
  }
  const t = Math.max(0, Math.min(1, (distance - at[low - 1]) / (at[low] - at[low - 1] || 1)))
  const [ax, ay] = points[low - 1]
  const [bx, by] = points[low]
  return [ax + (bx - ax) * t, ay + (by - ay) * t]
}

/* Arah diambil dari dua titik di depan dan belakang, agar belokan halus. */
const LOOK = 5

export function poseAt(mover: Mover, seconds: number): Pose {
  const distance = ((seconds + mover.phase) % mover.cycle) * mover.speed
  const length = mover.path.at[mover.path.at.length - 1]
  const [x, y] = pointAt(mover.path, distance)
  const held = Math.max(LOOK, Math.min(length - LOOK, distance))
  const [ax, ay] = pointAt(mover.path, held - LOOK)
  const [bx, by] = pointAt(mover.path, held + LOOK)
  return { x, y, heading: Math.atan2(by - ay, bx - ax) }
}

/*
 * Fase mobil dipilih agar tidak ada dua mobil yang saling menembus, termasuk di
 * persimpangan. Bila rute atau kecepatan diubah, hitung ulang fasenya.
 */
const CARS: [keyof typeof CAR_ROUTES, number, string][] = [
  ['westToSouth', 0, '#f2efe6'],
  ['southToWest', 36.6, '#d9a72c'],
  ['northTour', 1.8, '#3f7ab5'],
  ['westToSouth', 47.4, '#c2503a'],
  ['southToWest', 96.6, '#e7e1d2'],
  ['northTour', 81.6, '#f2efe6'],
  ['westToSouth', 25.8, '#3f7ab5'],
  ['southToWest', 73.8, '#9aa4a8'],
  ['northTour', 24, '#d9a72c']
]

const carPaths = {
  westToSouth: toPath(roundCorners(CAR_ROUTES.westToSouth)),
  southToWest: toPath(roundCorners(CAR_ROUTES.southToWest)),
  northTour: toPath(roundCorners(CAR_ROUTES.northTour))
}

/* Motor di tepi lajur mobil: rute mobil digeser sedikit lagi ke kiri. */
const MOTOR_SHIFT = 5.5
const MOTOR_SPEED = 74

const MOTORS: [keyof typeof CAR_ROUTES, number, string][] = [
  ['westToSouth', 0.15, '#c2503a'],
  ['southToWest', 0.4, '#2f5f8f'],
  ['northTour', 0.2, '#2b2b2b'],
  ['westToSouth', 0.65, '#355a2c'],
  ['southToWest', 0.9, '#d9a72c'],
  ['northTour', 0.7, '#c2503a']
]

const motorPaths = {
  westToSouth: toPath(roundCorners(toLeftLane(CAR_ROUTES.westToSouth, MOTOR_SHIFT))),
  southToWest: toPath(roundCorners(toLeftLane(CAR_ROUTES.southToWest, MOTOR_SHIFT))),
  northTour: toPath(roundCorners(toLeftLane(CAR_ROUTES.northTour, MOTOR_SHIFT)))
}

/* Pejalan kaki di bahu jalan: pergi di satu sisi, pulang di sisi seberang. */
const VERGE = 16.5
const WALK_SPEED = 9

const walks = [WEST_TO_HUB, HUB_TO_NORTH].map((road) => {
  const loop = [...toLeftLane(road, VERGE), ...toLeftLane(reversed(road), VERGE)]
  return toPath(roundCorners([...loop, loop[0]], 8))
})

const SHIRTS = ['#c2503a', '#2f5f8f', '#f2efe6', '#d9a72c', '#6b4a8f', '#1f3519']

const motorCycle = Math.ceil(Math.max(...Object.values(CAR_ROUTES).map(lengthOf)) * 1.05 / MOTOR_SPEED)

export const MOVERS: Mover[] = [
  ...walks.flatMap((path, road) => {
    const cycle = path.at[path.at.length - 1] / WALK_SPEED
    return SHIRTS.map((_, i): Mover => ({
      kind: 'walker',
      color: SHIRTS[(i + road * 2) % SHIRTS.length],
      path,
      speed: WALK_SPEED,
      cycle,
      phase: (cycle * (i + road * 0.5)) / SHIRTS.length
    }))
  }),
  ...MOTORS.map(([route, share, color]): Mover => ({
    kind: 'motor', color, path: motorPaths[route], speed: MOTOR_SPEED, cycle: motorCycle, phase: motorCycle * share
  })),
  ...CARS.map(([route, phase, color]): Mover => ({
    kind: 'car', color, path: carPaths[route], speed: CAR_SPEED, cycle: CAR_CYCLE, phase
  }))
]
