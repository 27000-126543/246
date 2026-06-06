import { create } from 'zustand';
import type { SimulationTask, HabitabilityRecommendation, PerformanceStats, SystemThresholds, PlanetParams, User } from '@shared/types';

interface StoreState {
  tasks: SimulationTask[];
  currentTask: SimulationTask | null;
  recommendations: HabitabilityRecommendation[];
  stats: PerformanceStats | null;
  thresholds: SystemThresholds;
  loading: boolean;
  currentUser: User | null;
  userList: User[];
  paused: boolean;
  
  login: (userId: string) => Promise<boolean>;
  fetchUserList: () => Promise<void>;
  fetchTasks: () => Promise<void>;
  fetchTask: (id: string) => Promise<void>;
  createTask: (name: string, params: PlanetParams) => Promise<SimulationTask | null>;
  startTask: (id: string) => Promise<void>;
  approvePostdoc: (id: string, status: 'approved' | 'rejected', comment: string) => Promise<void>;
  approveChief: (id: string, status: 'approved' | 'rejected', comment: string) => Promise<void>;
  reviewWarning: (taskId: string, warningId: string) => Promise<void>;
  fetchRecommendations: () => Promise<void>;
  fetchStats: () => Promise<void>;
  fetchThresholds: () => Promise<void>;
  updateThresholds: (thresholds: SystemThresholds) => Promise<void>;
  setPaused: (paused: boolean) => void;
  setCurrentUser: (user: User) => void;
}

export const useStore = create<StoreState>((set, get) => ({
  tasks: [],
  currentTask: null,
  recommendations: [],
  stats: null,
  thresholds: { instability: 0.8, escapeRate: 1e-5, temperatureGradient: 10 },
  loading: false,
  currentUser: null,
  userList: [],
  paused: false,

  login: async (userId: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = await res.json();
        set({ currentUser: data.user });
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        return true;
      }
      return false;
    } catch (e) {
      console.error('Login error:', e);
      return false;
    }
  },

  fetchUserList: async () => {
    try {
      const res = await fetch('/api/auth/users');
      if (res.ok) {
        const data = await res.json();
        set({ userList: data });
      }
    } catch (e) {}
  },

  setCurrentUser: (user: User) => {
    set({ currentUser: user });
    localStorage.setItem('currentUser', JSON.stringify(user));
  },

  fetchTasks: async () => {
    set({ loading: true });
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      set({ tasks: data, loading: false });
    } catch (e) {
      set({ loading: false });
    }
  },

  fetchTask: async (id: string) => {
    set({ loading: true });
    try {
      const res = await fetch(`/api/tasks/${id}`);
      const data = await res.json();
      set({ currentTask: data, loading: false });
    } catch (e) {
      set({ loading: false });
    }
  },

  createTask: async (name: string, params: PlanetParams) => {
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, params }),
      });
      const data = await res.json();
      set(state => ({ tasks: [data, ...state.tasks] }));
      return data;
    } catch (e) {
      return null;
    }
  },

  startTask: async (id: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}/start`, { method: 'POST' });
      if (!res.ok) {
        const error = await res.json();
        alert(error.error || '启动任务失败');
        return;
      }
      await get().fetchTasks();
      await get().fetchTask(id);
    } catch (e) {
      console.error('Start task error:', e);
    }
  },

  approvePostdoc: async (id: string, status: 'approved' | 'rejected', comment: string) => {
    try {
      const { currentUser } = get();
      if (!currentUser) {
        alert('请先登录');
        return;
      }
      const res = await fetch(`/api/tasks/${id}/approve/postdoc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, comment, userId: currentUser.id }),
      });
      if (!res.ok) {
        const error = await res.json();
        alert(error.error || '审批失败');
        return;
      }
      await get().fetchTask(id);
      await get().fetchTasks();
    } catch (e) {
      console.error('Approve postdoc error:', e);
    }
  },

  approveChief: async (id: string, status: 'approved' | 'rejected', comment: string) => {
    try {
      const { currentUser } = get();
      if (!currentUser) {
        alert('请先登录');
        return;
      }
      const res = await fetch(`/api/tasks/${id}/approve/chief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, comment, userId: currentUser.id }),
      });
      if (!res.ok) {
        const error = await res.json();
        alert(error.error || '审批失败');
        return;
      }
      await get().fetchTask(id);
      await get().fetchTasks();
    } catch (e) {
      console.error('Approve chief error:', e);
    }
  },

  reviewWarning: async (taskId: string, warningId: string) => {
    try {
      const { currentUser } = get();
      if (!currentUser) {
        alert('请先登录');
        return;
      }
      const res = await fetch(`/api/tasks/${taskId}/warnings/${warningId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      if (!res.ok) {
        const error = await res.json();
        alert(error.error || '复核失败');
        return;
      }
      await get().fetchTask(taskId);
    } catch (e) {
      console.error('Review warning error:', e);
    }
  },

  fetchRecommendations: async () => {
    try {
      const res = await fetch('/api/recommendations');
      const data = await res.json();
      set({ recommendations: data });
    } catch (e) {}
  },

  fetchStats: async () => {
    try {
      const res = await fetch('/api/stats/daily');
      const data = await res.json();
      set({ stats: data });
    } catch (e) {}
  },

  fetchThresholds: async () => {
    try {
      const res = await fetch('/api/settings/thresholds');
      const data = await res.json();
      set({ thresholds: data });
    } catch (e) {}
  },

  updateThresholds: async (thresholds: SystemThresholds) => {
    try {
      await fetch('/api/settings/thresholds', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(thresholds),
      });
      set({ thresholds });
    } catch (e) {}
  },

  setPaused: (paused: boolean) => set({ paused }),
}));
