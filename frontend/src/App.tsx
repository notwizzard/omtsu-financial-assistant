import { Center, Loader } from "@mantine/core";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { BottomNav } from "./components/BottomNav";
import { useUser } from "./hooks/useUser";
import { AnalyticsScreen } from "./screens/AnalyticsScreen";
import { ChatScreen } from "./screens/ChatScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { UploadScreen } from "./screens/UploadScreen";

export function App() {
  const { data: user, isLoading } = useUser();
  const location = useLocation();

  if (isLoading) {
    return (
      <Center h="100vh">
        <Loader color="teal" />
      </Center>
    );
  }

  const onboarded = user?.onboarded ?? false;
  const onOnboarding = location.pathname === "/onboarding";

  if (!onboarded && !onOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <>
      <Routes>
        <Route path="/onboarding" element={<OnboardingScreen />} />
        <Route path="/upload" element={<UploadScreen />} />
        <Route path="/analytics" element={<AnalyticsScreen />} />
        <Route path="/chat" element={<ChatScreen />} />
        <Route path="*" element={<Navigate to={onboarded ? "/upload" : "/onboarding"} replace />} />
      </Routes>
      {onboarded && !onOnboarding && <BottomNav />}
    </>
  );
}
