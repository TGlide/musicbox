# MusicBox - Music Player Implementation Plan

## Project Overview

MusicBox is a Tauri + SvelteKit 5 desktop music player that connects to a Navidrome server via the Subsonic API. This document outlines the plan to build a fully-featured, highly customizable music player MVP.

### Current State
- **Stack**: Tauri 2 + SvelteKit 5 + TypeScript
- **Existing**: `NavidromeClient` class with full API support (albums, artists, songs, search, streaming URLs, cover art)
- **Current UI**: Basic list of album names

---

## Design Philosophy

### Customizability First

Inspired by Symfonium, the UI should be extremely customizable. Every spacing, color, and component placement should eventually be user-configurable.

**Why CSS Variables over Tailwind:**
- Tailwind locks you into utility classes that are hard to dynamically modify at runtime
- CSS custom properties can be changed via JavaScript, enabling live theme editing
- Users could eventually export/import theme files (JSON → CSS vars)
- Per-component style overrides become trivial
- Scoped Svelte styles keep specificity manageable and avoid global CSS conflicts

**This approach enables future features like:**
- Theme editor UI (color pickers that modify `--color-*` vars)
- Layout customization (drag-and-drop component placement)
- Per-component style overrides
- Import/export of themes as JSON

### Why runed?

`runed` is a collection of Svelte 5 rune-based utilities from the Svelte ecosystem (svecosystem). Using it because:

- **`PersistedState`**: Automatically persists state to localStorage with cross-tab sync. Perfect for volume, queue position, UI preferences.
- **`useDebounce`**: Clean debouncing for search input without manual timer management.
- **`PressedKeys`**: Track keyboard state reactively, handle keyboard shortcuts declaratively.
- **`useEventListener`**: Auto-cleanup event listeners, useful for media key handling.
- **Svelte 5 native**: Built for runes, not a port from Svelte 4.

---

## Architecture

### State Management

All state lives in `src/lib/state/` as Svelte 5 rune-based modules:

| Module | Purpose |
|--------|---------|
| `navidrome.svelte.ts` | API client (existing) |
| `player.svelte.ts` | Audio playback, current track, progress, volume |
| `queue.svelte.ts` | Dual queue system, history |
| `ui.svelte.ts` | Sidebar state, current view, search, persisted prefs |

### Queue System Design

The queue has two distinct layers with clear priority:

```
┌─────────────────────────────────────┐
│           USER QUEUE                │  ← Items added via "Play Next" / "Add to Queue"
│  (always plays first)               │     User has full control, can reorder
├─────────────────────────────────────┤
│          SYSTEM QUEUE               │  ← Auto-populated when playing album/playlist
│  (plays after user queue is empty)  │     Represents "context" of what's playing
└─────────────────────────────────────┘
```

**Behavior Rules:**

| Action | Effect |
|--------|--------|
| Play track from album | Clear system queue, add remaining album tracks to system queue. User queue untouched. |
| "Add to Queue" | Append to END of user queue |
| "Play Next" | Insert at START of user queue (plays immediately after current track) |
| Next track | Take from user queue first; if empty, take from system queue |
| Previous track | Go to history (previously played tracks) |
| Reorder | User can drag items within user queue, or promote system queue items to user queue |
| Clear queue | Option to clear user queue, system queue, or both |

**Why this design:**
- Matches mental model of "I want to hear X next" vs "I'm listening to album Y"
- User queue is intentional choices; system queue is contextual
- Never lose your "play next" items when switching albums
- Similar to Spotify's queue behavior, which is well understood

### File Structure

```
src/
├── lib/
│   ├── state/
│   │   ├── navidrome.svelte.ts  # Existing API client
│   │   ├── player.svelte.ts     # Audio element, playback control
│   │   ├── queue.svelte.ts      # Dual queue + history
│   │   └── ui.svelte.ts         # View state, preferences
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.svelte       # Navigation
│   │   │   ├── PlayerBar.svelte     # Bottom playback bar
│   │   │   └── MainContent.svelte   # Scrollable content area
│   │   ├── player/
│   │   │   ├── PlayButton.svelte
│   │   │   ├── ProgressBar.svelte
│   │   │   ├── VolumeControl.svelte
│   │   │   ├── TrackInfo.svelte
│   │   │   └── QueueButton.svelte
│   │   ├── library/
│   │   │   ├── AlbumCard.svelte
│   │   │   ├── AlbumGrid.svelte
│   │   │   ├── ArtistCard.svelte
│   │   │   ├── TrackRow.svelte
│   │   │   └── TrackList.svelte
│   │   ├── search/
│   │   │   ├── SearchBar.svelte
│   │   │   └── SearchResults.svelte
│   │   └── queue/
│   │       ├── QueuePanel.svelte
│   │       └── QueueItem.svelte
│   ├── styles/
│   │   └── variables.css        # All CSS custom properties
│   └── utils/
│       └── format.ts            # Time formatting, etc.
├── routes/
│   ├── +layout.svelte           # App shell (sidebar + player bar + content)
│   ├── +layout.ts               # Existing - SSR disabled
│   ├── +page.svelte             # Home view (recent/all albums)
│   ├── album/
│   │   └── [id]/
│   │       └── +page.svelte     # Album detail with track list
│   ├── artist/
│   │   └── [id]/
│   │       └── +page.svelte     # Artist detail with albums
│   └── search/
│       └── +page.svelte         # Search results
└── app.html
```

**Why this structure:**
- `state/` separates concerns: player logic, queue logic, API, UI state
- `components/` grouped by feature area, not by type (easier to find related components)
- Routes map to views: album detail, artist detail, search
- `styles/variables.css` is the single source of truth for theming

---

## CSS Variables System

All styling flows through CSS custom properties. This is the foundation for future customization.

```css
:root {
  /* === Colors === */
  --color-bg-primary: #121212;
  --color-bg-secondary: #181818;
  --color-bg-elevated: #282828;
  --color-bg-hover: #333333;
  --color-text-primary: #ffffff;
  --color-text-secondary: #b3b3b3;
  --color-text-muted: #6a6a6a;
  --color-accent: #1db954;
  --color-accent-hover: #1ed760;
  --color-border: #282828;
  --color-error: #e91429;

  /* === Spacing === */
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;

  /* === Typography === */
  --font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-size-xs: 11px;
  --font-size-sm: 13px;
  --font-size-md: 14px;
  --font-size-lg: 16px;
  --font-size-xl: 24px;
  --font-size-2xl: 32px;
  --font-size-3xl: 48px;
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-bold: 700;
  --line-height-tight: 1.2;
  --line-height-normal: 1.5;

  /* === Layout === */
  --sidebar-width: 240px;
  --player-height: 90px;
  --queue-panel-width: 350px;

  /* === Borders === */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-full: 9999px;

  /* === Shadows === */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 6px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 8px 16px rgba(0, 0, 0, 0.5);

  /* === Transitions === */
  --transition-fast: 150ms ease;
  --transition-normal: 250ms ease;
  --transition-slow: 400ms ease;

  /* === Z-Index === */
  --z-sidebar: 100;
  --z-player: 200;
  --z-queue-panel: 150;
  --z-modal: 300;
}
```

---

## Implementation Phases

### Phase 1: Foundation & Core Player

**Goal**: Get music playing with basic controls.

**Tasks:**
1. Install `runed` dependency
2. Create `src/lib/styles/variables.css` with all CSS custom properties
3. Import variables in `app.html` or layout
4. Create `src/lib/state/player.svelte.ts`:
   - Manage `<audio>` element
   - State: `currentTrack`, `isPlaying`, `volume`, `currentTime`, `duration`
   - Methods: `play()`, `pause()`, `toggle()`, `seek()`, `setVolume()`
   - Bind to audio events: `timeupdate`, `ended`, `loadedmetadata`
5. Create basic `src/lib/state/queue.svelte.ts`:
   - `userQueue: Song[]`, `systemQueue: Song[]`, `history: Song[]`
   - Methods: `playNext()`, `addToQueue()`, `next()`, `previous()`, `playTrack()`
6. Create `src/routes/+layout.svelte`:
   - Three-panel layout: sidebar | main | (queue panel)
   - Fixed player bar at bottom
   - Main content scrollable
7. Create `src/lib/components/layout/PlayerBar.svelte`:
   - Left: Track info (cover, title, artist)
   - Center: Play/pause, prev/next, progress bar
   - Right: Volume slider, queue toggle button

**Deliverable**: Can click play on a hardcoded track and hear music with working controls.

### Phase 2: Library Views

**Goal**: Browse albums and artists, play from library.

**Tasks:**
1. Create `src/lib/components/layout/Sidebar.svelte`:
   - Logo/app name at top
   - Navigation: Home, Search, Albums, Artists
   - Active state styling
2. Create `src/lib/components/library/AlbumCard.svelte`:
   - Cover art with aspect ratio
   - Album name, artist name below
   - Hover: overlay with play button
3. Create `src/lib/components/library/AlbumGrid.svelte`:
   - CSS Grid of AlbumCards
   - Responsive columns
4. Update `src/routes/+page.svelte` (Home):
   - Fetch albums with `navidrome.getAlbums()`
   - Display in AlbumGrid
   - Click album → navigate to detail
5. Create `src/routes/album/[id]/+page.svelte`:
   - Fetch album with `navidrome.getAlbum(id)`
   - Header: large cover, album name, artist, year, duration, track count
   - "Play" button (plays album, populates system queue)
   - Track list below
6. Create `src/lib/components/library/TrackRow.svelte`:
   - Track number, title, artist (if compilation), duration
   - Click: play track, set system queue to remaining tracks
   - Hover: show "Play Next" and "Add to Queue" buttons
7. Create `src/lib/components/library/TrackList.svelte`:
   - List of TrackRows
   - Column headers (optional)
8. Create `src/routes/artist/[id]/+page.svelte`:
   - Fetch artist with `navidrome.getArtist(id)`
   - Artist name header
   - Grid of artist's albums

**Deliverable**: Can browse albums, view album details, play tracks, navigate to artists.

### Phase 3: Search

**Goal**: Unified search like Spotify.

**Tasks:**
1. Create `src/lib/components/search/SearchBar.svelte`:
   - Text input with search icon
   - Debounced input using `useDebounce` from runed
   - On input change, navigate to `/search?q=...`
   - Keyboard shortcut: Cmd/Ctrl+K to focus
2. Add SearchBar to Sidebar or header area
3. Create `src/routes/search/+page.svelte`:
   - Read query from URL params
   - Call `navidrome.search(query)`
   - Display results in three sections:
     - **Artists**: Horizontal scroll or grid of ArtistCards
     - **Albums**: Grid of AlbumCards
     - **Songs**: TrackList with play/queue actions
   - Empty state when no results

**Deliverable**: Can search and see combined results for artists, albums, songs.

### Phase 4: Queue Panel

**Goal**: Visual queue management with reordering.

**Tasks:**
1. Create `src/lib/components/queue/QueueItem.svelte`:
   - Thumbnail, title, artist
   - Remove button (X)
   - Drag handle (for reordering)
   - Visual distinction for "currently playing"
2. Create `src/lib/components/queue/QueuePanel.svelte`:
   - Slide-in panel from right (or always visible, toggleable)
   - "Now Playing" section at top (current track)
   - "Next Up" section (user queue items)
   - "Next From: [Album Name]" section (system queue items)
   - Clear queue button
3. Add queue panel toggle to PlayerBar
4. Implement drag-and-drop reordering:
   - Can reorder within user queue
   - Can drag system queue item to user queue (promotes it)
   - Use native HTML5 drag/drop or simple pointer events
5. Update `queue.svelte.ts`:
   - `removeFromQueue(index, queueType)`
   - `reorderUserQueue(fromIndex, toIndex)`
   - `promoteToUserQueue(systemIndex)`

**Deliverable**: Can view queue, remove items, reorder via drag-and-drop.

### Phase 5: Media Integration

**Goal**: System-level media controls (keyboard, OS media overlay).

**Tasks:**
1. **Media Session API** (in `player.svelte.ts`):
   - Set `navigator.mediaSession.metadata` with track info and artwork
   - Register action handlers: `play`, `pause`, `previoustrack`, `nexttrack`, `seekto`, `seekforward`, `seekbackward`
   - Update `playbackState` on play/pause
   - Update `setPositionState` on time update
2. **Keyboard shortcuts**:
   - Use `PressedKeys` from runed or `useEventListener`
   - Space: Play/pause (when not focused on input)
   - Left/Right arrows: Seek -10s/+10s
   - Cmd/Ctrl+Left/Right: Previous/next track
   - Up/Down: Volume (optional)
   - M: Mute toggle
3. Guard keyboard shortcuts to not fire when typing in search input

**Deliverable**: Can control playback via keyboard media keys, shortcuts, and OS media overlay.

### Phase 6: Polish & Persistence

**Goal**: State persistence, loading states, error handling.

**Tasks:**
1. **Persistence** using `PersistedState` from runed:
   - Volume level
   - Muted state
   - Queue panel open/closed
   - Last played track (optional: resume on restart)
   - Sidebar collapsed state (if applicable)
2. **Loading states**:
   - Skeleton loaders for AlbumGrid while fetching
   - Loading spinner/indicator for search
   - Disable controls while loading track
3. **Error handling**:
   - Display error message if API calls fail
   - Handle playback errors (track unavailable, network issues)
   - Retry logic for transient failures
4. **Empty states**:
   - No albums found
   - No search results
   - Empty queue
5. **Minor UX polish**:
   - Focus visible states for accessibility
   - Smooth transitions
   - Hover states

**Deliverable**: Polished MVP with persistent preferences, graceful error handling, good UX.

---

## Dependencies

**To add:**
```json
{
  "dependencies": {
    "runed": "^0.23.0"
  }
}
```

No other dependencies needed. Leveraging:
- Native `<audio>` element for playback
- Native Media Session API for OS integration
- Svelte 5 runes for reactivity
- CSS custom properties for theming
- SvelteKit for routing

---

## Future Considerations (Post-MVP)

Explicitly out of scope for MVP, but the architecture supports:

| Feature | Notes |
|---------|-------|
| Theme Editor UI | Expose CSS vars via settings page with color pickers |
| Layout Customization | Store component positions in JSON, render dynamically |
| Playlists | CRUD via Subsonic API, playlist view, add-to-playlist modal |
| Favorites/Starred | Star tracks/albums, dedicated view, uses Subsonic star API |
| Offline Caching | Service worker + IndexedDB, download queue |
| Scrobbling | Last.fm / ListenBrainz integration via Subsonic scrobble API |
| Gapless Playback | Pre-buffer next track, crossfade |
| Equalizer | Web Audio API nodes |
| Lyrics | Fetch from Subsonic API, synced display |
| Shuffle/Repeat | Shuffle mode, repeat one/all |

---

## Summary

This plan delivers a functional, attractive music player MVP with:

- **Clean UI** using CSS variables for future customization
- **Full playback** with progress, volume, prev/next
- **Library browsing** for albums and artists
- **Unified search** across all content types
- **Smart dual-queue** system (user queue + system queue)
- **System media integration** via Media Session API
- **Keyboard shortcuts** for power users
- **Persistent state** for preferences

The architecture prioritizes extensibility and customization, setting up a foundation that can grow into a Symfonium-level customizable player.
