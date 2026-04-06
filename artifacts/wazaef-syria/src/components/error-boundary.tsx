import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: unknown): State {
    const message =
      error instanceof Error ? error.message : "حدث خطأ غير متوقع";
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center bg-background"
        >
          <div className="text-5xl">⚠️</div>
          <h1 className="text-2xl font-bold">حدث خطأ في التطبيق</h1>
          <p className="text-muted-foreground max-w-md">
            نعتذر، حدث خطأ غير متوقع. يرجى تحديث الصفحة والمحاولة مرة أخرى.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            تحديث الصفحة
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
