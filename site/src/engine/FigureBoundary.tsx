import { Component, type ErrorInfo, type ReactNode } from 'react'

interface FigureBoundaryProps {
  /** A new value (the next step) gives the figure another try. */
  resetKey: unknown
  children: ReactNode
}

/** Keeps a figure that throws to its own stage: the step text, rail and the rest of the app stay usable. */
export class FigureBoundary extends Component<FigureBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Lesson figure failed to draw', error, info.componentStack)
  }

  componentDidUpdate(prev: FigureBoundaryProps) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    if (this.state.failed) return <p className="card figure-failed">This figure failed to draw. The step text still works; try the next step or reload the page.</p>
    return this.props.children
  }
}
