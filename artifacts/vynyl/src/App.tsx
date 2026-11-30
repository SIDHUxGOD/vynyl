import { useState, Suspense, lazy, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { PlayerProvider } from "@/lib/player-context";
import { getPrefs } from "@/lib/user-prefs";
import { preloadHomeFeed } from "@/lib/cache";
import { startSession, endSession, initErrorTracking } from "@/lib/analytics";
import { ContextMenuPortal } from "@/components/track-context-menu";
import WelcomePopup from "@/components/welcome-popup";
import { useAuth } from "@/lib/use-auth";
import { setAuthTokenGetter, setApiBaseUrl } from "@workspace/api-client-react";
import { supabase } from "@/lib/supabase";
import { PageLoader } from "@/components/ui/page-loader";
import { getServerUrl } from "@/lib/server-config";

// Initialize server URL from localStorage (for Capacitor)
const serverUrl = getServerUrl();
if (serverUrl) {
  setApiBaseUrl(serverUrl);
}

// Set up the auth token getter for API calls — sends Supabase access token
setAuthTokenGetter(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
});

const NotFound = lazy(() => import("@/pages/not-found"));
const Home = lazy(() => import("@/pages/home"));
const Library = lazy(() => import("@/pages/library"));
const Search = lazy(() => import("@/pages/search"));
const Tracks = lazy(() => import("@/pages/tracks"));
const TrackDetail = lazy(() => import("@/pages/track-detail"));
const Artists = lazy(() => import("@/pages/artists"));
const ArtistDetail = lazy(() => import("@/pages/artist-detail"));
const Albums = lazy(() => import("@/pages/albums"));
const AlbumDetail = lazy(() => import("@/pages/album-detail"));
const Playlists = lazy(() => import("@/pages/playlists"));
const PlaylistDetail = lazy(() => import("@/pages/playlist-detail"));
const Profile = lazy(() => import("@/pages/profile"));
const Admin = lazy(() => import("@/pages/admin"));
const Onboarding = lazy(() => import("@/pages/onboarding"));
const Landing = lazy(() => import("@/pages/landing"));
const Login = lazy(() => import("@/pages/login"));
const SharedPreview = lazy(() => import("@/pages/shared-preview"));
const PrivacyPolicy = lazy(() => import("@/pages/privacy-policy"));
const TermsOfService = lazy(() => import("@/pages/terms-of-service"));
const ServerSettings = lazy(() => import("@/pages/server-settings"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function AppRoutes() {
  const [location, setLocation] = useLocation();
  const { user, isLoading, isAuthenticated } = useAuth();
  const isOnboarded = user?.onboarded === true;

  // Redirect onboarded users away from onboarding
  // Redirect authenticated onboarded users to home if on landing page
  useEffect(() => {
    if (!isLoading && isAuthenticated && isOnboarded && (location === "/login" || location === "/onboarding")) {
      setLocation("/");
    }
  }, [isLoading, isAuthenticated, isOnboarded, location, setLocation]);

  // Preload home feed so Discover tab loads instantly

  // Preload home feed so Discover tab loads instantly
  useEffect(() => {
    if (!isAuthenticated) return;
    const prefs = getPrefs();
    const params = new URLSearchParams();
    if (prefs?.artists?.length) params.set("artists", prefs.artists.join(","));
    if (prefs?.languages?.length) params.set("languages", prefs.languages.join(","));
    preloadHomeFeed(params);
    // Preload main tab chunks so Discover/Search/Library/Profile switch instantly
    void Promise.all([
      import("@/pages/home"),
      import("@/pages/search"),
      import("@/pages/library"),
      import("@/pages/profile"),
    ]);

    // Start analytics session
    startSession();
    initErrorTracking();
    return () => endSession();
  }, [isAuthenticated]);

  if (isLoading) {
    return <PageLoader />;
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={null}>
        <Switch>
          <Route path="/login" component={Login} />
          <Route path="/shared/:type/:id" component={SharedPreview} />
          <Route path="/share/:type/:id" component={SharedPreview} />
          <Route path="/privacy" component={PrivacyPolicy} />
          <Route path="/terms" component={TermsOfService} />
          <Route path="/server-settings" component={ServerSettings} />
          <Route component={Landing} />
        </Switch>
      </Suspense>
    );
  }

  if (location === "/onboarding" || !isOnboarded) {
    if (isOnboarded) return <Redirect to="/" />;
    return <Suspense fallback={null}><Onboarding authUser={user} onComplete={() => { window.location.reload(); }} /></Suspense>;
  }

  return (
    <Layout>
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/library/artists" component={Artists} />
          <Route path="/library/albums" component={Albums} />
          <Route path="/library/playlists" component={Playlists} />
          <Route path="/library" component={Library} />
          <Route path="/search" component={Search} />
          <Route path="/tracks" component={Tracks} />
          <Route path="/tracks/:id" component={TrackDetail} />
          <Route path="/artists" component={Artists} />
          <Route path="/artists/:id" component={ArtistDetail} />
          <Route path="/albums" component={Albums} />
          <Route path="/albums/:id" component={AlbumDetail} />
          <Route path="/playlists" component={Playlists} />
          <Route path="/playlists/:id" component={PlaylistDetail} />
          <Route path="/profile" component={Profile} />
          <Route path="/privacy" component={PrivacyPolicy} />
          <Route path="/terms" component={TermsOfService} />
          <Route path="/server-settings" component={ServerSettings} />
          <Route path="/admin" component={Admin} />
          <Route path="/shared/:type/:id" component={SharedPreview} />
          <Route path="/share/:type/:id" component={SharedPreview} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
      <WelcomePopup />
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PlayerProvider>
        <TooltipProvider>
          {/* Hidden YouTube IFrame player container — must always stay mounted */}
          <div
            aria-hidden="true"
            style={{ position: "fixed", left: 0, top: 0, width: 1, height: 1, pointerEvents: "none", overflow: "hidden", zIndex: 1 }}
          >
            <div id="yt-player-embed" style={{ width: 200, height: 112, position: "absolute", left: 0, top: 0 }} />
          </div>
          <WouterRouter base={basePath}>
            <AppRoutes />
          </WouterRouter>
          <Toaster />
          <ContextMenuPortal />
        </TooltipProvider>
      </PlayerProvider>
    </QueryClientProvider>
  );
}

export default App;
