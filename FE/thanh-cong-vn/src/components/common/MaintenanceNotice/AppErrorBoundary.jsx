import { Component } from "react";
import { MaintenanceScreen } from "./MaintenanceNotice";

export class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      retrying: false,
    };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[AppErrorBoundary] Uncaught render/chunk error:", error, errorInfo);
  }

  handleReload = () => {
    this.setState({ retrying: true });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <MaintenanceScreen
          reason="crash"
          checking={this.state.retrying}
          onRetry={this.handleReload}
        />
      );
    }

    return this.props.children;
  }
}
