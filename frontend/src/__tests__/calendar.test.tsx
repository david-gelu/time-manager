import { fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import Calendar, { type CalendarValue } from "@/components/calendar"

vi.mock("primereact/calendar", () => ({
  Calendar: ({
    value,
    onChange,
    selectionMode,
    showTime,
    inline,
    showWeek,
  }: {
    value: CalendarValue
    onChange: (event: { value: CalendarValue }) => void
    selectionMode: string
    showTime?: boolean
    inline?: boolean
    showWeek?: boolean
  }) => (
    <div
      data-testid="prime-calendar"
      data-selection-mode={selectionMode}
      data-show-time={String(!!showTime)}
      data-inline={String(!!inline)}
      data-show-week={String(!!showWeek)}
    >
      <button onClick={() => onChange({ value: new Date(2026, 2, 4, 15, 30) })}>
        Pick date
      </button>
      <button onClick={() => onChange({ value: [new Date(2026, 2, 4), new Date(2026, 2, 5)] })}>
        Pick range
      </button>
      <output>{value instanceof Date ? value.toISOString() : JSON.stringify(value)}</output>
    </div>
  ),
}))

function CalendarHarness({ initial }: { initial?: CalendarValue }) {
  const [value, setValue] = useState<CalendarValue>(initial)
  return (
    <>
      <Calendar value={value} onChange={setValue} showTime desc="Pick a test date" />
      <output data-testid="saved-value">{value instanceof Date ? value.toISOString() : JSON.stringify(value)}</output>
    </>
  )
}

describe("Calendar component", () => {
  it("shows a placeholder, opens the picker, and saves a selected date", () => {
    const onChange = vi.fn()
    render(<Calendar onChange={onChange} desc="Choose a date" showTime inline showWeek />)

    fireEvent.click(screen.getByRole("button", { name: "Select date" }))
    expect(screen.getByText("Choose a date")).toBeInTheDocument()
    expect(screen.getByTestId("prime-calendar")).toHaveAttribute("data-selection-mode", "single")
    expect(screen.getByTestId("prime-calendar")).toHaveAttribute("data-show-time", "true")
    expect(screen.getByTestId("prime-calendar")).toHaveAttribute("data-inline", "true")
    expect(screen.getByTestId("prime-calendar")).toHaveAttribute("data-show-week", "true")

    fireEvent.click(screen.getByRole("button", { name: "Pick date" }))
    expect(screen.getByText("Time selected:")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Save Date" }))

    expect(onChange).toHaveBeenCalledWith(new Date(2026, 2, 4, 15, 30))
  })

  it("resets uncommitted changes when cancelling the picker", () => {
    render(<CalendarHarness initial={new Date(2026, 0, 1, 9, 0)} />)

    fireEvent.click(screen.getByRole("button", { name: "01.01.2026 09:00" }))
    fireEvent.click(screen.getByRole("button", { name: "Pick date" }))
    expect(screen.getByTestId("prime-calendar")).toHaveTextContent("2026-03-04")
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    fireEvent.click(screen.getByRole("button", { name: "01.01.2026 09:00" }))
    expect(screen.getByTestId("prime-calendar")).toHaveTextContent("2026-01-01")
  })

  it("formats multiple and complete or partial range selections", () => {
    const { rerender } = render(
      <Calendar selectionMode="multiple" value={[new Date(2026, 0, 2), null]} />
    )
    expect(screen.getByRole("button", { name: "02.01.2026 00:00" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "02.01.2026 00:00" }))
    expect(screen.getByText("Date selected:")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    rerender(<Calendar selectionMode="range" value={[new Date(2026, 0, 2), null]} showTime />)
    expect(screen.getByRole("button", { name: "02.01.2026 00:00 - ..." })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "02.01.2026 00:00 - ..." }))
    expect(screen.getByText("Start time:")).toBeInTheDocument()
    expect(screen.getByText("End time:")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    rerender(<Calendar selectionMode="range" value={[new Date(2026, 0, 2), new Date(2026, 0, 3)]} />)
    expect(screen.getByRole("button", { name: "02.01.2026 00:00 - 03.01.2026 00:00" })).toBeInTheDocument()

    rerender(<Calendar selectionMode="multiple" value={[null, "invalid"] as CalendarValue} />)
    expect(screen.getByRole("button", { name: "Select date" })).toBeInTheDocument()
  })

  it("syncs temporary selection when the selected value changes externally", () => {
    const { rerender } = render(<Calendar value={new Date(2026, 0, 1)} />)
    fireEvent.click(screen.getByRole("button", { name: "01.01.2026" }))
    fireEvent.click(screen.getByRole("button", { name: "Pick date" }))
    rerender(<Calendar value={new Date(2026, 0, 2)} />)

    expect(screen.getByTestId("prime-calendar")).toHaveTextContent(
      new Date(2026, 0, 2).toISOString()
    )
  })
})
