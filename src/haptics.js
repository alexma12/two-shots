// Haptic feedback.
//  - Android / most browsers: the Vibration API.
//  - iPhone: Safari has no Vibration API, but since iOS 18, toggling an
//    <input type="checkbox" switch> plays the system haptic. We keep a hidden
//    one and toggle it. iOS may only play it right after a tap.

let iosSwitch = null
/** A text field has focus (the phone's keyboard is probably open). */
function typing() {
  const el = document.activeElement
  if (!el || el === document.body) return false
  if (el.isContentEditable || el.tagName === 'TEXTAREA') return true
  return el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(el.type)
}

function iosTick() {
  // Clicking the hidden switch takes focus from whatever field you're typing
  // in, which closes the phone's keyboard. Skip the haptic instead.
  if (typing()) return
  if (!iosSwitch) {
    const label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    label.appendChild(input)
    document.body.appendChild(label)
    iosSwitch = label
  }
  iosSwitch.click()
}

const enabled = () => localStorage.getItem('twoshots-haptics') !== 'off'

function buzz(pattern) {
  if (!enabled()) return
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
      return
    }
    // iOS: one tick per pulse in the pattern.
    const pulses = Array.isArray(pattern) ? pattern.filter((_, i) => i % 2 === 0).length : 1
    for (let i = 0; i < pulses; i++) setTimeout(iosTick, i * 90)
  } catch {
    /* ignore */
  }
}

export const haptic = {
  tap: () => buzz(8), // key press
  lock: () => buzz(20), // locked in a guess
  reveal: () => buzz([20, 60, 20]), // guesses revealed
  error: () => buzz([40, 30, 40]), // rejected guess
  success: () => buzz([30, 50, 30, 50, 60]), // solved / won
  notify: () => buzz(15), // reaction received
}

export const setHapticsEnabled = (on) => localStorage.setItem('twoshots-haptics', on ? 'on' : 'off')
export const hapticsEnabled = enabled
