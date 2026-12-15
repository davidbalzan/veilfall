let context
export function sound(type) {
  if (!window.AudioContext) return
  context ??= new AudioContext()
  if (context.state === 'suspended') context.resume()
  const notes = {
    click: [490, 735],
    win: [294, 440, 587, 740],
    loss: [196, 147, 98],
    roll: [172, 240, 140, 256, 180, 120, 204],
  }[type]
  notes.forEach((hz, i) => {
    const t = context.currentTime + i * (type === 'roll' ? 0.085 : 0.105)
    const osc = context.createOscillator(),
      gain = context.createGain()
    osc.frequency.value = hz
    osc.type = type === 'roll' ? 'triangle' : 'sine'
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.052, t + 0.007)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ({ roll: 0.07, click: 0.26 }[type] || 1.2))
    osc.connect(gain).connect(context.destination)
    osc.start(t)
    osc.stop(t + 1.25)
  })
}

export function atmosphere(canvas) {
  const ctx = canvas.getContext('2d')
  const sparks = Array.from({ length: 132 }, (_, i) => {
    const [x, y] = [
      [0.169, 0.701],
      [0.666, 0.184],
      [0.792, 0.509],
      [0.245, 0.36],
    ][i % 4]
    return {
      x,
      y,
      speed: Math.random() * 0.18 + 0.1,
      phase: Math.random(),
      size: Math.random() * 1.7 + 0.5,
    }
  })
  // Pre-render each glow once so the map needs only small bitmap draws.
  const glows = ['#ffae44', '#66fcff'].map((color) => {
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 24
    const c = stamp.getContext('2d')
    const g = c.createRadialGradient(12, 12, 0, 12, 12, 12)
    g.addColorStop(0, '#fff6df')
    g.addColorStop(0.24, color)
    g.addColorStop(0.42, color + '55')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, 24, 24)
    return stamp
  })
  let frame,
    last = 0
  function draw(time) {
    frame = requestAnimationFrame(draw)
    if (time - last < 33) return
    last = time
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'lighter'
    const t = time * 0.001
    for (const { x, y, speed, phase, size } of sparks) {
      const age = (phase + t * speed) % 1
      const px = (x + (speed - 0.19) * 0.32 + 0.01 * Math.sin(age * 5 + phase * 25)) * canvas.width
      const py = (y - age * 0.14) * canvas.height
      const radius = size * 4
      ctx.globalAlpha = Math.sin(age * Math.PI) * 0.85
      ctx.drawImage(glows[x === 0.245 ? 1 : 0], px - radius, py - radius, 2 * radius, 2 * radius)
    }
  }
  canvas.width = 1600
  canvas.height = 900
  return (enabled) => {
    cancelAnimationFrame(frame)
    if (enabled) frame = requestAnimationFrame(draw)
    else ctx.clearRect(0, 0, 1600, 900)
  }
}
