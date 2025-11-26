import {
  PUBLIC_NAVIDROME_PASSWORD,
  PUBLIC_NAVIDROME_URL,
  PUBLIC_NAVIDROME_USER,
} from "$env/static/public";
import CryptoJS from "crypto-js";

interface SubsonicError {
  code: number;
  message: string;
}

interface Album {
  id: string;
  name: string;
  artist: string;
  artistId: string;
  coverArt?: string;
  songCount: number;
  duration: number;
  year?: number;
  genre?: string;
}

interface Artist {
  id: string;
  name: string;
  albumCount: number;
  coverArt?: string;
}

interface Song {
  id: string;
  title: string;
  album: string;
  albumId: string;
  artist: string;
  artistId: string;
  duration: number;
  track?: number;
  year?: number;
  coverArt?: string;
  contentType: string;
  path: string;
}

type AlbumListType =
  | "newest"
  | "recent"
  | "frequent"
  | "random"
  | "alphabeticalByName"
  | "alphabeticalByArtist"
  | "starred"
  | "byYear"
  | "byGenre";

export class NavidromeClient {
  private baseUrl: string;
  private user: string;
  private password: string;
  private clientName: string;
  private apiVersion: string;

  constructor(config: {
    baseUrl: string;
    user: string;
    password: string;
    clientName?: string;
    apiVersion?: string;
  }) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.user = config.user;
    this.password = config.password;
    this.clientName = config.clientName ?? "NavidromeClient";
    this.apiVersion = config.apiVersion ?? "1.16.1";
  }

  private md5(input: string): string {
    return CryptoJS.MD5(input).toString(CryptoJS.enc.Hex);
  }

  private generateSalt(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  private getAuthParams(): URLSearchParams {
    const salt = this.generateSalt();
    const token = this.md5(this.password + salt);

    return new URLSearchParams({
      u: this.user,
      t: token,
      s: salt,
      v: this.apiVersion,
      c: this.clientName,
      f: "json",
    });
  }

  private async request<T>(
    endpoint: string,
    params: Record<string, string | number> = {},
  ): Promise<T> {
    const query = this.getAuthParams();
    for (const [k, v] of Object.entries(params)) query.set(k, String(v));

    const resp = await fetch(`${this.baseUrl}/rest/${endpoint}?${query}`);

    if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);

    const data = await resp.json();
    const subsonic = data["subsonic-response"];

    if (subsonic.status === "failed") {
      const err: SubsonicError = subsonic.error;
      throw new Error(`Subsonic error ${err.code}: ${err.message}`);
    }

    return subsonic;
  }

  async ping(): Promise<boolean> {
    await this.request("ping");
    return true;
  }

  async getAlbums(
    options: {
      type?: AlbumListType;
      size?: number;
      offset?: number;
      fromYear?: number;
      toYear?: number;
      genre?: string;
    } = {},
  ): Promise<Album[]> {
    const res = await this.request<{ albumList2: { album?: Album[] } }>(
      "getAlbumList2",
      {
        type: options.type ?? "newest",
        size: options.size ?? 20,
        offset: options.offset ?? 0,
        ...(options.fromYear && { fromYear: options.fromYear }),
        ...(options.toYear && { toYear: options.toYear }),
        ...(options.genre && { genre: options.genre }),
      },
    );

    return res.albumList2.album ?? [];
  }

  async getAlbum(id: string): Promise<{ album: Album; songs: Song[] }> {
    const res = await this.request<{ album: Album & { song?: Song[] } }>(
      "getAlbum",
      { id },
    );
    const { song, ...album } = res.album;
    return { album, songs: song ?? [] };
  }

  async getArtists(): Promise<{ index: string; artists: Artist[] }[]> {
    const res = await this.request<{
      artists: { index: { name: string; artist: Artist[] }[] };
    }>("getArtists");

    return res.artists.index.map((i) => ({
      index: i.name,
      artists: i.artist,
    }));
  }

  async getArtist(id: string): Promise<{ artist: Artist; albums: Album[] }> {
    const res = await this.request<{ artist: Artist & { album?: Album[] } }>(
      "getArtist",
      { id },
    );
    const { album, ...artist } = res.artist;
    return { artist, albums: album ?? [] };
  }

  async search(
    query: string,
    options: {
      artistCount?: number;
      albumCount?: number;
      songCount?: number;
    } = {},
  ): Promise<{ artists: Artist[]; albums: Album[]; songs: Song[] }> {
    const res = await this.request<{
      searchResult3: { artist?: Artist[]; album?: Album[]; song?: Song[] };
    }>("search3", {
      query,
      artistCount: options.artistCount ?? 20,
      albumCount: options.albumCount ?? 20,
      songCount: options.songCount ?? 20,
    });

    return {
      artists: res.searchResult3.artist ?? [],
      albums: res.searchResult3.album ?? [],
      songs: res.searchResult3.song ?? [],
    };
  }

  async getRandomSongs(size: number = 10): Promise<Song[]> {
    const res = await this.request<{ randomSongs: { song?: Song[] } }>(
      "getRandomSongs",
      { size },
    );
    return res.randomSongs.song ?? [];
  }

  getStreamUrl(songId: string): string {
    const query = this.getAuthParams();
    query.delete("f");
    query.set("id", songId);
    return `${this.baseUrl}/rest/stream?${query}`;
  }

  getCoverArtUrl(id: string, size?: number): string {
    const query = this.getAuthParams();
    query.delete("f");
    query.set("id", id);
    if (size) query.set("size", String(size));
    return `${this.baseUrl}/rest/getCoverArt?${query}`;
  }
}

export const navidrome = new NavidromeClient({
  baseUrl: PUBLIC_NAVIDROME_URL,
  user: PUBLIC_NAVIDROME_USER,
  password: PUBLIC_NAVIDROME_PASSWORD,
});
