import { useEffect } from "react";
import { applyThemeColors } from "../shared/theme";
import PopupHeader from "./components/PopupHeader";
import QuickActions from "./components/QuickActions";

export default function App() {
  useEffect(() => {
    applyThemeColors();
  }, []);

  return (
    <div className="w-80 bg-tg-frame p-4">
      <PopupHeader />
      <QuickActions />
    </div>
  );
}
