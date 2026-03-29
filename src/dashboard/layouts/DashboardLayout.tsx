import { useEffect } from "react";
import { TabGroupProvider, useTabGroupContext, CURRENT_SESSION_ID } from "../context/TabGroupContext";
import { applyThemeColors, listenForThemeChanges } from "../../shared/theme";
import Sidebar from "../components/Sidebar";
import GroupDetail from "../components/GroupDetail";
import CurrentSessionDetail from "../components/CurrentSessionDetail";
import EmptyState from "../components/EmptyState";

function DashboardContent() {
  const { state } = useTabGroupContext();

  let rightPanel: React.ReactNode;
  if (state.selectedGroupId === CURRENT_SESSION_ID) {
    rightPanel = <CurrentSessionDetail />;
  } else {
    const selectedGroup = state.groups.find((g) => g.id === state.selectedGroupId);
    rightPanel = selectedGroup ? (
      <GroupDetail key={selectedGroup.id} group={selectedGroup} />
    ) : (
      <EmptyState />
    );
  }

  return (
    <div className="flex h-screen bg-tg-frame">
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        {rightPanel}
      </main>
    </div>
  );
}

export default function DashboardLayout() {
  useEffect(() => {
    applyThemeColors();
    listenForThemeChanges();
  }, []);

  return (
    <TabGroupProvider>
      <DashboardContent />
    </TabGroupProvider>
  );
}
