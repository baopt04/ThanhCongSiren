import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./config/queryClient";
import { AppRouter } from "./routes/AppRouter";
import { AppErrorBoundary } from "./components/common/MaintenanceNotice/AppErrorBoundary";

function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppRouter />
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default App;