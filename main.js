import './style.css'

// ---------- Hacker matrix rain background ----------
const GLYPHS = 'アカサタナハマヤラワ0123456789ABCDEF<>/\\{}[]$#@%&*+='

function startMatrixRain() {
  const canvas = document.getElementById('hacker-bg')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let columns = 0
  let drops = []
  let fontSize = 16

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    fontSize = window.innerWidth < 600 ? 13 : 16
    columns = Math.ceil(window.innerWidth / fontSize)
    drops = Array.from({ length: columns }, () =>
      Math.random() * (window.innerHeight / fontSize)
    )
    ctx.font = `${fontSize}px monospace`
  }

  function draw() {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)'
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)
    ctx.globalCompositeOperation = 'source-over'
    ctx.font = `${fontSize}px monospace`

    for (let i = 0; i < columns; i++) {
      const x = i * fontSize
      const y = drops[i] * fontSize
      const char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

      // Occasionally brighten the leading glyph
      if (Math.random() > 0.975) {
        ctx.fillStyle = '#c8ffd4'
      } else {
        ctx.fillStyle = '#22c55e'
      }
      ctx.fillText(char, x, y)

      if (y > window.innerHeight && Math.random() > 0.976) {
        drops[i] = 0
      } else {
        drops[i] += 0.5
      }
    }
    requestAnimationFrame(draw)
  }

  resize()
  window.addEventListener('resize', resize)

  if (reduceMotion) {
    // Static scattering of glyphs, no animation loop
    ctx.fillStyle = 'rgba(4, 8, 6, 1)'
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)
    ctx.fillStyle = 'rgba(34, 197, 94, 0.35)'
    for (let i = 0; i < 250; i++) {
      const char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
      ctx.fillText(
        char,
        Math.random() * window.innerWidth,
        Math.random() * window.innerHeight
      )
    }
    return
  }

  requestAnimationFrame(draw)
}

startMatrixRain()

// ---------- Password generation ----------
const CHARSETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  nums: '0123456789',
  syms: '!@#$%^&*()-_=+[]{};:,.<>?/'
}
const AMBIGUOUS = 'O0oIl1|`\'"'

const els = {
  password: document.getElementById('password'),
  copyBtn: document.getElementById('copy-btn'),
  copyIcon: document.getElementById('copy-icon'),
  checkIcon: document.getElementById('check-icon'),
  length: document.getElementById('length'),
  lengthValue: document.getElementById('length-value'),
  generate: document.getElementById('generate-btn'),
  entropy: document.getElementById('entropy'),
  bars: Array.from(document.getElementById('strength-bars').children),
  label: document.getElementById('strength-label'),
  options: {
    upper: document.getElementById('opt-upper'),
    lower: document.getElementById('opt-lower'),
    nums: document.getElementById('opt-nums'),
    syms: document.getElementById('opt-syms'),
    noAmbig: document.getElementById('opt-ambig'),
  }
}

function randomInt(max) {
  const cryptoObj = window.crypto || window.msCrypto
  if (!cryptoObj) return Math.floor(Math.random() * max)
  const limit = Math.floor(0xFFFFFFFF / max) * max
  let value = 0
  do {
    const buf = new Uint32Array(1)
    cryptoObj.getRandomValues(buf)
    value = buf[0]
  } while (value >= limit)
  return value % max
}

function getActiveSets() {
  const sets = []
  if (els.options.upper.checked) sets.push(CHARSETS.upper)
  if (els.options.lower.checked) sets.push(CHARSETS.lower)
  if (els.options.nums.checked) sets.push(CHARSETS.nums)
  if (els.options.syms.checked) sets.push(CHARSETS.syms)
  if (els.options.noAmbig.checked) {
    return sets.map(s => [...s].filter(c => !AMBIGUOUS.includes(c)).join('')).filter(s => s.length > 0)
  }
  return sets
}

function generatePassword() {
  const sets = getActiveSets()
  const length = Number(els.length.value)

  if (sets.length === 0) {
    return { password: '', error: 'Select at least one character type' }
  }

  const allChars = sets.join('')
  // Guarantee at least one character from each selected set
  const chars = sets.map(set => set[randomInt(set.length)])
  while (chars.length < length) {
    chars.push(allChars[randomInt(allChars.length)])
  }
  // Fisher–Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return { password: chars.slice(0, length).join(''), error: null }
}

// ---------- Strength meter ----------
function updateStrength(password) {
  const sets = getActiveSets()
  const length = Number(els.length.value)
  const poolSize = sets.join('').length
  const entropy = length * Math.log2(Math.max(poolSize, 1))

  let tier = 0
  if (entropy >= 40) tier = 1
  if (entropy >= 60) tier = 2
  if (entropy >= 100) tier = 3

  const tiers = [
    { label: 'Weak', color: '#e05252' },
    { label: 'Fair', color: '#e0a344' },
    { label: 'Strong', color: '#5cb85c' },
    { label: 'Very Strong', color: '#3aa76d' },
  ]

  els.bars.forEach((bar, i) => {
    bar.style.background = i <= tier ? tiers[tier].color : '#14241b'
  })
  els.label.textContent = `Strength: ${tiers[tier].label}`
  els.label.style.color = tiers[tier].color
  els.entropy.textContent = `${Math.round(entropy)} bits of entropy`
}

// ---------- Rendering ----------
let copyTimer = null

function render() {
  const { password, error } = generatePassword()
  if (error) {
    els.password.textContent = error
    els.password.style.color = '#e05252'
    els.bars.forEach(b => (b.style.background = '#253040'))
    els.label.textContent = 'Strength: —'
    els.label.style.color = '#5f8a70'
    els.entropy.textContent = '— bits of entropy'
    return
  }
  els.password.style.color = '#b7f7c5'
  els.password.textContent = password
  updateStrength(password)
}

function updateSliderFill() {
  const min = Number(els.length.min)
  const max = Number(els.length.max)
  const pct = ((Number(els.length.value) - min) / (max - min)) * 100
  els.length.style.setProperty('--fill', `${pct}%`)
  els.lengthValue.textContent = els.length.value
}

async function copyToClipboard() {
  const text = els.password.textContent
  if (!text || text === 'Click Generate') return
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
  els.copyIcon.style.display = 'none'
  els.checkIcon.style.display = 'block'
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    els.copyIcon.style.display = 'block'
    els.checkIcon.style.display = 'none'
  }, 1600)
}

// ---------- Events ----------
els.generate.addEventListener('click', render)
els.password.addEventListener('click', copyToClipboard)
els.copyBtn.addEventListener('click', copyToClipboard)
els.length.addEventListener('input', updateSliderFill)
Object.values(els.options).forEach(opt => opt.addEventListener('change', () => {
  const anyOn = Object.values(els.options).some(o => o.checked)
  if (!anyOn) return // don't regenerate into the error state by unchecking
  render()
}))

// Initial paint
updateSliderFill()
render()
