// File: src/ui/ThemeToggle.tsx
import { useState } from 'react'
import { chooseTheme, currentTheme } from './theme'

export default function ThemeToggle() {
  const [paper, setPaper] = useState(() => currentTheme() === 'paper')
  const flip = () => {
    chooseTheme(paper ? 'dark' : 'paper')
    setPaper(!paper)
  }
  return (
    <button className="quiet" role="switch" aria-checked={paper} onClick={flip} title="Switch between the dark examiner room and a light paper look">
      Light paper look
    </button>
  )
}
