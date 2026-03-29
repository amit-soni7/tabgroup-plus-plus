import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import type { SavedGroup, CurrentSession } from "../../types/models";
import { sendMessage } from "../../shared/messaging";

/** Sentinel value for selecting the current session in the sidebar */
export const CURRENT_SESSION_ID = "__current_session__";

// ── State ──

interface TabGroupState {
  groups: SavedGroup[];
  currentSession: CurrentSession | null;
  selectedGroupId: string | null;
  loading: boolean;
  error: string | null;
}

const initialState: TabGroupState = {
  groups: [],
  currentSession: null,
  selectedGroupId: null,
  loading: true,
  error: null,
};

// ── Actions ──

type Action =
  | { type: "SET_GROUPS"; groups: SavedGroup[] }
  | { type: "SET_SESSION"; session: CurrentSession }
  | { type: "SELECT_GROUP"; groupId: string | null }
  | { type: "SET_LOADING"; loading: boolean }
  | { type: "SET_ERROR"; error: string | null };

function reducer(state: TabGroupState, action: Action): TabGroupState {
  switch (action.type) {
    case "SET_GROUPS": {
      // Preserve selection if it's the current session sentinel
      if (state.selectedGroupId === CURRENT_SESSION_ID) {
        return {
          ...state,
          groups: action.groups,
          loading: false,
          error: null,
        };
      }

      const hasSelectedGroup = action.groups.some(
        (group) => group.id === state.selectedGroupId,
      );
      const selectedGroupId =
        action.groups.length === 0
          ? null
          : hasSelectedGroup
            ? state.selectedGroupId
            : action.groups[0].id;

      return {
        ...state,
        groups: action.groups,
        selectedGroupId,
        loading: false,
        error: null,
      };
    }
    case "SET_SESSION":
      return { ...state, currentSession: action.session };
    case "SELECT_GROUP":
      return { ...state, selectedGroupId: action.groupId };
    case "SET_LOADING":
      return { ...state, loading: action.loading };
    case "SET_ERROR":
      return { ...state, error: action.error, loading: false };
  }
}

// ── Context ──

interface TabGroupContextValue {
  state: TabGroupState;
  selectGroup: (groupId: string | null) => void;
  selectCurrentSession: () => void;
  refresh: () => Promise<void>;
}

const TabGroupContext = createContext<TabGroupContextValue | null>(null);

export function useTabGroupContext(): TabGroupContextValue {
  const ctx = useContext(TabGroupContext);
  if (!ctx) throw new Error("useTabGroupContext must be used within TabGroupProvider");
  return ctx;
}

// ── Provider ──

export function TabGroupProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const refresh = useCallback(async () => {
    try {
      const [groups, session] = await Promise.all([
        sendMessage({ type: "GET_ALL_SAVED_GROUPS" }),
        sendMessage({ type: "GET_CURRENT_SESSION" }),
      ]);
      dispatch({ type: "SET_GROUPS", groups });
      dispatch({ type: "SET_SESSION", session });
    } catch (e) {
      dispatch({ type: "SET_ERROR", error: (e as Error).message });
    }
  }, []);

  const selectGroup = useCallback((groupId: string | null) => {
    dispatch({ type: "SELECT_GROUP", groupId });
  }, []);

  const selectCurrentSession = useCallback(() => {
    dispatch({ type: "SELECT_GROUP", groupId: CURRENT_SESSION_ID });
  }, []);

  // Initial fetch
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Listen for STATE_CHANGED broadcasts from background
  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout>;

    const listener = (message: { type: string }) => {
      if (message.type === "STATE_CHANGED") {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          refresh();
        }, 150);
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
      clearTimeout(debounceTimer);
    };
  }, [refresh]);

  return (
    <TabGroupContext.Provider value={{ state, selectGroup, selectCurrentSession, refresh }}>
      {children}
    </TabGroupContext.Provider>
  );
}
