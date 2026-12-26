import { Button } from "@moritzbrantner/ui";
import { Component, type ReactNode } from "react";

/** Says so when the page cannot render, instead of leaving it empty. */
export class CrashScreen extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }

    return (
      <main className="grid min-h-dvh place-content-center gap-3 bg-background p-6 text-foreground">
        <h1 className="m-0 text-lg font-semibold">The layer editor stopped working</h1>
        <p className="m-0 max-w-prose text-sm text-muted-foreground">
          Reload the page to start again. Your edits to the examples are lost.
        </p>
        <p className="m-0 max-w-prose font-mono text-xs [overflow-wrap:anywhere]">
          {error.message}
        </p>
        <Button
          className="min-h-10 justify-self-start"
          type="button"
          onClick={() => window.location.reload()}
        >
          Reload
        </Button>
      </main>
    );
  }
}
