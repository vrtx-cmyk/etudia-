import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured } from './lib/supabase';
import { useAuth } from './hooks/useAuth';
import { useProfile } from './hooks/useProfile';
import { useSubjects } from './hooks/useSubjects';
import { useTasks } from './hooks/useTasks';
import {
  hasShownReadyForExam,
  markReadyShownForExam,
  useExams,
} from './hooks/useExams';
import { useAdminUsers } from './hooks/useAdminUsers';
import { usePushNotifications } from './hooks/usePushNotifications';
import type { Exam, Profile, Task } from './types/database';
import { MobileShell } from './components/layout/MobileShell';
import { Header, type AppTab } from './components/layout/Header';
import { BottomNav } from './components/layout/BottomNav';
import {
  ConfigMissingState,
  ErrorState,
  LoadingState,
} from './components/common/StateViews';
import { QuickAddTaskSheet } from './components/tasks/QuickAddTaskSheet';
import { EditTaskSheet } from './components/tasks/EditTaskSheet';
import { AddExamSheet } from './components/exams/AddExamSheet';
import { AuthPage } from './pages/AuthPage';
import { usePwaInstall } from './hooks/usePwaInstall';
import { PendingPage, type GateReason } from './pages/PendingPage';
import { AdminPage } from './pages/AdminPage';
import { LyoumPage } from './pages/LyoumPage';
import { DevoirsPage } from './pages/DevoirsPage';
import { ExamensPage } from './pages/ExamensPage';
import { SettingsPage } from './pages/SettingsPage';
import { ReadyPage } from './pages/ReadyPage';
import { t } from './i18n';

function getGateReason(profile: Profile): GateReason | null {
  if (profile.status === 'pending') return 'pending';
  if (profile.status === 'rejected') return 'rejected';
  if (profile.status === 'expired') return 'expired';
  if (profile.plan_expires_at) {
    const expiresMs = Date.parse(profile.plan_expires_at);
    if (!Number.isNaN(expiresMs) && expiresMs <= Date.now()) {
      return 'expired';
    }
  }
  return null;
}

export function App() {
  const { user, loading: authLoading, signIn, signUp, signOut } = useAuth();
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    window.location.pathname === '/parametres' ? 'parametres' : 'lyoum',
  );
  const [showReadyScreen, setShowReadyScreen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [examSheetOpen, setExamSheetOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      const nextPath = window.location.pathname;
      setPathname(nextPath);
      if (nextPath === '/parametres') {
        setActiveTab('parametres');
      } else if (nextPath === '/') {
        setActiveTab((prev) => (prev === 'parametres' ? 'lyoum' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((nextPath: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', nextPath);
    } else {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  const {
    profile,
    loading: profileLoading,
    error: profileError,
    refetch: refetchProfile,
    updateProfile,
  } = useProfile(user?.id);

  const gateReason = profile ? getGateReason(profile) : null;
  const hasActiveAccess = Boolean(user && profile && gateReason === null);
  const isAdminRoute = pathname === '/admin';
  const isAdminUser = Boolean(profile?.is_admin);

  useEffect(() => {
    if (user && !profileLoading && isAdminRoute && !isAdminUser) {
      navigateTo('/', true);
    }
  }, [user, profileLoading, isAdminRoute, isAdminUser, navigateTo]);

  const timezone = profile?.timezone || 'Africa/Casablanca';
  const activeUserId = hasActiveAccess ? user?.id : undefined;

  const {
    subjects,
    createCustomSubject,
    deleteSubject,
    refetch: refetchSubjects,
  } = useSubjects(activeUserId);

  const {
    tasks,
    loading: tasksLoading,
    error: tasksError,
    refetch: refetchTasks,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
  } = useTasks(activeUserId);

  const {
    exams,
    nextExam,
    revisionItems,
    loading: examsLoading,
    error: examsError,
    refetch: refetchExams,
    addExam,
    updateExam,
    deleteExam,
    addRevisionItem,
    toggleRevisionItem,
    renameRevisionItem,
    deleteRevisionItem,
  } = useExams(activeUserId, timezone);

  const adminUsers = useAdminUsers(Boolean(user && isAdminUser && isAdminRoute));
  const push = usePushNotifications(activeUserId);
  const pwaInstall = usePwaInstall();

  const selectTab = useCallback(
    (tab: AppTab) => {
      setSearchOpen(false);
      setActiveTab(tab);
      if (tab === 'parametres') {
        if (pathname !== '/parametres') {
          navigateTo('/parametres');
        }
      } else if (pathname !== '/') {
        navigateTo('/');
      }
      window.scrollTo({ top: 0 });
    },
    [pathname, navigateTo],
  );

  if (!isSupabaseConfigured) {
    return <ConfigMissingState />;
  }

  if (authLoading || (user && profileLoading && !profile)) {
    return (
      <MobileShell>
        <LoadingState />
      </MobileShell>
    );
  }

  if (!user) {
    return <AuthPage onSignIn={signIn} onSignUp={signUp} />;
  }

  if (!profile) {
    return (
      <MobileShell>
        <div className="pt-8 space-y-4">
          <ErrorState
            message={profileError ?? t.common.genericError}
            onRetry={() => void refetchProfile()}
          />
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full min-h-[44px] rounded-full border border-app-border text-sm font-semibold text-app-ink"
          >
            {t.pending.logoutButton}
          </button>
        </div>
      </MobileShell>
    );
  }

  if (isAdminRoute && isAdminUser) {
    return (
      <AdminPage
        users={adminUsers.users}
        loading={adminUsers.loading}
        error={adminUsers.error}
        actionError={adminUsers.actionError}
        onClearActionError={adminUsers.clearActionError}
        onRetry={() => void adminUsers.refetch()}
        onSetStatus={adminUsers.setUserStatus}
        onSaveNote={adminUsers.updateAdminNote}
        onBackToApp={() => navigateTo('/')}
      />
    );
  }

  if (gateReason) {
    return (
      <PendingPage
        reason={gateReason}
        profile={profile}
        userEmail={user.email}
        onRefreshStatus={refetchProfile}
        onSignOut={signOut}
      />
    );
  }

  const handleExamRevisionCompleted = (examId: string) => {
    if (nextExam && examId === nextExam.id && !hasShownReadyForExam(examId)) {
      markReadyShownForExam(examId);
      setShowReadyScreen(true);
    }
  };

  const currentTab: AppTab = pathname === '/parametres' ? 'parametres' : activeTab;

  if (showReadyScreen) {
    return (
      <MobileShell>
        <ReadyPage
          onBackHome={() => {
            setShowReadyScreen(false);
            selectTab('lyoum');
          }}
        />
      </MobileShell>
    );
  }

  return (
    <MobileShell
      header={
        <Header
          activeTab={currentTab}
          onSearchClick={() => setSearchOpen((prev) => !prev)}
        />
      }
      bottomNav={
        <BottomNav
          activeTab={currentTab}
          onSelectTab={selectTab}
          onQuickAdd={() => setQuickAddOpen(true)}
        />
      }
    >
      {currentTab === 'lyoum' && (
        <LyoumPage
          profile={profile}
          tasks={tasks}
          nextExam={nextExam}
          loading={profileLoading || tasksLoading || examsLoading}
          error={profileError || tasksError || examsError}
          isStandalone={pwaInstall.isStandalone}
          canPromptInstall={pwaInstall.canPromptInstall}
          installing={pwaInstall.installing}
          onPromptInstall={pwaInstall.promptInstall}
          push={push}
          onRetry={() => {
            void refetchProfile();
            void refetchSubjects();
            void refetchTasks();
            void refetchExams();
          }}
          onGoToDevoirs={() => selectTab('devoirs')}
          onGoToExamens={() => selectTab('examens')}
          onToggleTask={(id) => void toggleTask(id)}
          onEditTask={(task) => setEditingTask(task)}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
        />
      )}

      {currentTab === 'devoirs' && (
        <DevoirsPage
          profile={profile}
          tasks={tasks}
          loading={profileLoading || tasksLoading}
          error={profileError || tasksError}
          searchOpen={searchOpen}
          onCloseSearch={() => setSearchOpen(false)}
          onRetry={() => {
            void refetchProfile();
            void refetchSubjects();
            void refetchTasks();
          }}
          onToggleTask={(id) => void toggleTask(id)}
          onEditTask={(task) => setEditingTask(task)}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
        />
      )}

      {currentTab === 'examens' && (
        <ExamensPage
          profile={profile}
          exams={exams}
          nextExam={nextExam}
          revisionItems={revisionItems}
          loading={profileLoading || examsLoading}
          error={profileError || examsError}
          searchOpen={searchOpen}
          onCloseSearch={() => setSearchOpen(false)}
          onRetry={() => {
            void refetchProfile();
            void refetchSubjects();
            void refetchExams();
          }}
          onOpenAddExam={() => {
            setEditingExam(null);
            setExamSheetOpen(true);
          }}
          onEditExam={(exam) => {
            setEditingExam(exam);
            setExamSheetOpen(true);
          }}
          onAddRevisionItem={addRevisionItem}
          onToggleRevisionItem={toggleRevisionItem}
          onRenameRevisionItem={renameRevisionItem}
          onDeleteRevisionItem={deleteRevisionItem}
          onExamRevisionCompleted={handleExamRevisionCompleted}
        />
      )}

      {currentTab === 'parametres' && (
        <SettingsPage
          userEmail={user.email}
          profile={profile}
          profileLoading={profileLoading}
          profileError={profileError}
          onRetryProfile={() => void refetchProfile()}
          onUpdateProfile={updateProfile}
          subjects={subjects}
          onCreateCustomSubject={createCustomSubject}
          onDeleteSubject={async (subjectId) => {
            const res = await deleteSubject(subjectId);
            if (!res.error) {
              void refetchTasks();
              void refetchExams();
            }
            return res;
          }}
          push={push}
          onOpenAdmin={isAdminUser ? () => navigateTo('/admin') : undefined}
          onSignOut={signOut}
        />
      )}

      <QuickAddTaskSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        subjects={subjects}
        profile={profile}
        onCreateCustomSubject={createCustomSubject}
        onAddTask={addTask}
      />

      <EditTaskSheet
        task={editingTask}
        onClose={() => setEditingTask(null)}
        subjects={subjects}
        profile={profile}
        onCreateCustomSubject={createCustomSubject}
        onUpdateTask={updateTask}
        onDeleteTask={deleteTask}
      />

      <AddExamSheet
        open={examSheetOpen}
        examToEdit={editingExam}
        onClose={() => {
          setExamSheetOpen(false);
          setEditingExam(null);
        }}
        subjects={subjects}
        profile={profile}
        onCreateCustomSubject={createCustomSubject}
        onAddExam={addExam}
        onUpdateExam={updateExam}
        onDeleteExam={deleteExam}
      />
    </MobileShell>
  );
}

export default App;
