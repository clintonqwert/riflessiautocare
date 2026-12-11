"use client";

import { Component, type ReactNode } from "react";

/**
 * Keeps a broken stage from breaking the homepage.
 *
 * The scene is decoration, but anything it throws — a 3D chunk or the car model
 * that failed to download, a driver that refuses a shader — would otherwise
 * climb to the route's error page and take the copy and the booking button with
 * it. Error boundaries still have to be classes.
 */
export class StageBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
