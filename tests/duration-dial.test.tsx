import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DurationDial } from '../src/components/DurationDial'

describe('DurationDial', () => {
  it('announces the exact value and supports keyboard adjustment', () => {
    const onChange = vi.fn()
    render(<DurationDial value={600} onChange={onChange} />)
    const slider = screen.getByRole('slider', { name: 'Reflection duration' })
    expect(slider).toHaveAttribute('aria-valuetext', '10:00')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith(605)
  })
})
