import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "#000",
            color: "#f55",
            padding: 24,
            fontSize: 14,
            fontFamily: "monospace",
            overflow: "auto",
            zIndex: 99999,
          }}
        >
          <div style={{ fontWeight: "bold", marginBottom: 12 }}>
            Vynyl Error
          </div>
          <div style={{ marginBottom: 8 }}>
            {this.state.error.message}
          </div>
          <div style={{ marginTop: 8, fontSize: 12, color: "#999" }}>
            <strong>An unexpected error occurred.</strong>
            <div style={{ marginTop: 4, fontSize: 11, color: "#666" }}>
              Error ID: {Math.random().toString(36).substring(2, 9)}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
