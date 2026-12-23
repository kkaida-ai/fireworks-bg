import type { Register } from 'claude-code'

const PANE = 'fireworks-bg'
const KEY = 'sky'
const FRAME_MS = 60
const GRAVITY = 0.012

type Spark = {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  rgb: [number, number, number]
  isRocket: boolean
  apex: number
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function base64(b: Uint8Array): string {
  let out = ''
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0)
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!
    out += i + 1 < b.length ? B64[(n >> 6) & 63]! : '='
    out += i + 2 < b.length ? B64[n & 63]! : '='
  }
  return out
}

// Hue 0..1 to a bright RGB triple.
function hue(h: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    return 0.5 + 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)) * -1
  }
  return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))]
}

export const register: Register = on => {
  let cols = 0
  let rows = 0 // terminal rows; the sky has 2 pixels per row
  let buf = new Float32Array(0) // r,g,b per pixel
  let sparks: Spark[] = []
  let isOpen = false

  const reset = (c: number, r: number) => {
    cols = c
    rows = r
    buf = new Float32Array(c * r * 2 * 3)
    sparks = []
  }

  const launch = () => {
    const ph = rows * 2
    const rise = ph * (0.45 + Math.random() * 0.4)
    const g = 0.04
    sparks.push({
      x: cols * (0.12 + Math.random() * 0.76),
      y: ph - 1,
      vx: (Math.random() - 0.5) * 0.15,
      vy: -Math.sqrt(2 * g * rise),
      age: 0,
      life: 9999,
      rgb: [255, 220, 160],
      isRocket: true,
      apex: 0,
    })
  }

  const burst = (x: number, y: number) => {
    const ph = rows * 2
    const base = hue(Math.random())
    const second = hue(Math.random())
    const n = 36 + Math.floor(Math.random() * 24)
    const size = ph / 55
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const s = (0.3 + Math.random() * 0.7) * size
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        age: 0,
        life: 26 + Math.floor(Math.random() * 20),
        rgb: i % 3 === 0 ? second : base,
        isRocket: false,
        apex: 0,
      })
    }
  }

  const plot = (x: number, y: number, rgb: [number, number, number], k: number) => {
    const px = Math.round(x)
    const py = Math.round(y)
    if (px < 0 || px >= cols || py < 0 || py >= rows * 2) return
    const i = (py * cols + px) * 3
    for (let c = 0; c < 3; c++) buf[i + c] = Math.max(buf[i + c]!, rgb[c]! * k)
  }

  const step = () => {
    for (let i = 0; i < buf.length; i++) buf[i] = buf[i]! * 0.78
    if (Math.random() < 0.07 || (sparks.length === 0 && Math.random() < 0.5)) launch()
    const next: Spark[] = []
    for (const s of sparks) {
      s.age++
      s.x += s.vx
      s.y += s.vy
      if (s.isRocket) {
        s.vy += 0.04
        plot(s.x, s.y, s.rgb, 1)
        if (s.vy > -0.25) burst(s.x, s.y)
        else next.push(s)
      } else {
        s.vx *= 0.94
        s.vy = s.vy * 0.94 + GRAVITY
        const k = 1 - s.age / s.life
        if (k > 0) {
          plot(s.x, s.y, s.rgb, k)
          next.push(s)
        }
      }
    }
    sparks = next
  }

  const frame = (): string => {
    const words = new Uint32Array(cols * rows * 3)
    const color = (px: number, py: number) => {
      const i = (py * cols + px) * 3
      const r = Math.min(255, Math.max(5, Math.round(buf[i]!)))
      const g = Math.min(255, Math.max(6, Math.round(buf[i + 1]!)))
      const b = Math.min(255, Math.max(16, Math.round(buf[i + 2]!)))
      return (r << 16) | (g << 8) | b
    }
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const o = (cy * cols + cx) * 3
        words[o] = 0x2580 // upper half block: fg = top pixel, bg = bottom pixel
        words[o + 1] = color(cx, cy * 2)
        words[o + 2] = color(cx, cy * 2 + 1)
      }
    }
    return base64(new Uint8Array(words.buffer))
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'fireworks-bg',
      description: 'Open a pane where fireworks keep going off. "/fireworks-bg off" closes it.',
    })
    $.clock.every(FRAME_MS, async () => {
      if (!isOpen || cols === 0) return
      step()
      await $.ui.blit({ requestId: PANE, key: KEY, cells: frame(), columns: cols, rows })
    })
    return next(e)
  })

  on('command.run', { command: 'fireworks-bg' }, async ($, e) => {
    if (e.args.trim() === 'off') {
      isOpen = false
      await $.ui.close({ id: PANE })
      return { text: 'Fireworks pane closed.' }
    }
    isOpen = true
    const opened = await $.ui.open({ id: PANE, title: 'Fireworks' })
    if (!opened.isPlaced) {
      isOpen = false
      return { text: `Fireworks pane could not be shown: ${opened.reason}` }
    }
    return { text: 'Fireworks pane opened. /fireworks-bg off closes it.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text dimColor>Fireworks are drawn in the terminal only.</Text>
    }
    const { Box, Raster } = $.ui.resolve(e)
    const c = Math.max(4, Math.min(512, e.props.bodyColumns))
    const r = Math.max(2, Math.min(256, e.props.scroll.bodyRows))
    if (c !== cols || r !== rows) reset(c, r)
    return (
      <Box>
        <Raster key={KEY} columns={cols} rows={rows} cells={frame()} />
      </Box>
    )
  })
}
