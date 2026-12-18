import { useCallback, useEffect, useState } from 'react';
import type { CustomGridPreset, Language, ProjectDocument, ThemeMode } from '@/types/project';
import { TRANSLATIONS } from '@/i18n/translations';
import { arcadeSynth } from '@/audio/arcadeSynth';
import {
  createProjectDocument,
  duplicateProjectDocument,
  loadActiveProjectId,
  loadCustomGrids,
  loadSavedProjects,
  makeId,
  persistCustomGrids,
  persistProjects,
  saveActiveProjectId,
} from '@/storage/projectStore';
import { LandingPage } from '@/components/LandingPage';
import { StudioApp } from '@/components/StudioApp';

const THEME_STORAGE_KEY = 'binksy-shape:theme';
const LANG_STORAGE_KEY = 'binksy-shape:lang';

type RouteScreen = 'landing' | 'studio';

function resolveInitialRoute(): RouteScreen {
  if (typeof window === 'undefined') return 'landing';
  return window.location.pathname.startsWith('/studio') ? 'studio' : 'landing';
}

function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function resolveInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'fr';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'fr';
}

export function App() {
  const [route, setRoute] = useState<RouteScreen>(resolveInitialRoute);
  const [theme, setTheme] = useState<ThemeMode>(resolveInitialTheme);
  const [language, setLanguage] = useState<Language>(resolveInitialLanguage);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => arcadeSynth.isEnabled());
  const [customGridSignal, setCustomGridSignal] = useState(0);

  const [projects, setProjects] = useState<ProjectDocument[]>(() => loadSavedProjects());
  const [customGrids, setCustomGrids] = useState<CustomGridPreset[]>(() => loadCustomGrids());
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const loaded = loadSavedProjects();
    const savedId = loadActiveProjectId();
    if (savedId && loaded.some((p) => p.id === savedId)) return savedId;
    return loaded[0].id;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  useEffect(() => {
    persistProjects(projects);
  }, [projects]);

  useEffect(() => {
    persistCustomGrids(customGrids);
  }, [customGrids]);

  useEffect(() => {
    saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/studio') ? 'studio' : 'landing');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: RouteScreen) => {
    setRoute(next);
    const targetPath = next === 'studio' ? '/studio' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const handleUpdateProject = useCallback((updated: ProjectDocument) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }, []);

  const handleCreateProject = useCallback(
    (name: string, presetId = 'sq-pure-4') => {
      const created = createProjectDocument(name, presetId, false);
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
      navigate('studio');
    },
    [navigate],
  );

  const handleOpenStudio = useCallback(() => {
    navigate('studio');
  }, [navigate]);

  const handleCreateCustomGridFromHome = useCallback(() => {
    const title =
      language === 'fr' ? `Grille ${projects.length + 1}` : `Grid ${projects.length + 1}`;
    const created = createProjectDocument(title, 'free-blank', false);
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setCustomGridSignal((n) => n + 1);
    navigate('studio');
  }, [language, navigate, projects.length]);

  const handleOpenProject = useCallback(
    (projectId: string) => {
      setActiveProjectId(projectId);
      navigate('studio');
    },
    [navigate],
  );

  const handleDuplicateProject = useCallback(
    (projectId: string) => {
      const source = projects.find((p) => p.id === projectId);
      if (!source) return;
      const suffix = TRANSLATIONS[language].studio.projects.copySuffix;
      const cloned = duplicateProjectDocument(source, suffix);
      setProjects((prev) => [cloned, ...prev]);
      setActiveProjectId(cloned.id);
    },
    [language, projects],
  );

  const handleRenameProject = useCallback((projectId: string, name: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, name, updatedAt: new Date().toISOString() } : p)),
    );
  }, []);

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      setProjects((prev) => {
        if (prev.length <= 1) return prev;
        const filtered = prev.filter((p) => p.id !== projectId);
        if (activeProjectId === projectId && filtered.length > 0) {
          setActiveProjectId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeProjectId],
  );

  const handleImportProject = useCallback(
    (imported: ProjectDocument) => {
      setProjects((prev) => [imported, ...prev]);
      setActiveProjectId(imported.id);
      navigate('studio');
    },
    [navigate],
  );

  const handleSaveCustomGrid = useCallback(
    (name: string, project: ProjectDocument) => {
      const entry: CustomGridPreset = {
        id: makeId('cgrid'),
        name: name.trim() || (language === 'fr' ? `Ma grille ${customGrids.length + 1}` : `My grid ${customGrids.length + 1}`),
        createdAt: new Date().toISOString(),
        baseGrid: JSON.parse(JSON.stringify(project.grid)),
        primitives: JSON.parse(JSON.stringify(project.primitives)),
        symmetry: project.symmetry,
      };
      setCustomGrids((prev) => [entry, ...prev]);
    },
    [customGrids.length, language],
  );

  const handleDeleteCustomGrid = useCallback((id: string) => {
    setCustomGrids((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const handleSoundToggle = useCallback(() => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    arcadeSynth.setEnabled(next);
  }, [soundEnabled]);

  const handleThemeToggle = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  if (route === 'studio' && activeProject) {
    return (
      <StudioApp
        language={language}
        onLanguageChange={setLanguage}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        soundEnabled={soundEnabled}
        onSoundToggle={handleSoundToggle}
        projects={projects}
        activeProject={activeProject}
        customGrids={customGrids}
        customGridSignal={customGridSignal}
        onSaveCustomGrid={handleSaveCustomGrid}
        onDeleteCustomGrid={handleDeleteCustomGrid}
        onUpdateProject={handleUpdateProject}
        onSelectProject={setActiveProjectId}
        onCreateProject={handleCreateProject}
        onDuplicateProject={handleDuplicateProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
        onImportProject={handleImportProject}
        onGoHome={() => navigate('landing')}
      />
    );
  }

  return (
    <LandingPage
      language={language}
      onLanguageChange={setLanguage}
      theme={theme}
      onThemeToggle={handleThemeToggle}
      soundEnabled={soundEnabled}
      onSoundToggle={handleSoundToggle}
      projects={projects}
      onOpenStudio={handleOpenStudio}
      onCreateCustomGrid={handleCreateCustomGridFromHome}
      onOpenProject={handleOpenProject}
    />
  );
}
